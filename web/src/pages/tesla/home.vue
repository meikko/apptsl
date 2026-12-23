<template>
  <view class="apple-page">
    <view class="apple-shell">
      <!-- Top Vehicle Switcher & Source Badges -->
      <view class="top-bar">
        <view class="veh-switch" @click="cycleVehicle">
          <text class="veh-nick">{{ activeVehicle.nickname }}</text>
          <text class="veh-arrow">▾</text>
        </view>
        <view class="top-right">
          <view class="glass-pill glass-pill-gold">
            <text>{{ snapshot.isMock ? '模拟数据' : '实车缓存' }}</text>
          </view>
          <view class="glass-pill" @click="togglePrivacy">
            <text>{{ store.state.privacyMode ? '隐私已开' : '脱敏' }}</text>
          </view>
        </view>
      </view>

      <!-- Hero Battery & Freshness Header (Answers the 3 core questions immediately) -->
      <view class="hero-status glass-card glass-card-gold">
        <view class="hero-main-row">
          <view class="soc-block">
            <text class="soc-value tabular-num" :class="{ 'soc-unknown': snapshot.batteryLevel === null }">
              {{ formatBatteryPct(snapshot.batteryLevel) }}
            </text>
            <view class="range-toggle" @click="useEstRange = !useEstRange">
              <text class="range-num tabular-num">
                {{ formatNullableNum(useEstRange ? snapshot.estRangeKm : snapshot.ratedRangeKm, ' km') }}
              </text>
              <text class="range-tag">{{ useEstRange ? '真实预估 ⇄' : 'CLTC 表显 ⇄' }}</text>
            </view>
          </view>

          <view class="freshness-block">
            <text class="state-chip" :class="'state-' + snapshot.state">{{ snapshot.stateLabel }}</text>
            <text class="update-time tabular-num">更新 {{ formatShortDateTime(snapshot.collectedAt) }}</text>
            <text class="location-line">{{ maskText(snapshot.locationName, store.state.privacyMode) }}</text>
          </view>
        </view>

        <!-- Liquid Glass Battery Gauge Bar -->
        <view class="battery-bar-shell">
          <view
            v-if="snapshot.batteryLevel !== null"
            class="battery-bar-fill"
            :class="{ 'bar-charging': snapshot.isCharging, 'bar-low': (snapshot.batteryLevel ?? 100) < 20 }"
            :style="{ width: Math.max(4, Math.min(100, snapshot.batteryLevel)) + '%' }"
          />
          <view
            v-if="snapshot.chargeLimitSoc !== null"
            class="battery-limit-tick"
            :style="{ left: snapshot.chargeLimitSoc + '%' }"
          />
        </view>
        <view class="battery-foot">
          <text class="muted-text">
            {{ snapshot.isCharging ? '正在充电' : '未在充电' }}
            <text v-if="snapshot.chargeLimitSoc !== null"> · 上限 {{ snapshot.chargeLimitSoc }}%</text>
          </text>
          <text class="gold-text tabular-num">
            今日 {{ snapshot.todayDistanceKm }} km · {{ snapshot.todayEfficiencyWhKm }} Wh/km
          </text>
        </view>
      </view>

      <!-- Error / Stale / Sleep Banners -->
      <view v-if="snapshot.dataStatus === 'network_error' || snapshot.dataStatus === 'no_data'" class="alert-card glass-card">
        <text class="alert-title">{{ snapshot.dataStatus === 'network_error' ? '数据刷新失败' : '暂无车况快照' }}</text>
        <text class="alert-msg">{{ snapshot.errorMessage }}</text>
      </view>
      <view v-else-if="snapshot.dataStatus === 'stale_cache'" class="sleep-card glass-card glass-card-blue">
        <text class="sleep-text">车辆正在深度休眠 · 为避免唤醒掉电，当前展示 {{ formatShortDateTime(snapshot.collectedAt) }} 的上次采集缓存。</text>
      </view>

      <!-- Photorealistic Studio Vehicle Showcase (4-Angle Swipe + Real-Time FX) -->
      <view class="stage-spacer">
        <Vehicle3DStage
          :model-label="activeVehicle.modelName"
          :paint-name="appearance.paint.name"
          :paint-hex="appearance.paint.hex"
          :vehicle-state="snapshot.state"
          :state-label="snapshot.stateLabel"
          :speed-kmh="snapshot.speedKmh || 0"
          :sentry-mode="snapshot.sentryMode"
          :tpms="snapshot.tpms"
        />
      </view>

      <!-- Live State Ribbon: Charging / Driving Telemetry -->
      <view v-if="snapshot.isCharging" class="live-ribbon glass-card glass-card-blue">
        <view class="ribbon-head">
          <text class="ribbon-title">
            {{ snapshot.chargeType === 'DC' ? '⚡ 直流超级快充进行中' : '⚡ 交流慢充进行中' }}
          </text>
          <text class="ribbon-eta tabular-num">剩余约 {{ formatDurationMin(snapshot.timeToFullMin || 0) }}</text>
        </view>
        <view class="ribbon-grid">
          <view class="r-cell">
            <text class="r-label">实时功率</text>
            <text class="r-val gold-text tabular-num">{{ formatNullableNum(snapshot.chargePowerKw, ' kW', 1) }}</text>
          </view>
          <view class="r-cell">
            <text class="r-label">电压 / 电流</text>
            <text class="r-val blue-text tabular-num">
              {{ formatNullableNum(snapshot.chargerVoltageV, 'V') }} · {{ formatNullableNum(snapshot.chargerCurrentA, 'A') }}
            </text>
          </view>
          <view class="r-cell">
            <text class="r-label">本次已充</text>
            <text class="r-val tabular-num">+{{ formatNullableNum(snapshot.chargeAddedKwh, ' kWh', 1) }}</text>
          </view>
        </view>
      </view>

      <view v-else-if="snapshot.state === 'driving'" class="live-ribbon glass-card glass-card-gold">
        <view class="ribbon-head">
          <text class="ribbon-title">实时行车遥测 · {{ snapshot.shiftState }} 挡</text>
          <text class="ribbon-eta">仅只读监测</text>
        </view>
        <view class="ribbon-grid">
          <view class="r-cell">
            <text class="r-label">当前车速</text>
            <text class="r-val gold-text tabular-num">{{ formatNullableNum(snapshot.speedKmh, ' km/h') }}</text>
          </view>
          <view class="r-cell">
            <text class="r-label">瞬时功率</text>
            <text class="r-val blue-text tabular-num">{{ formatNullableNum(snapshot.powerKw, ' kW', 1) }}</text>
          </view>
          <view class="r-cell">
            <text class="r-label">座舱温度</text>
            <text class="r-val tabular-num">{{ formatNullableNum(snapshot.insideTempC, '°C', 1) }}</text>
          </view>
        </view>
      </view>

      <!-- Read-Only Status Grid (NO control buttons, strictly read-only Tesla App layout) -->
      <view class="section-heading">
        <text class="section-title">车辆状态（纯只读）</text>
        <text class="section-sub">{{ activeVehicle.wheelName }} · 账号匹配车漆</text>
      </view>

      <view class="ro-grid">
        <!-- Climate & Environment -->
        <view class="ro-card glass-card">
          <text class="ro-kicker">温控环境</text>
          <view class="ro-big-row">
            <text class="ro-big tabular-num">{{ formatNullableNum(snapshot.insideTempC, '°', 1) }}</text>
            <text class="ro-small muted-text tabular-num">车外 {{ formatNullableNum(snapshot.outsideTempC, '°C', 1) }}</text>
          </view>
          <text class="ro-foot">
            {{ snapshot.climateOn ? '空调运行中' : '空调已关闭' }}{{ snapshot.batteryHeaterOn ? ' · 电池预热中' : '' }}
          </text>
        </view>

        <!-- Security & Closures -->
        <view class="ro-card glass-card">
          <text class="ro-kicker">安防与车体</text>
          <view class="status-tags">
            <text class="mini-tag" :class="snapshot.locked ? 'tag-ok' : 'tag-warn'">
              {{ snapshot.locked ? '已锁车' : '未锁车' }}
            </text>
            <text class="mini-tag" :class="snapshot.sentryMode ? 'tag-blue' : 'tag-muted'">
              {{ snapshot.sentryMode ? '哨兵开启' : '哨兵关闭' }}
            </text>
            <text class="mini-tag tag-muted">
              {{ snapshot.doorsOpen || snapshot.windowsOpen ? '有门窗未关' : '门窗已闭合' }}
            </text>
            <text class="mini-tag" :class="snapshot.chargePortOpen ? 'tag-gold' : 'tag-muted'">
              {{ snapshot.chargePortOpen ? '充电口已开' : '充电口关闭' }}
            </text>
          </view>
        </view>
      </view>

      <!-- 4-Wheel TPMS Read-Only Card -->
      <view class="tpms-card glass-card">
        <view class="tpms-head">
          <text class="ro-kicker">四轮胎压监测 (TPMS · bar)</text>
          <text class="tpms-sub">{{ snapshot.tpms.updatedAt }}</text>
        </view>
        <view class="tpms-grid">
          <view class="tpms-cell">
            <text class="tpms-pos">左前 FL</text>
            <text class="tpms-val tabular-num">{{ formatNullableNum(snapshot.tpms.fl, '', 2) }}</text>
          </view>
          <view class="tpms-cell">
            <text class="tpms-pos">右前 FR</text>
            <text class="tpms-val tabular-num">{{ formatNullableNum(snapshot.tpms.fr, '', 2) }}</text>
          </view>
          <view class="tpms-cell">
            <text class="tpms-pos">左后 RL</text>
            <text class="tpms-val tabular-num">{{ formatNullableNum(snapshot.tpms.rl, '', 2) }}</text>
          </view>
          <view class="tpms-cell">
            <text class="tpms-pos">右后 RR</text>
            <text class="tpms-val tabular-num">{{ formatNullableNum(snapshot.tpms.rr, '', 2) }}</text>
          </view>
        </view>
      </view>

      <!-- Vehicle Spec & Quick Jump Summary -->
      <view class="spec-card glass-card">
        <view class="spec-row">
          <text class="muted-text">总行驶里程</text>
          <text class="tabular-num gold-text">{{ formatNullableNum(snapshot.odometerKm, ' km') }}</text>
        </view>
        <view class="spec-row">
          <text class="muted-text">车架号 VIN</text>
          <text class="tabular-num">{{ store.state.privacyMode ? 'LRW***********' : activeVehicle.vinMasked }}</text>
        </view>
        <view class="spec-row">
          <text class="muted-text">当前车机固件</text>
          <text class="tabular-num blue-text">v{{ snapshot.softwareVersion }}</text>
        </view>
      </view>

      <!-- OTA Software Update History (Embedded in Home Tab as requested) -->
      <view class="section-heading">
        <text class="section-title">OTA 更新记录</text>
        <text class="section-sub">共 {{ store.otaUpdates.length }} 次升级 · 参照 TeslaMate Updates</text>
      </view>

      <view class="ota-card glass-card">
        <view
          v-for="(item, idx) in visibleOtaList"
          :key="item.id"
          class="ota-item"
          :class="{ 'ota-first': idx === 0 }"
        >
          <view class="ota-axis">
            <view class="ota-dot" :class="{ 'ota-dot-latest': idx === 0 }" />
            <view v-if="idx < visibleOtaList.length - 1" class="ota-line" />
          </view>
          <view class="ota-body">
            <view class="ota-row-top">
              <view class="ota-ver-wrap">
                <text class="ota-ver tabular-num">{{ item.version }}</text>
                <text v-if="idx === 0" class="ota-latest-pill">当前版本</text>
              </view>
              <text class="ota-date tabular-num">{{ item.installedAt }}</text>
            </view>
            <text class="ota-meta tabular-num">
              升级时里程 {{ item.odometerKm.toLocaleString() }} km · 距上一版本 {{ item.daysOnPrevious }} 天
            </text>
            <view class="ota-tags">
              <text v-for="hl in item.highlights" :key="hl" class="ota-hl">{{ hl }}</text>
            </view>
          </view>
        </view>

        <view v-if="store.otaUpdates.length > 3" class="ota-more" @click="expandOta = !expandOta">
          <text>{{ expandOta ? '收起历史 OTA 记录 ▲' : `展开全部 ${store.otaUpdates.length} 条 OTA 记录 ▾` }}</text>
        </view>
      </view>

      <!-- Dev Acceptance Scenario & Paint Preview Panel -->
      <view class="section-heading">
        <text class="section-title">开发验收模拟控制台</text>
        <text class="section-sub" @click="showDevPanel = !showDevPanel">{{ showDevPanel ? '收起' : '展开' }}</text>
      </view>

      <view v-if="showDevPanel" class="dev-panel glass-card">
        <text class="dev-sub">切换车况状态（验证停车/驾驶/充电/休眠/断网/无数据）</text>
        <view class="chip-wrap">
          <view
            v-for="sc in scenarios"
            :key="sc.id"
            class="dev-chip"
            :class="{ active: store.state.scenario === sc.id }"
            @click="store.setScenario(sc.id)"
          >
            <text>{{ sc.label }}</text>
          </view>
        </view>

        <text class="dev-sub dev-mt">预览车漆匹配（默认按账号车辆自动匹配：黑色焕新 3）</text>
        <view class="paint-row">
          <view
            v-for="p in paintList"
            :key="p.code"
            class="paint-dot-wrap"
            :class="{ active: appearance.paint.code === p.code }"
            @click="store.setPaintOverride(p.code)"
          >
            <view class="paint-dot" :style="{ background: p.swatch }" />
            <text class="paint-label">{{ p.name.split(' ')[0] }}</text>
          </view>
        </view>
      </view>
    </view>

    <GlassTabBar current="home" />
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import GlassTabBar from '../../components/GlassTabBar.vue'
import Vehicle3DStage from '../../components/Vehicle3DStage.vue'
import { useApptslStore } from '../../services/store'
import type { VehicleScenarioId } from '../../services/types'
import {
  formatBatteryPct,
  formatDurationMin,
  formatNullableNum,
  formatShortDateTime,
  maskText,
} from '../../utils/format'
import { PAINT_SPECS, resolveVehicleAppearance } from '../../utils/vehicleAppearance'

