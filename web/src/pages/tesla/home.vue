<template>
  <view class="product">
    <view class="body">
      <view class="pair identity">
        <view class="row grow" @click="cycle">
          <text class="name crop">{{ car?.nickname || '我的车辆' }}</text><view class="down" />
        </view>
        <view class="row">
          <text v-if="state.isMockMode" class="gold small">模拟数据</text>
          <view class="action eye" :aria-label="state.privacyMode ? '已隐藏' : '隐私'" @click="store.togglePrivacy">
            <image class="symbol" :src="state.privacyMode ? '/static/hidden.svg' : '/static/eye.svg'" />
          </view>
        </view>
      </view>
      <view class="gallery">
        <text v-if="previewing" class="preview">状态预览</text>
        <Vehicle3DStage
          v-if="car"
          :key="car.id"
          :visible="visible"
          :paint="paint.code"
          :preview="preview"
          @preview="preview = $event"
          :state="!s || s.stale ? null : s.state"
        />
      </view>
      <view v-if="car && car.modelCode !== 'model3_highland'" class="notice">Model 3 示意模型</view>
      <view class="pair battery">
        <view class="soc">{{ num(s?.batteryLevel) }}<text v-if="s?.batteryLevel != null" class="unit">%</text></view>
        <view class="range" @click="est = !est">
          <text class="quiet">{{ est ? '预估' : '额定' }} ⇄　</text>{{ num(est ? s?.estRangeKm : s?.ratedRangeKm) }}<text v-if="(est ? s?.estRangeKm : s?.ratedRangeKm) != null" class="unit">km</text>
        </view>
      </view>
      <view class="row power">
        <view class="rail grow">
          <view class="fill" :style="{ width: pct(s?.batteryLevel) + '%' }" />
          <view v-if="s?.chargeLimitSoc != null" class="limit" :style="{ left: pct(s.chargeLimitSoc) + '%' }" />
        </view>
        <text v-if="s" class="quiet">充电上限 {{ num(s.chargeLimitSoc, '%') }}</text>
      </view>
      <Feedback v-if="!previewing" :status="snap.r" @retry="snap.refresh" />
      <template v-if="s">
        <view v-if="daily.r.data" class="today">
          <view class="tile">
            <view class="row"><image class="symbol" src="/static/drives-active.svg" />今日行驶</view>
            <view class="value">{{ num(daily.r.data.distanceKm, '', 1) }}<text class="unit">km</text></view>
          </view>
          <view class="tile">
            <view class="row"><image class="symbol" src="/static/bolt.svg" />平均电耗</view>
            <view class="value">{{ num(daily.r.data.whKm) }}<text class="unit">Wh/km</text></view>
          </view>
        </view>
        <view class="section">车况</view>
        <view class="entry status" :class="s.stale ? 'neutral' : s.state">
          <view class="pair">
            <image class="badge" :src="badge" />
            <view class="grow"><view class="state">{{ states[s.state] || '车况未知' }}</view>
              <view class="secondary">{{
                place(s.locationName, state.privacyMode, '位置已隐藏')
              }}</view></view
            >
            <view class="right quiet"
              ><view :class="{ gold: s.stale }">{{ previewing ? '状态预览' : s.stale ? '上次记录 · 已过期' : '更新于' }}</view
              >{{ stamp(s.collectedAt) }}</view
            ></view
          >
          <view v-if="s.state === 'charging'" class="metrics">
            <view class="metric"
              ><view class="value">{{ num(s.chargePowerKw, '', 1) }}<text class="unit">kW</text></view
              ><text class="quiet">{{ s.chargeType || '' }} 充电功率</text></view
            >
            <view class="metric"
              ><view class="value">{{ num(s.chargeAddedKwh, '', 1) }}<text class="unit">kWh</text></view
              ><text class="quiet">已充入</text></view
            >
            <view class="metric"
              ><view class="value">{{ num(s.timeToFullMin) }}<text class="unit">分钟</text></view
              ><text class="quiet">预计剩余</text></view
            >
          </view>
          <view
            v-if="s.state === 'charging' && (s.chargerVoltageV != null || s.chargerCurrentA != null)"
            class="quiet"
            >{{ num(s.chargerVoltageV, ' V') }}　{{ num(s.chargerCurrentA, ' A') }}</view
          >
          <view v-if="s.state === 'driving'" class="row detail"
            ><text class="value">{{ num(s.speedKmh, ' km/h') }}</text
            ><text class="spacer" />{{ s.shiftState || '—' }}　{{ num(s.powerKw, ' kW') }}</view
          >
          <view class="conditions"
            ><view v-for="item in conditions" :key="item[0]" class="condition"
              ><text class="quiet">{{ item[0] }}</text
              ><text>{{ item[1] }}</text></view
            ></view
          >
          <view class="pair detail"><text>总里程</text>{{ num(s.odometerKm, ' km') }}</view>
          <view class="pair detail"><text>软件版本</text><text>{{ s.softwareVersion || '—' }}</text></view>
        </view>
      </template>
      <view v-if="dev && state.isMockMode" class="section">场景预览</view>
      <view v-if="dev && state.isMockMode" class="row wrap"
        ><view v-for="(label, k) in scenarios" :key="k" class="action" @click="scenario(k)">{{
          label
        }}</view
        ></view>
      <template v-if="car">
        <view class="section">车辆外观</view>
        <view class="entry appearance">
          <view class="pair">
            <text class="state">{{ paint.name }}</text>
            <view class="action" :class="{ gold: !manual }" @click="choosePaint(null)">
              {{ manual ? '恢复原厂颜色' : '跟随原厂颜色' }}
            </view>
          </view>
          <view class="swatches">
            <view v-for="p in paints" :key="p.code" class="sample" role="button"
              :aria-label="p.name" :class="{ chosen: paint.code === p.code }" @click="choosePaint(p.code)">
              <view class="chip" :style="{ background: p.swatch }" />{{ p.name }}
            </view>
          </view>
        </view>
      </template>
    </view
    ><GlassTabBar current="home"
  /></view>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { onShow, onHide, onPullDownRefresh } from '@dcloudio/uni-app'
