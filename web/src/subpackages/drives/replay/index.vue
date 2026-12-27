<template>
  <view class="product"
    ><view class="body">
      <view class="pair">
        <!-- #ifdef H5 -->
        <view class="action" @click="back">返回</view>
        <!-- #endif -->
        <view class="spacer" />
        <text class="quiet">{{
          state.privacyMode ? '隐私模式' : segments.length > 1 ? '临时合并回放' : '行程回放'
        }}</text>
      </view>
      <Feedback :status="r" @retry="refresh" />
      <template v-if="segments.length">
        <view class="pair recap">
          <text>{{ segments.length }} 段 · {{ duration(totalMin) }}</text>
          <text>{{ num(stats.distanceKm, ' km', 1) }}</text>
          <text>{{ num(stats.whKm, ' Wh/km') }}</text>
        </view>
        <template v-if="point">
          <view class="metrics four summary compact"
            ><view v-for="m in readings" :key="m[0]" class="metric"
              ><view class="value">{{ m[1] }}</view
              ><view class="quiet">{{ m[0] }}</view></view
            ></view
          >
          <RouteMap
            v-if="!state.privacyMode && trip.mapPoints.length"
            :points="preview.track"
            :segment-breaks="trip.mapBreaks"
            :waypoints="trip.waypoints"
            :current-index="mapIndex"
            :marker="marker"
            :follow-car="follow"
            :playing="playing"
            :color-mode="mode"
            @waypoint-click="jump"
          />
          <view v-else class="notice">{{ state.privacyMode ? '已隐藏地图和位置' : '暂无定位数据' }}</view>
          <view class="pair" v-if="!state.privacyMode && trip.mapPoints.length">
            <view
              v-for="m in modes"
              :key="m.id"
              class="action"
              :class="{ quiet: mode !== m.id }"
              @click="selectMode(m.id)"
              >{{ m.label }}</view
            >
            <view class="action" :class="{ quiet: !follow }" @click="follow = !follow">{{
              follow ? '跟随中' : '跟随'
            }}</view>
          </view>
          <view class="pair timeline"
            ><text>{{ clock(marker?.ts ?? point.ts, true) }}</text
            ><text class="quiet">第 {{ point.segment + 1 }} 段</text
            ><text>{{ num(point.batteryLevel, '%') }}</text></view
          >
          <slider
            v-if="preview.km > 0"
            :value="progress"
            :max="10000"
            :block-size="16"
            activeColor="#2563b3"
            backgroundColor="#dce4ee"
            @changing="slide"
            @change="slide"
          />
          <view class="pair speeds" v-if="preview.km > 0"
            ><view class="primary" @click="play">{{ playing ? '暂停' : '播放' }}</view
            >
            <view v-if="menu" class="dismiss" @click.stop="menu = false" />
            <view class="rate" @click.stop="menu = !menu">倍速　{{ rate }}×</view>
            <view v-if="menu" class="rates">
              <view v-for="n in speeds" :key="n" class="speed" :class="{ gold: n === rate }"
                @click="speed(n)">{{ n }}×</view>
            </view>
          </view>
          <TelemetryChart
            :series="series"
            :labels="labels"
            :axis="axis"
            :breaks="trip.breaks"
            :active-index="index"
            :height="166"
            :replay-cursor="true"
            left-unit="km/h · kW"
            right-unit="%"
            @select-index="seek"
          />
        </template>
        <view v-else class="notice">暂无轨迹采样</view>
        <view class="pair entry quiet" v-if="segments.length > 1">
          <text>总跨度 {{ duration(span) }}</text
          ><text>累计耗电 {{ num(energy, ' kWh', 2) }}</text>
        </view>
        <view class="section">行程明细</view>
        <view v-for="d in trip.segments" :key="d.id" class="entry">
          <view @click="seek(d.first)">
            <view
              >{{ place(d.startAddress, state.privacyMode, '起点') }} 至
              {{ place(d.endAddress, state.privacyMode, '终点') }}</view
            >
            <view class="secondary"
              >{{ date(d.startTs) }}　{{ timeSpan(d) }} · {{ duration(minutes(d)) }}</view
            >
            <view class="secondary"
              >{{ num(d.distanceKm, ' km', 1) }}　{{ num(d.energyUsedKwh, ' kWh', 2) }}　最高
              {{ num(d.maxSpeedKmh, ' km/h') }}</view
            >
            <view class="secondary"
              >电量 {{ num(d.startBattery, '%') }} 至 {{ num(d.endBattery, '%') }}
              <text v-if="d.first < 0">　暂无轨迹</text></view
            >
          </view>
          <view v-if="d.charge" class="action" @click="charge(d.charge)">查看关联充电</view>
        </view>
      </template></view
    ></view
  >
