# 小特助手备案期间的后端开发顺序

依据[端点示例索引](../接口资料/Tesla端点与响应字段.md)、[遥测信号索引](../接口资料/Tesla遥测字段索引.md)、[现有页面字段溯源](../接口资料/字段溯源.md)和[本站接口契约](../接口资料/接口契约.md)。索引来自公开文档，尚无中国区账户授权或车辆样本验证。以下是开发建议，尚未执行迁移或部署。

## 第一阶段　用一辆模拟车跑通首页

1. 延续[原方案第 6 节](小特助手产品需求与技术设计方案.md)。在 ECS 隔离测试库写 PostgreSQL 迁移。先做 accounts、wechat_identities、sessions、vehicle_bindings。对占用中的 account_id 和 VIN 分别建唯一约束。并发测试两个账户抢同车、同账户接两车、重复提交和解绑后重绑。短链与待批准请求按 V1.0 放在 Go 内存中。
2. Go 完成本站会话、owner 与 viewer 权限、绑定状态转换。将微信身份、Tesla 授权和车辆接口隔离成可替换的客户端。模拟身份仅在测试中使用。服务健康与注册核验分开，未查证时返回 unknown。凭据轮换按授权串行，保存新令牌和版本时防止旧请求覆盖新值。
3. 加 telemetry_events、vehicle_snapshots，按需增加 coverage_intervals。事件按 binding_id、发生时间、接收时间、来源、协议版本、重发标记及去重依据检索。仅存允许的信号，扩展值可用 JSONB，位置单独授权及清理。快照按字段保存值、来源、观测时间、有效性。历史迟到包可补历史，不能覆盖较新快照。
4. 用脱敏构造的上游响应和协议消息喂给真实解析器。先验收车辆列表、snapshot、drives/stats?days=1、overview。无历史时按契约返回空态，再用测试行程和充电记录验证非空结果。responses.json 仅用于比较本站输出。测试覆盖缺字段、明确无效、零值、乱序、重复、休眠、位置被拒及权限收回。

## 第二阶段　接入与回放

- [中国区](https://developer.tesla.cn/docs/fleet-api/getting-started/regions-countries)的合作伙伴注册和[车主授权](https://developer.tesla.cn/docs/fleet-api/authentication/third-party-tokens)分别记录。前者核对应用域名与公钥，后者核对实际授权范围。候选车遍历分页，示例中的 OWNER 可作为测试正例，缺失和未知值不授予车主权限。
- 先查 fleet_status，再按[官方流程](https://developer.tesla.cn/docs/fleet-api/fleet-telemetry)配对并签名配置。配置写入串行处理。区分请求成功、目标 VIN 未被跳过、回查 synced、收到可归属的首包。分别模拟 missing_key、固件不支持、配置额度不足及长期无包。
- [官方接收服务](https://github.com/teslamotors/fleet-telemetry/tree/fed2634bcbc4003b614195043deefe4858cf8c4d)处理车辆 mTLS WebSocket。本站消费其输出。按实际 dispatcher 的编码测试解码。示例 logger 适合调试，Redis Pub/Sub 不提供历史重放。明确持久化成功的边界后再决定生产队列和 ACK 策略。
- Payload 允许缺 VIN。只能使用可信连接上下文补足归属，无法归属则拒绝入账。created_at 和接收时间分开，is_resend 不能用作唯一键。同一时间不同信号均须保留。模拟旧绑定的重传包在新绑定建立后到达。
- 解绑、停采或中途退出时先停止本地采集，核对配置归属、绑定代次和其他依赖。需要清理时在凭据仍可用时调用 DELETE /api/1/vehicles/{vin}/fleet_telemetry_config。检查 updated_vehicles 并回查，401、403、404、超时分别保留处理结果。可恢复错误重试前重新校验归属，避免旧任务删除新配置。

## 第三阶段　实车校准

保留脱敏证据，逐项核对中国区注册、车主和共享车辆的差异、休眠缓存、无位置授权、签名配置、首包、行驶停车、交流和直流充电、断线补传及远端删除。按车辆和固件记录样本。先确认电流正负、计数器重置、采样间隔、里程和续航单位，再启用依赖这些条件的能耗和健康统计。未授权、未配置、采样断档均不计为零。

## 中国站阅读目录

- [公告和API变更日志](https://developer.tesla.cn/docs/fleet-api/announcements)
- [概述](https://developer.tesla.cn/docs/fleet-api/authentication/overview)
- [生成合作伙伴身份验证令牌](https://developer.tesla.cn/docs/fleet-api/authentication/partner-tokens)
- [代表客户生成第三方令牌](https://developer.tesla.cn/docs/fleet-api/authentication/third-party-tokens)
- [充电端点](https://developer.tesla.cn/docs/fleet-api/endpoints/charging-endpoints)
- [能量端点](https://developer.tesla.cn/docs/fleet-api/endpoints/energy)
- [合作伙伴端点](https://developer.tesla.cn/docs/fleet-api/endpoints/partner-endpoints)
- [用户端点](https://developer.tesla.cn/docs/fleet-api/endpoints/user-endpoints)
- [车辆指令](https://developer.tesla.cn/docs/fleet-api/endpoints/vehicle-commands)
- [车辆端点](https://developer.tesla.cn/docs/fleet-api/endpoints/vehicle-endpoints)
- [Vehicle Management](https://developer.tesla.cn/docs/fleet-api/endpoints/vehicle-management)
- [车队Telemetry](https://developer.tesla.cn/docs/fleet-api/fleet-telemetry)
- [Available Data](https://developer.tesla.cn/docs/fleet-api/fleet-telemetry/available-data)
- [API最佳实践](https://developer.tesla.cn/docs/fleet-api/getting-started/best-practices)
- [惯例](https://developer.tesla.cn/docs/fleet-api/getting-started/conventions)
- [合法的](https://developer.tesla.cn/docs/fleet-api/getting-started/legal)
- [地区和国家](https://developer.tesla.cn/docs/fleet-api/getting-started/regions-countries)
- [订阅计划](https://developer.tesla.cn/docs/fleet-api/getting-started/subscription-plans)
- [什么是 Fleet API](https://developer.tesla.cn/docs/fleet-api/getting-started/what-is-fleet-api)
- [联系我们](https://developer.tesla.cn/docs/fleet-api/support/contact)
- [常问问题](https://developer.tesla.cn/docs/fleet-api/support/faq)
- [开发者指南](https://developer.tesla.cn/docs/fleet-api/virtual-keys/developer-guide)
- [理解虚拟密钥](https://developer.tesla.cn/docs/fleet-api/virtual-keys/overview)