const store = useApptslStore()
const activeVehicle = store.activeVehicle
const snapshot = store.vehicleSnapshot

const useEstRange = ref(false)
const expandOta = ref(false)
const showDevPanel = ref(true)

const appearance = computed(() =>
  resolveVehicleAppearance(activeVehicle.value, store.state.paintOverride),
)

const visibleOtaList = computed(() =>
  expandOta.value ? store.otaUpdates : store.otaUpdates.slice(0, 3),
)

const scenarios: Array<{ id: VehicleScenarioId; label: string }> = [
  { id: 'parked', label: '停车' },
  { id: 'driving', label: '驾驶中' },
  { id: 'charging_dc', label: '直流超充' },
  { id: 'charging_ac', label: '交流家充' },
  { id: 'asleep', label: '休眠缓存' },
  { id: 'network_error', label: '断网失败' },
  { id: 'no_data', label: '无数据' },
]

const paintList = Object.values(PAINT_SPECS)

function cycleVehicle() {
  const idx = store.vehicles.findIndex((v) => v.id === activeVehicle.value.id)
  const next = store.vehicles[(idx + 1) % store.vehicles.length]
  store.setVehicle(next.id)
  uni.showToast({ title: `已切换：${next.nickname}`, icon: 'none' })
}

function togglePrivacy() {
  store.togglePrivacy()
}
</script>

