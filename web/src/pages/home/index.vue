<template>
  <view class="product">
    <view class="body">
      <view class="pair identity">
        <view class="row grow" @click="chooseVehicle">
          <text class="name crop">{{ car?.nickname || car?.modelName || '我的车辆' }}</text><view v-if="vehicles.length > 1" class="down" />
        </view>
        <view class="row">
          <text v-if="state.isMockMode" class="gold small">模拟数据</text>
          <view class="action eye" :aria-label="state.privacyMode ? '已隐藏' : '隐私'" @click="store.togglePrivacy">
            <image class="symbol" :src="state.privacyMode ? '/static/hidden.png' : '/static/eye.png'" />
          </view>
        </view>
      </view>
      <view class="gallery">
        <view v-if="previewing" class="preview-hit" role="button" @click.stop="preview = 'auto'">
          <text class="preview">退出模型预览 ×</text>
        </view>
        <Vehicle3DStage
          v-if="car"
          :visible="visible"
          :paint="paint.code"
          :preview="preview"
          @preview="preview = $event"
          :state="stageState"
        />
      </view>
      <view v-if="car && (car.modelCode === 'unknown' || car.paintCode === 'unknown')" class="notice">车辆外观仅供示意</view>
      <view v-else-if="car && car.modelCode !== 'model3_highland'" class="notice">Model 3 示意模型</view>
      <view class="pair battery">
        <view class="soc">{{ num(s?.batteryLevel) }}<text v-if="s?.batteryLevel != null" class="unit">%</text></view>
        <view class="range" @click="est = !est">
          <text class="quiet">{{ est ? '预估' : '额定' }} ⇄　</text>{{ num(est ? s?.estRangeKm : s?.ratedRangeKm) }}<text v-if="(est ? s?.estRangeKm : s?.ratedRangeKm) != null" class="unit">km</text>
        </view>
      </view>
      <view class="row power">
        <view class="rail grow">
          <view class="fill" :style="{ width: pct(s?.batteryLevel) + '%' }" />
        </view>
      </view>
      <Feedback :status="s ? undefined : snap.r" @retry="snap.refresh" />
      <template v-if="s">
        <view v-if="daily.r.data" class="summary sky">
          <view class="pair">
            <view class="row"><image class="symbol" src="/static/drives-active.png" />今日行驶</view>
            <text class="quiet">{{ daily.r.data.count }} 段</text>
          </view>
          <view class="hero">{{ num(daily.r.data.distanceKm, '', 1) }}<text v-if="daily.r.data.distanceKm != null" class="unit">km</text></view>
          <view class="twins">
            <view>行驶耗电<view class="figure">{{ num(daily.r.data.energyUsedKwh, ' kWh', 2) }}</view></view>
            <view>平均电耗<view class="figure">{{ num(daily.r.data.whKm, ' Wh/km') }}</view></view>
          </view>
        </view>
        <Feedback v-if="daily.r.error" :status="daily.r" @retry="daily.refresh" />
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
              ><view :class="{ gold: s.stale }">{{ s.stale ? '上次记录 · 已过期' : '更新于' }}</view
              >{{ stamp(s.collectedAt) }}</view
            ></view
          >
          <view v-if="s.state === 'parked' && !s.stale && info?.parking" class="park">
            已停车 {{ duration((info.through - info.parking.since) / 60000) }}
          </view>
          <view v-if="s.state === 'charging'" class="metrics">
            <view class="metric"
              ><view class="value">{{ num(s.chargePowerKw, '', 1) }}<text v-if="s.chargePowerKw != null" class="unit">kW</text></view
              ><text class="quiet">{{ chargeName(s.chargeType) }} 充电功率</text></view
            >
            <view class="metric"
              ><view class="value">{{ num(s.chargeAddedKwh, '', 1) }}<text v-if="s.chargeAddedKwh != null" class="unit">kWh</text></view
              ><text class="quiet">已充入</text></view
            >
            <view class="metric"
              ><view class="value">{{ num(s.timeToFullMin) }}<text v-if="s.timeToFullMin != null" class="unit">分钟</text></view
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
          <view class="temperatures">
            <view>车内　{{ num(s.insideTempC, '°C', 1) }}</view>
            <view>车外　{{ num(s.outsideTempC, '°C', 1) }}</view>
          </view>
          <view class="conditions">
            <view v-for="item in conditions" :key="item.name" class="condition">
              <view class="pair">
                <text>{{ item.name }}</text>
                <view v-if="item.on != null" class="indicator" :class="{on:item.on, warn:item.warn}" aria-hidden="true" />
              </view>
              <text :class="item.warn ? 'gold' : 'quiet'">{{ item.label }}</text>
            </view>
          </view>
          <view class="pair detail"><text>总里程</text>{{ num(s.odometerKm, ' km') }}</view>
          <view class="pair detail"><text>软件版本</text><text>{{ s.softwareVersion || '—' }}</text></view>
        </view>
      </template>
      <Feedback v-if="overview.r.error" :status="overview.r" @retry="overview.refresh" />
      <template v-if="info && (info.lastDrive || info.lastCharge)">
        <view class="section">最近活动</view>
        <view v-if="info.lastDrive" class="entry sky" @click="lastTrip">
          <view class="pair"><view class="row"><image class="symbol" src="/static/drives-active.png" />上次行程</view><text class="quiet">{{ stamp(info.lastDrive.startTs) }}　›</text></view>
          <view class="figure">{{ num(info.lastDrive.distanceKm, ' km', 1) }} · {{ duration(minutes(info.lastDrive)) }}</view>
          <view v-if="!state.privacyMode && info.lastDrive.startAddress && info.lastDrive.endAddress" class="crop quiet">{{ info.lastDrive.startAddress }} → {{ info.lastDrive.endAddress }}</view>
        </view>
        <view v-if="info.lastCharge" class="entry sand" @click="lastCharge">
          <view class="pair"><view class="row"><image class="symbol" src="/static/bolt.png" />上次充电</view><text class="quiet">{{ stamp(info.lastCharge.startTs) }}　›</text></view>
          <view class="figure">{{ num(info.lastCharge.energyAddedKwh, ' kWh', 1) }} · {{ duration(minutes(info.lastCharge)) }}</view>
          <view class="quiet">{{ num(info.lastCharge.startBattery, '%') }} → {{ num(info.lastCharge.endBattery, '%') }}</view>
        </view>
      </template>
      <view v-if="dev && state.isMockMode" class="section">场景预览</view>
      <view v-if="dev && state.isMockMode" class="row wrap"
        ><view v-for="(label, k) in scenarios" :key="k" class="action" @click="scenario(k)">{{
          label
        }}</view
        ></view>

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
import { useAppearance } from '../../services/appearance'
import { statusIcon, type PreviewState } from '../../utils/vehicleAppearance'
import { chargeName, minutes, duration, num, pct, place, stamp } from '../../utils/format'
const store = useApptslStore(),
  { activeVehicle: car, state, vehicles } = store,
  day = useDay()
