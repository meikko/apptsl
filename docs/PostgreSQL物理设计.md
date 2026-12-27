# 第一阶段 · PostgreSQL 16 物理设计（待确认）

[完整建表 SQL](设计与开发/数据库/schema.sql) · [约束测试](设计与开发/数据库/check.sql) · [业务与接口确认稿](后端业务与接口确认稿.md)

沿用产品方案第 6 节。13 张本期表，另建 1 张 OTA 空表预留。独立 apptsl schema。时间统一 timestamptz，点位精度毫秒，HTTP 输出 Unix 毫秒，统计按上海自然日。距离 km、功率 kW、能量 kWh、温度 °C、SOC 0–100。可空表示未测、未发生或尚未核实，不能补零。数值进入 Go 时拒绝非有限值。

## 运行条件与处理边界

PostgreSQL 16，需可用的 btree_gist 扩展。覆盖区间由 GiST 排他约束防止同车同组重叠，相邻区间可相接。脚本只供新建测试库，正式迁移另行评审。保留绑定行期间，本地删除与远端清理分别按 purged_at、cleanup_state 展示。第三方授权、虚拟钥匙均为用户核验提示，不从本地凭据推断。

仅在明确同意转入家庭、核实没有其他依赖后，才显式清理旧账户的空绑定记录。具体顺序、重试终态与清理凭据规则见[业务确认稿](后端业务与接口确认稿.md#家庭转入与解绑)。禁止把解绑写成无条件级联删除账户。

## 关系与删除边界

```mermaid
erDiagram
    accounts ||--|{ wechat_identities : 成员
    wechat_identities ||--o{ sessions : 登录
    accounts ||--o{ vehicle_bindings : 绑定周期
    vehicle_bindings o|--o{ wechat_identities : 家庭授权
    vehicle_bindings ||--o{ telemetry_events : 接收
    vehicle_bindings ||--o{ coverage_intervals : 覆盖
    vehicle_bindings ||--o| vehicle_snapshots : 最新
    vehicle_bindings ||--o{ drives : 行驶
    drives ||--o{ drive_points : 轨迹
    drives o|--o| parking_sessions : 随后停车
    vehicle_bindings ||--o{ parking_sessions : 停车
    parking_sessions o|--o{ charges : 期间充电
    vehicle_bindings ||--o{ charges : 充电
    charges ||--o{ charge_samples : 采样
    vehicle_bindings ||--o{ battery_observations : 电池
    vehicle_bindings ||--o{ ota_history : 版本
```

UID 是公开字符串。账户预先分配 owner 身份 UUID，同事务插入账户和身份，提交时复核所属账户和角色。member 指向具体绑定。外键只保证归属，服务层每次另验有效状态及权限。临时挑战按 V1.0 留在 Go 内存。

解绑先停止读写、撤共享与会话。删除业务数据时先删充电、停车、行程（点位级联），再删其他周期数据。保留最少清理状态，擦除档案、授权、位置和非必要凭据。清理结束清空 VIN。来源事件 UUID 是逻辑引用，允许原始事件按保留期提前删除。账户与绑定不连带删除。

## 1. 车辆账户 `accounts`

一个 UID 对应一个 owner。owner 外键在身份表建好后添加。

|字段|类型|允许空|含义|
|---|---|---|---|
|id|uuid|否|内部主键|
|uid|varchar(6)|否|六位数字，保留前导零|
|owner_id|uuid|否|唯一车主身份|
|owner_role|text|否|固定值，限制外键目标角色|
|status|text|否|正常或冻结|
|created_at|timestamptz|否|创建时间|
|updated_at|timestamptz|否|最近变更，由应用维护|

主外键、约束与查询索引

```sql
PRIMARY KEY (id)
UNIQUE (uid)
CHECK (uid ~ '^[0-9]{6}$')
CHECK (owner_role='owner')
CHECK (status IN ('active','disabled'))
```

## 2. 车辆接入及清理 `vehicle_bindings`

车辆列表仅用于选车。确认后写库占用 VIN，外部操作在事务提交后发起。解绑后即使远端仍待核验，也允许本地清空历史。

|字段|类型|允许空|含义|
|---|---|---|---|
|binding_id|uuid|否|本次接入标识，对外 vehicleId|
|account_id|uuid|否|车辆账户|
|vin|varchar(17)|是|大写 VIN，结束清理后清空|
|tesla_vehicle_id|text|是|外部 vehicle_id，按文本保真|
|access_type|text|是|官方关系原值，未知不放行|
|hide_private|boolean|是|上游隐私限制，未知不开放位置|
|nickname|text|是|display_name|
|model_code|text|是|本站车型渲染码|
|model_name|text|是|展示车型|
|paint_code|text|是|本站颜色码|
|paint_name|text|是|颜色说明|
|wheel_name|text|是|轮毂说明|
|capacity_kwh|double precision|是|有可靠依据的档案容量|
|status|text|否|接入中、有效、解绑中、结束|
|scopes|text[]|否|实际授权集合|
|consented_at|timestamptz|否|车主确认采集时间|
|consent_version|text|否|采集说明版本|
|location_consent_at|timestamptz|是|单独同意位置时间，撤销置空|
|auth_state|text|否|有效、需重授权、已移除|
|token_box|bytea|是|访问及刷新凭据加密封装，含随机数与认证标签|
|key_id|text|是|外部密钥版本标识|
|token_version|integer|否|轮换并发版本|
|issued_at|timestamptz|是|最近取得令牌时间|
|expires_at|timestamptz|是|访问令牌失效时间|
|key_paired|boolean|是|虚拟钥匙配对|
|firmware|text|是|固件版本|
|telemetry_version|text|是|客户端版本|
|config_version|integer|否|本站配置代次|
|config_ref|text|是|本应用目标配置指纹，用于归属复核|
|config_state|text|否|未提交、待同步、已同步、失败|
|config_error|text|是|可展示的失败代码|
|collection_from|timestamptz|是|允许接收的事件起点|
|first_packet_at|timestamptz|是|第一条有效遥测接收时间|
|last_packet_at|timestamptz|是|最近有效遥测接收时间|
|bound_at|timestamptz|是|正式接入时间|
|stopped_at|timestamptz|是|停采时间|
|purged_at|timestamptz|是|本地历史删除完成时间|
|cleanup_state|text|否|远端清理进度|
|cleanup_attempts|integer|否|已尝试次数|
|cleanup_retry_at|timestamptz|是|下次复核时间|
|cleanup_error|text|是|最近远端清理错误码|
|updated_at|timestamptz|否|进度更新时间，由更新触发器维护|
|cleanup_deadline_at|timestamptz|是|自动清理截止，超期停止重试并擦除凭据|
|ended_at|timestamptz|是|释放占用时间|
|created_at|timestamptz|否|创建时间|

主外键、约束与查询索引

```sql
PRIMARY KEY (binding_id)
FOREIGN KEY (account_id) REFERENCES accounts(id)
UNIQUE (account_id,binding_id)
CHECK (vin IS NULL OR vin ~ '^[A-HJ-NPR-Z0-9]{17}$')
CHECK (status IN ('connecting','active','unbinding','ended'))
CHECK ((status='ended')=(ended_at IS NOT NULL))
CHECK (status='ended' OR vin IS NOT NULL)
CHECK (status<>'active' OR bound_at IS NOT NULL)
CHECK (auth_state IN ('valid','reauth','removed'))
CHECK ((token_box IS NULL)=(key_id IS NULL))
CHECK (config_state IN ('none','pending','synced','failed'))
CHECK (cleanup_state IN ('none','pending','retry','verified','unknown','superseded'))
CHECK (status<>'ended' OR (purged_at IS NOT NULL AND stopped_at IS NOT NULL))
CHECK (cleanup_state NOT IN ('pending','retry') OR (status IN ('unbinding','ended') AND vin IS NOT NULL AND token_box IS NOT NULL AND auth_state='valid' AND cleanup_retry_at IS NOT NULL AND cleanup_deadline_at IS NOT NULL AND cleanup_retry_at<=cleanup_deadline_at))
CHECK (status<>'ended' OR cleanup_state IN ('pending','retry') OR (vin IS NULL AND token_box IS NULL AND auth_state='removed' AND cleanup_retry_at IS NULL))
CHECK (cleanup_attempts>=0 AND token_version>=0 AND config_version>=0)
CREATE UNIQUE INDEX occupied_account ON vehicle_bindings (account_id) WHERE ended_at IS NULL;
CREATE UNIQUE INDEX occupied_vin ON vehicle_bindings (vin) WHERE ended_at IS NULL;
CREATE INDEX cleanup_queue ON vehicle_bindings (cleanup_retry_at) WHERE cleanup_state IN ('pending','retry');
CREATE INDEX binding_history ON vehicle_bindings (account_id,created_at DESC);
CREATE INDEX token_due ON vehicle_bindings (issued_at) WHERE auth_state='valid' AND ended_at IS NULL;
```

## 3. 微信关系 `wechat_identities`

owner 和 member 仅标记账户归属与本次加入关系。同一绑定内两者页面、读写与管理权限一致。移除关系级联删除本人微信及 H5 会话。

|字段|类型|允许空|含义|
|---|---|---|---|
|id|uuid|否|内部主键|
|account_id|uuid|否|所属账户|
|app_id|text|否|微信应用|
|open_id|text|否|微信用户标识，仅服务端|
|role|text|否|owner 或 member|
|binding_id|uuid|是|仅 member 指定本次共享|
|alias|text|是|家庭成员称呼|
|created_at|timestamptz|否|创建时间|

主外键、约束与查询索引

```sql
PRIMARY KEY (id)
FOREIGN KEY (account_id) REFERENCES accounts(id)
FOREIGN KEY (account_id,binding_id) REFERENCES vehicle_bindings(account_id,binding_id)
UNIQUE (app_id,open_id)
UNIQUE (id,account_id,role)
CHECK ((role='owner' AND binding_id IS NULL) OR (role='member' AND binding_id IS NOT NULL AND coalesce(trim(alias),'')<>''))
CREATE UNIQUE INDEX one_owner ON wechat_identities (account_id) WHERE role='owner';
CREATE INDEX family ON wechat_identities (binding_id) WHERE role='member';
```

延迟到事务提交时检查车主

```sql
ALTER TABLE accounts ADD FOREIGN KEY (owner_id,id,owner_role) REFERENCES wechat_identities(id,account_id,role) DEFERRABLE INITIALLY DEFERRED;
```

## 4. 本站会话 `sessions`

微信默认 7 天，H5 默认 30 天。两端均按本人身份签发，摘要唯一。

|字段|类型|允许空|含义|
|---|---|---|---|
|id|uuid|否|内部主键|
|identity_id|uuid|否|微信关系|
|client|text|否|wx 或 h5|
|token_digest|bytea|否|高熵会话凭证摘要|
|expires_at|timestamptz|否|失效时间|
|revoked_at|timestamptz|是|主动作废时间|
|created_at|timestamptz|否|创建时间|

主外键、约束与查询索引

```sql
PRIMARY KEY (id)
FOREIGN KEY (identity_id) REFERENCES wechat_identities(id) ON DELETE CASCADE
UNIQUE (token_digest)
CHECK (client IN ('wx','h5'))
CHECK (expires_at>created_at)
CREATE INDEX session_owner ON sessions (identity_id,client) WHERE revoked_at IS NULL;
CREATE INDEX session_expiry ON sessions (expires_at);
```

## 5. 输入事件 `telemetry_events`

仅保留允许的信号。重传去重按原始时间、来源及规范化内容计算，排除接收时间及重发标志。

|字段|类型|允许空|含义|
|---|---|---|---|
|id|uuid|否|内部主键|
|binding_id|uuid|否|绑定周期，禁止跨周期关联|
|event_time|timestamptz|否|来源时间|
|received_at|timestamptz|否|本站接收时间|
|source|text|否|遥测、实时、缓存或连接事件|
|protocol_version|text|是|协议版本|
|is_resend|boolean|是|原始重发标志|
|dedup_key|bytea|否|事件去重摘要|
|signals|jsonb|否|非位置字段，保留原始单位|
|location|jsonb|是|独立位置对象，含坐标系|
|quality|jsonb|否|无效字段及原因|

主外键、约束与查询索引

```sql
FOREIGN KEY (binding_id) REFERENCES vehicle_bindings(binding_id)
PRIMARY KEY (id)
UNIQUE (binding_id,source,dedup_key)
CHECK (source IN ('telemetry','live','cached','connectivity'))
CREATE INDEX events_time ON telemetry_events (binding_id,event_time DESC,id);
```

## 6. 数据覆盖 `coverage_intervals`

按信号组记录左闭右开区间。服务端串行合并同组相邻同状态段，不能以在线状态代替覆盖。

|字段|类型|允许空|含义|
|---|---|---|---|
|binding_id|uuid|否|绑定周期，禁止跨周期关联|
|signal_group|text|否|车况、行驶、充电或位置等|
|start_at|timestamptz|否|起点|
|end_at|timestamptz|是|终点，空为持续|
|state|text|否|有效、缺口、无授权、未配置、已核实静止休眠|
|reason|text|是|断档原因|

主外键、约束与查询索引

```sql
FOREIGN KEY (binding_id) REFERENCES vehicle_bindings(binding_id)
PRIMARY KEY (binding_id,signal_group,start_at)
CHECK (end_at IS NULL OR end_at>start_at)
CHECK (state IN ('covered','gap','denied','unconfigured','sleep_verified'))
CHECK (state<>'sleep_verified' OR (signal_group IN ('drive','charge') AND end_at IS NOT NULL AND reason IS NOT NULL))
EXCLUDE USING gist (binding_id WITH =, signal_group WITH =, tstzrange(start_at,end_at,'[)') WITH &&)
CREATE UNIQUE INDEX open_coverage ON coverage_intervals (binding_id,signal_group) WHERE end_at IS NULL;
```

## 7. 最新车况 `vehicle_snapshots`

一周期至多一行。按字段更新，过期与权限在读取时判断。stale 由核心字段时间计算。

|字段|类型|允许空|含义|
|---|---|---|---|
|binding_id|uuid|否|绑定周期，禁止跨周期关联|
|collected_at|timestamptz|是|默认展示组最旧有效时间，裁剪后重算|
|field_meta|jsonb|否|逐字段时间、来源事件、质量及单位|
|state|text|是|展示状态|
|battery_level|numeric(6,3)|是|BatteryLevel 电量|
|rated_range_km|double precision|是|额定续航|
|est_range_km|double precision|是|预计续航|
|charge_limit_soc|numeric(6,3)|是|充电上限|
|charge_type|text|是|交流或直流|
|charge_power_kw|double precision|是|充电功率|
|charger_voltage_v|double precision|是|充电电压 V|
|charger_current_a|double precision|是|充电电流 A|
|time_to_full_min|double precision|是|预计剩余分钟|
|charge_added_kwh|double precision|是|本次电池侧充入量|
|speed_kmh|double precision|是|车速 km/h|
|power_kw|double precision|是|行驶功率|
|shift_state|text|是|挡位|
|inside_temp_c|double precision|是|车内温度|
|outside_temp_c|double precision|是|车外温度|
|climate_on|boolean|是|空调开启|
|battery_heater_on|boolean|是|电池加热|
|locked|boolean|是|已上锁|
|sentry_mode|boolean|是|哨兵|
|doors_open|boolean|是|有车门开启|
|windows_open|boolean|是|有车窗开启|
|charge_port_open|boolean|是|充电口打开|
|odometer_km|double precision|是|总里程|
|software_version|text|是|车机版本|
|location_name|text|是|授权位置名称|

主外键、约束与查询索引

```sql
FOREIGN KEY (binding_id) REFERENCES vehicle_bindings(binding_id)
PRIMARY KEY (binding_id)
CHECK (state IN ('parked','driving','charging','asleep','offline'))
CHECK (charge_type IN ('AC','DC'))
CHECK (shift_state IN ('P','D','N','R'))
```

## 8. 行程 `drives`

列表、周月年报及能耗分组共用。耗电可信时允许净回收。

|字段|类型|允许空|含义|
|---|---|---|---|
|id|uuid|否|内部主键|
|binding_id|uuid|否|绑定周期，禁止跨周期关联|
|start_at|timestamptz(3)|否|开始时间|
|end_at|timestamptz(3)|是|结束，未结束不进统计|
|start_battery|numeric(6,3)|是|起始电量|
|end_battery|numeric(6,3)|是|结束电量|
|start_event_id|uuid|是|起始证据|
|end_event_id|uuid|是|结束证据|
|quality|text|否|CHECK 限定 complete、partial、unknown|
|rule_version|integer|否|计算规则版本|
|soc_ms|bigint[]|是|行程有效 SOC 时长，10 桶毫秒，缺测整列 NULL|
|start_address|text|是|起点地址|
|end_address|text|是|终点地址|
|start_odometer_km|double precision|是|起始里程|
|end_odometer_km|double precision|是|结束里程|
|distance_km|double precision|是|有效距离|
|energy_used_kwh|double precision|是|净耗电|
|max_speed_kmh|double precision|是|最高采样速度|
|outside_temp_c|double precision|是|行程代表外温|

主外键、约束与查询索引

```sql
FOREIGN KEY (binding_id) REFERENCES vehicle_bindings(binding_id)
PRIMARY KEY (id)
UNIQUE (binding_id,id)
CHECK (end_at IS NULL OR end_at>start_at)
CHECK (soc_ms IS NULL OR (array_dims(soc_ms) IS NOT DISTINCT FROM '[1:10]' AND array_position(soc_ms,NULL) IS NULL AND 0<=ALL(soc_ms)))
CHECK (distance_km>=0 AND max_speed_kmh>=0)
CREATE UNIQUE INDEX drives_open ON drives (binding_id) WHERE end_at IS NULL;
CREATE INDEX drives_page ON drives (binding_id,start_at DESC,id DESC) WHERE end_at IS NOT NULL;
```

## 9. 行驶采样 `drive_points`

同一父记录每毫秒一行，同刻不同信号合并。断档处分段展示。

|字段|类型|允许空|含义|
|---|---|---|---|
|binding_id|uuid|否|绑定周期，禁止跨周期关联|
|drive_id|uuid|否|父记录|
|ts|timestamptz(3)|否|采样时刻|
|event_refs|jsonb|否|各测量值来源事件|
|break_before|boolean|否|当前点前断线|
|lat|double precision|是|纬度|
|lng|double precision|是|经度|
|coord_system|text|是|坐标系|
|speed_kmh|double precision|是|同时刻车速|
|power_kw|double precision|是|同时刻行驶功率|
|battery_level|numeric(6,3)|是|同时刻电量|
|elevation_m|double precision|是|海拔米|

主外键、约束与查询索引

```sql
PRIMARY KEY (drive_id,ts)
FOREIGN KEY (binding_id,drive_id) REFERENCES drives(binding_id,id) ON DELETE CASCADE
CHECK ((lat IS NULL)=(lng IS NULL) AND (lat IS NULL)=(coord_system IS NULL))
CHECK (lat BETWEEN -90 AND 90 AND lng BETWEEN -180 AND 180)
```

## 10. 停车 `parking_sessions`

首页仅显示有连续证据的停车。一次停车可含多次充电。

|字段|类型|允许空|含义|
|---|---|---|---|
|id|uuid|否|内部主键|
|binding_id|uuid|否|绑定周期，禁止跨周期关联|
|start_at|timestamptz(3)|否|开始时间|
|end_at|timestamptz(3)|是|结束，未结束不进统计|
|start_battery|numeric(6,3)|是|起始电量|
|end_battery|numeric(6,3)|是|结束电量|
|start_event_id|uuid|是|起始证据|
|end_event_id|uuid|是|结束证据|
|quality|text|否|CHECK 限定 complete、partial、unknown|
|rule_version|integer|否|计算规则版本|
|previous_drive_id|uuid|是|前一段行程|
|continuous|boolean|是|停车证据是否连续|
|had_charge|boolean|是|期间是否充电|

主外键、约束与查询索引

```sql
FOREIGN KEY (binding_id) REFERENCES vehicle_bindings(binding_id)
PRIMARY KEY (id)
UNIQUE (binding_id,id)
CHECK (end_at IS NULL OR end_at>start_at)
UNIQUE (previous_drive_id)
FOREIGN KEY (binding_id,previous_drive_id) REFERENCES drives(binding_id,id)
CREATE UNIQUE INDEX parking_sessions_open ON parking_sessions (binding_id) WHERE end_at IS NULL;
CREATE INDEX parking_sessions_page ON parking_sessions (binding_id,start_at DESC,id DESC) WHERE end_at IS NOT NULL;
```

## 11. 充电 `charges`

电池侧计量，累计读数不能逐点求和。

|字段|类型|允许空|含义|
|---|---|---|---|
|id|uuid|否|内部主键|
|binding_id|uuid|否|绑定周期，禁止跨周期关联|
|start_at|timestamptz(3)|否|开始时间|
|end_at|timestamptz(3)|是|结束，未结束不进统计|
|start_battery|numeric(6,3)|是|起始电量|
|end_battery|numeric(6,3)|是|结束电量|
|start_event_id|uuid|是|起始证据|
|end_event_id|uuid|是|结束证据|
|quality|text|否|CHECK 限定 complete、partial、unknown|
|rule_version|integer|否|计算规则版本|
|parking_id|uuid|是|所属停车|
|charge_type|text|是|充电类型|
|energy_added_kwh|double precision|是|实际充入|
|peak_power_kw|double precision|是|采样峰值|
|avg_power_kw|double precision|是|时间加权平均|

主外键、约束与查询索引

```sql
FOREIGN KEY (binding_id) REFERENCES vehicle_bindings(binding_id)
PRIMARY KEY (id)
UNIQUE (binding_id,id)
CHECK (end_at IS NULL OR end_at>start_at)
FOREIGN KEY (binding_id,parking_id) REFERENCES parking_sessions(binding_id,id)
CHECK (charge_type IN ('AC','DC'))
CHECK (energy_added_kwh>=0)
CREATE UNIQUE INDEX charges_open ON charges (binding_id) WHERE end_at IS NULL;
CREATE INDEX charges_page ON charges (binding_id,start_at DESC,id DESC) WHERE end_at IS NOT NULL;
```

## 12. 充电采样 `charge_samples`

同一父记录每毫秒一行，同刻不同信号合并。断档处分段展示。

|字段|类型|允许空|含义|
|---|---|---|---|
|binding_id|uuid|否|绑定周期，禁止跨周期关联|
|charge_id|uuid|否|父记录|
|ts|timestamptz(3)|否|采样时刻|
|event_refs|jsonb|否|各测量值来源事件|
|break_before|boolean|否|当前点前断线|
|soc|numeric(6,3)|是|与首页一致的 BatteryLevel|
|power_kw|double precision|是|包侧充入功率|
|voltage_v|double precision|是|包电压 V|
|current_a|double precision|是|包电流 A|
|heater_active|boolean|是|电池加热|

主外键、约束与查询索引

```sql
PRIMARY KEY (charge_id,ts)
FOREIGN KEY (binding_id,charge_id) REFERENCES charges(binding_id,id) ON DELETE CASCADE
```

## 13. 电池观测 `battery_observations`

容量、满充续航分别判断，不直接推算 SOH。

|字段|类型|允许空|含义|
|---|---|---|---|
|binding_id|uuid|否|绑定周期，禁止跨周期关联|
|ts|timestamptz(3)|否|观测时间|
|odometer_km|double precision|是|同期里程|
|capacity_kwh|double precision|是|标称满充能量|
|range_km|double precision|是|满充额定续航|
|full_evidence|jsonb|是|满充证据、来源事件|
|quality|text|否|CHECK 限定 complete、partial、unknown|
|rule_version|integer|否|计算规则版本|

主外键、约束与查询索引

```sql
FOREIGN KEY (binding_id) REFERENCES vehicle_bindings(binding_id)
PRIMARY KEY (binding_id,ts)
CHECK (range_km IS NULL OR (full_evidence IS NOT NULL AND full_evidence<>'{}'::jsonb))
```

## 14. 软件版本（预留） `ota_history`

当前前端没有对应调用。首次观测不视作安装。

|字段|类型|允许空|含义|
|---|---|---|---|
|id|uuid|否|内部主键|
|binding_id|uuid|否|绑定周期，禁止跨周期关联|
|version|text|否|已观测版本|
|observed_at|timestamptz|否|首次观测|
|installed_at|timestamptz|是|有证据的安装时间|
|odometer_km|double precision|是|关联里程|

主外键、约束与查询索引

```sql
FOREIGN KEY (binding_id) REFERENCES vehicle_bindings(binding_id)
PRIMARY KEY (id)
UNIQUE (binding_id,observed_at)
```