<style scoped>
.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.veh-switch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.11);
}

.veh-nick {
  font-size: 16px;
  font-weight: 600;
  color: #f6f8fc;
}

.veh-arrow {
  font-size: 12px;
  color: #c9a46a;
}

.top-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.hero-status {
  padding: 18px 18px 16px;
}

.hero-main-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.soc-block {
  display: flex;
  flex-direction: column;
}

.soc-value {
  font-size: 46px;
  font-weight: 700;
  line-height: 1.02;
  letter-spacing: -1px;
  color: #f9f2e4;
}

.soc-unknown {
  color: #8b96ab;
}

.range-toggle {
  margin-top: 6px;
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.range-num {
  font-size: 15px;
  font-weight: 600;
  color: #63b3ff;
}

.range-tag {
  font-size: 11px;
  color: #93a1b7;
}

.freshness-block {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  text-align: right;
  max-width: 55%;
}

.state-chip {
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  background: rgba(255, 255, 255, 0.08);
  color: #e6edf7;
}

.state-charging {
  background: rgba(47, 124, 246, 0.24);
  color: #8bc4ff;
  border: 1px solid rgba(99, 179, 255, 0.4);
}

.state-driving {
  background: rgba(201, 164, 106, 0.24);
  color: #ebd09d;
  border: 1px solid rgba(201, 164, 106, 0.42);
}

.state-offline {
  background: rgba(242, 95, 92, 0.2);
  color: #ff9c9a;
}

.update-time {
  font-size: 11px;
  color: #a6b2c7;
}

.location-line {
  font-size: 11px;
  color: #7d89a0;
}

.battery-bar-shell {
  position: relative;
  height: 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  margin: 14px 0 9px;
  overflow: hidden;
}

.battery-bar-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #c9a46a 0%, #63b3ff 100%);
  transition: width 0.35s ease;
}