const snap = useResource(
  (api, v) => api.snapshot(v, state.scenario),
  () => state.scenario,
)
const preview = ref<PreviewState>('auto')
const previewing = computed(() => preview.value !== 'auto')
const s = computed(() => snap.r.data)
const stageState = computed(() => preview.value !== 'auto' ? preview.value
  : s.value && !s.value.stale ? s.value.state : null)
const badge = computed(() => statusIcon(s.value?.stale ? '' : s.value?.state))
const { paint } = useAppearance()
watch(() => car.value?.id, () => { preview.value = 'auto' })
function lastCharge() {
  if (!info.value?.lastCharge) return
  store.setSelectedCharge(info.value.lastCharge.id)
  uni.navigateTo({ url: '/subpackages/energy/charge-detail/index' })
}
const overview = useResource((api, v) => api.overview(v), () => day.value)
const info = computed(() => overview.r.data)
function lastTrip() {
  if (!info.value?.lastDrive) return
  store.setReplayDrives([info.value.lastDrive.id])
  uni.navigateTo({ url: '/subpackages/drives/replay/index' })
}
const daily = useResource(
  (api, v) => api.driveStats(v, 1),
  () => day.value,
)
const est = ref(false),
  visible = ref(true),
  dev = import.meta.env.DEV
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
function chooseVehicle() {
  if (vehicles.length < 2) return
  const options = vehicles.slice()
  const label = (v: typeof options[number]) => v.nickname || v.modelName || '未命名车辆'
  if (options.length > 6) {
    uni.navigateTo({url:'/pages/profile/index'})
    return
  }
  uni.showActionSheet({
    itemList: options.map(v => label(v) + (v.id === car.value?.id ? ' · 当前' : '')),
    success({ tapIndex }) {
      const v = options[tapIndex]
      if (!v || v.id === car.value?.id) return
      store.setVehicle(v.id)
      uni.showToast({title: '已切换至' + label(v), icon:'none'})
    },
  })
}
function indicator(name: string, on: boolean | null, yes = '开启', no = '关闭', warning = false) {
  return { name, on, label: on == null ? '—' : on ? yes : no, warn: warning && on != null && (name === '车锁' ? !on : on) }
}
const conditions = computed(() => {
  const x = s.value
  if (!x) return []
  const open = x.doorsOpen || x.windowsOpen ? true
    : x.doorsOpen === false && x.windowsOpen === false ? false : null
  return [
    indicator('空调', x.climateOn),
    indicator('电池加热', x.batteryHeaterOn),
    indicator('哨兵', x.sentryMode),
    indicator('车锁', x.locked, '已锁', '未锁', true),
    indicator('门窗', open, '未关', '已关', true),
    indicator('充电口', x.chargePortOpen, '已开', '已关'),
  ]
})
function revalidateHome() {
  return Promise.all([snap.revalidate(), daily.revalidate(), overview.revalidate()])
}
onPullDownRefresh(async () => {
  try {
    await revalidateHome()
  } finally {
    uni.stopPullDownRefresh()
  }
})
onHide(() => {
  visible.value = false
  preview.value = 'auto'
})
onShow(() => {
  if (!visible.value) void revalidateHome()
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
.rail { height: 8px; background: #e0e8e6; border-radius: 6px; }
.fill { height: 100%; background: linear-gradient(90deg,#219b70,#48c98c); border-radius: inherit; }
.park { color: #795927; margin-top: 12px; font-weight: 500; }
.temperatures { display: flex; justify-content: space-around; margin: 18px 0 12px; padding-top: 15px; border-top: 1px solid var(--line); }
.state { font-size: 17px; font-weight: 600; }
.gallery { position: relative; }
.preview-hit { position: absolute; left: 8px; top: 4px; z-index: 2; min-height: 46px; padding: 0 8px; display: flex; align-items: center; cursor: pointer; }
.preview { background: #fffaf0ed; color: #795828; font-size: 12px; padding: 4px 9px; border-radius: 12px; cursor: pointer; }
.product .entry.status { background: linear-gradient(165deg,#eef0f3,white 105px); }
.product .status.parked { background: linear-gradient(165deg,#f8eedb,white 110px); }
.product .status.driving { background: linear-gradient(165deg,#e2eefb,white 124px); }
.product .status.charging { background: linear-gradient(165deg,#fbefd9,white 128px); }
.driving .value { color: #305880; }
.charging .metric:first-child .value { color: #38765d; }
.badge { width: 25px; height: 25px; flex-shrink: 0; border-radius: 12px; background: #ffffffad; padding: 6px; }
.conditions { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 8px; margin-bottom: 18px; }
.condition { padding: 10px 12px; background: #f4f6f8; border-radius: 14px; font-size: 14px; }
.indicator { width: 9px; height: 9px; border-radius: 50%; background: #abb5c3; box-shadow: 0 0 0 4px #73889b10; }
.indicator.on { background: #27976e; }
.indicator.warn { background: #bd842c; }
.detail { margin-top: 12px; font-size: 14px; overflow-wrap: anywhere; }
.status .value { white-space: normal; }
.detail text:first-child { flex-shrink: 0; }
@media (max-width: 365px) {
  .condition { font-size: 13px; }
  .status .value { font-size: 17px; }
}
</style>