import Vehicle3DStage from '../../components/Vehicle3DStage.vue'
import GlassTabBar from '../../components/GlassTabBar.vue'
import Feedback from '../../components/Feedback.vue'
import { useApptslStore, useDay, useResource } from '../../services/store'
import { mockSnapshot, MOCK_VEHICLES } from '../../services/mockData'
import type { PaintCode } from '../../services/types'
import { PAINT_SPECS, validPaint, statusIcon, type PreviewState } from '../../utils/vehicleAppearance'
import { num, pct, place, stamp } from '../../utils/format'
const store = useApptslStore(),
  { activeVehicle: car, state, vehicles } = store,
  day = useDay()
const snap = useResource(
  (api, v) => api.snapshot(v, state.scenario),
  () => state.scenario,
)
const preview = ref<PreviewState>('auto')
const previewing = computed(() => preview.value !== 'auto')
const s = computed(() => {
  const mode = preview.value
  if (mode === 'auto') return snap.r.data
  const sample = mockSnapshot(state.isMockMode ? car.value?.id : MOCK_VEHICLES[0].id, mode === 'charging' ? 'charging_dc' : mode)
  return { ...sample, softwareVersion: snap.r.data?.softwareVersion, odometerKm: snap.r.data?.odometerKm }
})
const badge = computed(() => statusIcon(s.value?.stale ? '' : s.value?.state))
const manual = ref<PaintCode | null>(null)
const paintKey = computed(() => car.value
  ? 'apptsl.paint.v1.' + (state.isMockMode ? 'mock.' : 'real.') + car.value.id : '')
watch(paintKey, key => {
  preview.value = 'auto'
  manual.value = null
  if (!key) return
  try {
    const cached = uni.getStorageSync(key)
    if (validPaint(cached)) manual.value = cached
  } catch { /* Storage may be unavailable. */ }
}, { immediate: true, flush: 'sync' })
const paint = computed(() => {
  const code = manual.value || car.value?.paintCode
  return PAINT_SPECS[validPaint(code) ? code : 'solid_black']
})
function choosePaint(code: PaintCode | null) {
  if (!paintKey.value) return
  manual.value = code
  try {
    if (code) uni.setStorageSync(paintKey.value, code)
    else uni.removeStorageSync(paintKey.value)
  } catch { uni.showToast({ title: '外观偏好未能保存', icon: 'none' }) }
}
const daily = useResource(
  (api, v) => api.driveStats(v, 1),
  () => day.value,
)
const est = ref(false),
  visible = ref(true),
  dev = import.meta.env.DEV,
  paints = Object.values(PAINT_SPECS)