.bar-charging {
  background: linear-gradient(90deg, #2f7cf6 0%, #63b3ff 55%, #e4c68e 100%);
  box-shadow: 0 0 14px rgba(99, 179, 255, 0.65);
}

.bar-low {
  background: linear-gradient(90deg, #f25f5c 0%, #e5a94c 100%);
}

.battery-limit-tick {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  background: rgba(255, 255, 255, 0.72);
}

.battery-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
}

.alert-card {
  margin-top: 12px;
  padding: 14px 16px;
  border-color: rgba(242, 95, 92, 0.36);
  background: rgba(58, 18, 22, 0.56);
}

.alert-title {
  display: block;
  font-size: 14px;
  font-weight: 600;
  color: #ff9b99;
  margin-bottom: 4px;
}

.alert-msg {
  font-size: 12px;
  color: #d9c0c0;
  line-height: 1.5;
}

.sleep-card {
  margin-top: 12px;
  padding: 12px 14px;
}

.sleep-text {
  font-size: 12px;
  color: #a9c7ee;
  line-height: 1.55;
}

.stage-spacer {
  margin-top: 14px;
}

.live-ribbon {
  margin-top: 14px;
  padding: 14px 16px;
}

.ribbon-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.ribbon-title {
  font-size: 13px;
  font-weight: 600;
  color: #eef3fb;
}

.ribbon-eta {
  font-size: 12px;
  color: #9dc7ff;
}

.ribbon-grid {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}

.r-cell {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.r-label {
  font-size: 11px;
  color: #8c98ad;
}

.r-val {
  font-size: 16px;
  font-weight: 700;
  color: #f3f6fb;
}

.ro-grid {
  display: flex;
  gap: 12px;
}

.ro-card {
  flex: 1;
  padding: 14px;
}

.ro-kicker {
  display: block;
  font-size: 12px;
  color: #97a3b8;
  margin-bottom: 8px;
}

.ro-big-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.ro-big {
  font-size: 28px;
  font-weight: 700;
  color: #f3ece0;
}

.ro-small {
  font-size: 12px;
}

.ro-foot {
  display: block;
  margin-top: 8px;
  font-size: 11px;
  color: #8492a8;
}

.status-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.mini-tag {
  padding: 4px 8px;
  border-radius: 10px;
  font-size: 11px;
}

.tag-ok {
  background: rgba(52, 211, 153, 0.16);
  color: #7ef0c4;
}

.tag-blue {
  background: rgba(47, 124, 246, 0.2);
  color: #8cc5ff;
}

.tag-gold {
  background: rgba(201, 164, 106, 0.22);
  color: #e6cb96;
}

.tag-warn {
  background: rgba(229, 169, 76, 0.2);
  color: #f6ca7c;
}

.tag-muted {
  background: rgba(255, 255, 255, 0.06);
  color: #9ba8bd;
}

.tpms-card {
  margin-top: 12px;
  padding: 14px 16px;
}

.tpms-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.tpms-sub {
  font-size: 11px;
  color: #7d89a0;
}

.tpms-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}

.tpms-cell {
  padding: 10px 6px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.07);
  text-align: center;
}