</template>
<script setup lang="ts">
import { ref, computed, onBeforeUnmount, watch } from 'vue'
import { onHide } from '@dcloudio/uni-app'
import { useReplay, useApptslStore } from '../../../services/store'
import { totals } from '../../../services/stats'
import { clock, num, minutes, duration, date, timeSpan, place } from '../../../utils/format'
import {
  replayDuration,
  mergeDrivesVirtually,
  distancePreview,
  advance,
  type MergedTrackPoint,
  type TrackColorMode,
  type MergedWaypoint,
} from '../utils/routeMerge'
import RouteMap from '../components/RouteMap.vue'
import TelemetryChart from '../../../components/TelemetryChart.vue'
import Feedback from '../../../components/Feedback.vue'
const { state, setSelectedCharge } = useApptslStore(),
  { r, refresh } = useReplay()
const segments = computed(() => r.data || []),
  trip = computed(() => mergeDrivesVirtually(segments.value))
const preview = computed(() => distancePreview(trip.value))
const stats = computed(() => totals(segments.value)),
  totalMin = computed(() => segments.value.reduce((n, s) => n + minutes(s), 0))
const span = computed(
  () => (segments.value[segments.value.length - 1].endTs - segments.value[0].startTs) / 60000,
)
const energy = computed(() =>
  segments.value.every((s) => Number.isFinite(s.energyUsedKwh))
    ? segments.value.reduce((n, s) => n + s.energyUsedKwh, 0)
    : null,
)
const index = ref(0),
  cursor = ref(0),
  rate = ref(1),
  menu = ref(false),
  marker = ref<MergedTrackPoint>(),
  playing = ref(false),
  follow = ref(false),
  mode = ref<TrackColorMode>('speed')
const baseDuration = computed(() => replayDuration(stats.value.distanceKm ?? preview.value.km))
function selectMode(next: TrackColorMode) {
  if (next === 'elevation' && !trip.value.mapPoints.some(p => Number.isFinite(p.elevationM))) {
    uni.showToast({title:'当前行程暂无海拔数据', icon:'none'})
    return
  }
  mode.value = next
}
const speeds = [0.5, 0.75, 1, 1.25, 1.5, 2],
  modes = [
    { id: 'speed', label: '速度' },
    { id: 'power', label: '功率' },
    { id: 'elevation', label: '海拔' },
  ] as const
const point = computed(() => trip.value.points[index.value]),
  mapIndex = computed(() => preview.value.byIndex.get(index.value) ?? -1)
const progress = computed(() => Math.round(cursor.value * 10000))
const readings = computed(() => {
  const p = point.value
  return [
    ['车速 km/h', num(p.speedKmh)],
    [p.powerKw < 0 ? '回收 kW' : '功率 kW', num(p.powerKw < 0 ? -p.powerKw : p.powerKw, '', 1)],
    ['海拔 m', num(p.elevationM)],
    ['该段 km', num(segments.value[p.segment].distanceKm, '', 1)],
  ]
})
const axis = computed(() => trip.value.points.map((p) => p.elapsed)),
  labels = computed(() => trip.value.points.map((p) => clock(p.ts)))