const states = {
  parked: '已停放',
  driving: '行驶中',
  charging: '充电中',
  asleep: '休眠中',
  offline: '离线',
}
const scenarios = {
  parked: '停车',
  driving: '驾驶',
  charging_ac: '交流充电',
  charging_dc: '直流充电',
  asleep: '休眠',
  offline: '离线',
  network_error: '网络异常',
  no_data: '无数据',
}
function scenario(k: keyof typeof scenarios) {
  state.scenario = k
}
function cycle() {
  if (vehicles.length > 1) {
    store.setVehicle(
      vehicles[(vehicles.findIndex((x) => x.id === state.activeVehicleId) + 1) % vehicles.length].id,
    )
  }
}
function flag(b: boolean, on = '开启', off = '关闭') {
  return b == null ? '—' : b ? on : off
}
const conditions = computed(() => {
  const x = s.value
  if (!x) return []
  return [
    ['车内', num(x.insideTempC, '°C', 1)],
    ['车外', num(x.outsideTempC, '°C', 1)],
    ['空调', flag(x.climateOn)],
    ['电池加热', flag(x.batteryHeaterOn)],
    ['车锁', flag(x.locked, '已锁', '未锁')],
    ['哨兵', flag(x.sentryMode)],
    [
      '门窗',
      flag(
        x.doorsOpen || x.windowsOpen
          ? true
          : x.doorsOpen === false && x.windowsOpen === false
            ? false
            : null,
        '未关',
        '已关',
      ),
    ],
    ['充电口', flag(x.chargePortOpen)],
  ]
})
onPullDownRefresh(async () => {
  try {
    await Promise.all([snap.revalidate(), daily.refresh()])
  } finally {
    uni.stopPullDownRefresh()
  }
})
onHide(() => {
  visible.value = false
  preview.value = 'auto'
})
onShow(() => {
  if (!visible.value) {
    snap.revalidate()
    daily.refresh()
  }
  visible.value = true
})
</script>
<style scoped>
.identity, .notice, .product .battery { position: relative; }
.identity { z-index: 1; margin: 0 -9px 8px 0; }
.name { font-size: 22px; font-weight: 600; line-height: 46px; }
.down {
  width: 7px; height: 7px; flex-shrink: 0;
  border: solid var(--soft); border-width: 0 1.6px 1.6px 0;
  transform: rotate(45deg); margin-top: -4px;
}
.symbol { width: 23px; height: 23px; }
.gallery { margin: 0 calc(0px - var(--edge)); }
.product .battery { margin: 20px 0 6px; align-items: baseline; line-height: 1.15; }
.soc, .range { letter-spacing: -.035em; font-size: 44px; font-weight: 600; }
.range { font-size: 35px; line-height: 46px; }
.range:active { opacity: .6; }
.range .quiet { letter-spacing: 0; font-weight: 400; }
.battery .unit { font-size: 16px; font-weight: 500; }
.power { margin-bottom: 20px; }
.power .quiet { font-size: 12px; }
.rail { height: 5px; background: #e3e5e8; position: relative; border-radius: 4px; }
.fill { height: 100%; background: linear-gradient(90deg,#dcc49b,#a27b42); border-radius: inherit; }
.limit { height: 11px; top: -3px; width: 2px; background: #956b2d; position: absolute; border-radius: 2px; box-shadow: 0 0 0 1px white; }
.today, .conditions { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 12px; }
.tile { padding: 16px; background: var(--mist); border-radius: 20px; color: #244c7c; }
.tile + .tile { background: var(--sun); color: #78572a; }
.tile .row { font-size: 14px; font-weight: 500; gap: 7px; }
.tile .symbol { width: 19px; height: 19px; }
.tile .value { color: var(--ink); font-size: clamp(24px,7.4vw,32px); margin-top: 9px; line-height: 1.2; white-space: normal; }
.tile .unit { font-size: 13px; white-space: nowrap; }
.state { font-size: 17px; font-weight: 600; }
.gallery { position: relative; }
.preview { position: absolute; left: 16px; top: 13px; z-index: 2; background: #fffaf0ed; color: #795828; font-size: 12px; padding: 4px 9px; border-radius: 12px; pointer-events: none; }
.product .entry.status { background: linear-gradient(165deg,#eef0f3,white 105px); }
.product .status.parked { background: linear-gradient(165deg,#f8eedb,white 110px); }
.product .status.driving { background: linear-gradient(165deg,#e2eefb,white 124px); }
.product .status.charging { background: linear-gradient(165deg,#fbefd9,white 128px); }
.driving .value { color: #305880; }
.charging .metric:first-child .value { color: #38765d; }
.badge { width: 25px; height: 25px; flex-shrink: 0; border-radius: 12px; background: #ffffffad; padding: 6px; }
.swatches { display: grid; grid-template-columns: repeat(5,minmax(0,1fr)); gap: 15px 0; margin: 10px -5px 2px; }
.sample { display: flex; flex-direction: column; align-items: center; gap: 7px; font-size: 12px; color: var(--soft); cursor: pointer; }
.chip { width: 32px; height: 32px; border-radius: 50%; box-shadow: inset 0 0 0 1px #24304122; }
.chip::after { content: ''; display: block; height: 100%; border-radius: inherit; background: radial-gradient(ellipse at 34% 18%,#ffffff55,transparent 52%); }
.chosen { color: #90672e; font-weight: 600; }
.chosen .chip { box-shadow: inset 0 0 0 1px #24304122,0 0 0 2px white,0 0 0 4px #c69c5c; }
.conditions { grid-template-columns: repeat(4,minmax(0,1fr)); gap: 18px 4px; margin: 20px 0; padding: 18px 0; border-block: 1px solid var(--line); }
.condition { display: flex; flex-direction: column; gap: 4px; font-weight: 500; }
.condition .quiet { font-weight: 400; }
.detail { margin-top: 12px; font-size: 14px; overflow-wrap: anywhere; }
.status .value { white-space: normal; }
.detail text:first-child { flex-shrink: 0; }
@media (max-width: 365px) {
  .tile { padding: 13px; }
  .tile .unit { font-size: 12px; }
  .condition { font-size: 13px; }
  .status .value { font-size: 17px; }
}
</style>