.tpms-pos {
  display: block;
  font-size: 11px;
  color: #8895ab;
  margin-bottom: 4px;
}

.tpms-val {
  font-size: 16px;
  font-weight: 700;
  color: #e4c68e;
}

.spec-card {
  margin-top: 12px;
  padding: 4px 16px;
}

.spec-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
  font-size: 13px;
}

.spec-row:last-child {
  border-bottom: none;
}

.ota-card {
  padding: 16px;
}

.ota-item {
  display: flex;
  gap: 12px;
}

.ota-axis {
  width: 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 4px;
}

.ota-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #4e6385;
  border: 2px solid #0b0f17;
}

.ota-dot-latest {
  background: #e4c68e;
  box-shadow: 0 0 10px rgba(228, 198, 142, 0.8);
}

.ota-line {
  width: 1.5px;
  flex: 1;
  min-height: 40px;
  background: linear-gradient(180deg, rgba(201, 164, 106, 0.45), rgba(47, 124, 246, 0.16));
  margin: 4px 0;
}

.ota-body {
  flex: 1;
  padding-bottom: 16px;
}

.ota-row-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ota-ver-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
}

.ota-ver {
  font-size: 15px;
  font-weight: 700;
  color: #f4f6fa;
}

.ota-latest-pill {
  font-size: 10px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(201, 164, 106, 0.22);
  color: #e6cb96;
  border: 1px solid rgba(201, 164, 106, 0.36);
}