const series = computed(() => [
  {
    name: '速度',
    data: trip.value.points.map((p) => p.speedKmh),
    type: 'line' as const,
    color: '#2563b3',
    unit: ' km/h',
  },
  {
    name: '功率',
    type: 'line' as const,
    data: trip.value.points.map((p) => p.powerKw),
    color: '#425263',
    unit: ' kW',
    dashed: true,
  },
  {
    name: '电量',
    type: 'line' as const,
    data: trip.value.points.map((p) => p.batteryLevel),
    color: '#986e30',
    unit: '%',
    yAxisIndex: 1 as const,
    dashed: true,
  },
])
let timer: ReturnType<typeof setInterval>,
  last = 0
function stop() {
  clearInterval(timer)
  playing.value = false
}
function set(fraction: number) {
  cursor.value = Math.min(1, Math.max(0, fraction))
  const pos = preview.value.locate(cursor.value)
  index.value = pos.index
  marker.value = pos.marker
}
function tick() {
  const now = Date.now()
  const delta = Math.max(0, now - last)
  last = now
  set(advance(cursor.value, delta / baseDuration.value, rate.value, 1))
  if (cursor.value >= 1 - 1e-10) {
    if (cursor.value < 1) set(1)
    stop()
  }
}
function play() {
  menu.value = false
  if (playing.value) {
    tick()
    return stop()
  }
  if (!preview.value.km) return
  if (cursor.value >= 1) set(0)
  playing.value = true
  last = Date.now()
  let interval = 33
  // #ifdef MP-WEIXIN
  interval = 80
  // #endif
  timer = setInterval(tick, interval)
}
function speed(n: number) {
  if (playing.value) tick()
  menu.value = false
  rate.value = n
}
function slide(e: any) {
  stop()
  set(e.detail.value / 10000)
}
function seek(i: number) {
  if (!trip.value.points[i]) return
  stop()
  index.value = i
  marker.value = undefined
  cursor.value = preview.value.distances[i] / (preview.value.km || 1)
}
function jump(w: MergedWaypoint) {
  seek(w.index)
}
function charge(id: string) {
  stop()
  setSelectedCharge(id)
  uni.navigateTo({ url: '/subpackages/energy/charge-detail/index' })
}
function back() {
  uni.navigateBack({ fail: () => uni.redirectTo({ url: '/subpackages/drives/list/index' }) })
}
watch(segments, () => {
  stop()
  menu.value = false
  marker.value = undefined
  mode.value = 'speed'
  if (preview.value.km) set(0)
  else {
    cursor.value = 0
    index.value = trip.value.mapPoints[0]?.index ?? 0
  }
}, { immediate: true })
// #ifdef H5
function visibility() {
  if (document.hidden) stop()
}
document.addEventListener('visibilitychange', visibility)
onBeforeUnmount(() => document.removeEventListener('visibilitychange', visibility))
// #endif
onHide(() => { stop(); menu.value = false })
onBeforeUnmount(stop)
</script>
<style scoped>
.product .recap { font-size: 13px; gap: 4px 8px; flex-wrap: wrap; }
.recap text { white-space: nowrap; }

.product .metrics.compact { grid-template-columns: repeat(4,minmax(0,1fr)); gap: 4px; padding: 10px 6px; text-align: center; margin: 10px 0; }
.compact .value { font-size: clamp(15px,4.3vw,20px); letter-spacing: -.4px; }
.compact .quiet { font-size: 11px; }
.timeline { padding: 5px 10px; background: var(--sun); border-radius: 12px; font-size: 14px; }
.dismiss { position: fixed; z-index: 2; inset: 0; background: #1721300a; }

.product .summary .quiet { color: #526984; }
.product .pair.speeds { position: relative; margin-bottom: 8px; padding: 4px; background: #e7edf4; border-radius: 17px; }
.rate, .speed { text-align: center; font-size: 14px; line-height: 44px; cursor: pointer; }
.rate { padding: 0 18px; color: #36587c; }
.rates { position: absolute; z-index: 3; right: 0; bottom: 52px; display: grid; grid-template-columns: repeat(2,76px); border-radius: 14px; box-shadow: var(--lift); background: white; }
.speed.gold { border-radius: 12px; background: var(--sun); font-weight: 600; }
</style>