.ota-date {
  font-size: 11px;
  color: #8492a8;
}

.ota-meta {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: #93a1b8;
}

.ota-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.ota-hl {
  font-size: 11px;
  padding: 3px 8px;
  border-radius: 8px;
  background: rgba(47, 124, 246, 0.14);
  border: 1px solid rgba(99, 179, 255, 0.22);
  color: #b7d7ff;
}

.ota-more {
  text-align: center;
  padding-top: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 12px;
  color: #d9b87c;
}

.dev-panel {
  padding: 14px 16px;
}

.dev-sub {
  display: block;
  font-size: 12px;
  color: #93a1b7;
  margin-bottom: 10px;
}

.dev-mt {
  margin-top: 14px;
}

.chip-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.dev-chip {
  padding: 6px 12px;
  border-radius: 12px;
  font-size: 12px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #a8b5ca;
}

.dev-chip.active {
  background: linear-gradient(135deg, rgba(201, 164, 106, 0.28), rgba(47, 124, 246, 0.28));
  border-color: rgba(201, 164, 106, 0.45);
  color: #f7efe0;
  font-weight: 600;
}

.paint-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.paint-dot-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 6px 8px;
  border-radius: 12px;
  border: 1px solid transparent;
}

.paint-dot-wrap.active {
  background: rgba(201, 164, 106, 0.14);
  border-color: rgba(201, 164, 106, 0.42);
}

.paint-dot {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.35);
}

.paint-label {
  font-size: 10px;
  color: #b4bfd2;
}
</style>
