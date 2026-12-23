<template>
  <view class="apple-page">
    <view class="apple-shell-wide">
      <!-- Header -->
      <view class="replay-head">
        <view class="back-btn glass-pill" @click="goBack"><text>← 返回</text></view>
        <view class="head-meta">
          <view class="head-badges">
            <text v-if="trip.isMerged" class="merged-pill">虚拟合并 · {{ trip.driveCount }} 段 · 不改库</text>
            <text class="date-pill tabular-num">{{ trip.dateRangeLabel }}</text>
          </view>
          <text class="trip-title">{{ trip.title }}</text>
        </view>
      </view>

      <!-- Live Glass Telemetry HUD -->
      <view v-if="currentPoint" class="hud-card glass-card glass-card-gold">
        <view class="hud-cell">
          <text class="hud-val tabular-num" :style="{ color: currentSpeedColor }">
            {{ currentPoint.speedKmh }}
          </text>
          <text class="hud-lbl">车速 km/h</text>
        </view>
        <view class="hud-cell">
          <text
            class="hud-val tabular-num"
            :class="currentPoint.powerKw < 0 ? 'regen-text' : 'blue-text'"
          >
            {{ currentPoint.powerKw > 0 ? '+' : '' }}{{ currentPoint.powerKw }}
          </text>
          <text class="hud-lbl">{{ currentPoint.powerKw < 0 ? '动能回收 kW' : '输出功率 kW' }}</text>
        </view>
        <view class="hud-cell">
          <text class="hud-val gold-text tabular-num">{{ Math.round(currentPoint.batteryLevel) }}%</text>
          <text class="hud-lbl">实时电量</text>
        </view>
        <view class="hud-cell">
          <text class="hud-val tabular-num">{{ currentPoint.elevationM }}m</text>
          <text class="hud-lbl">海拔 · 第 {{ currentPoint.segmentIndex + 1 }}/{{ trip.driveCount }} 段</text>
        </view>
      </view>

      <!-- Interactive Map Stage -->
      <RouteMap
        :points="trip.points"
        :waypoints="trip.waypoints"
        :current-index="playIdx"
        :color-mode="colorMode"
        :follow-car="followCar"
        :segment-breaks="trip.segmentBreaks"
        @waypoint-click="onWaypointClick"
      />

      <!-- Active Charge Stop Toast Overlay -->
      <view v-if="activeWaypoint" class="wp-banner glass-card glass-card-gold">
        <view class="wp-body">
          <text class="wp-title">
            {{ activeWaypoint.kind === 'charge_stop' ? '⚡ 中途充电驿站 · ' : '● 节点 · ' }}{{ activeWaypoint.title }}
          </text>
          <text class="wp-sub">{{ activeWaypoint.subtitle }}</text>
        </view>
        <view class="wp-actions">
          <view
            v-if="activeWaypoint.chargeSessionId"
            class="glass-pill glass-pill-blue"
            @click="openChargeDetail(activeWaypoint.chargeSessionId)"
          >
            <text>看充电曲线 →</text>
          </view>
          <view class="glass-pill" @click="activeWaypoint = null"><text>关闭</text></view>
        </view>
      </view>

      <!-- Color Mode & Legend -->
      <view class="mode-bar glass-card">
        <view class="glass-segment">
          <view
            v-for="m in colorModes"
            :key="m.id"
            class="glass-segment-item"
            :class="{ active: colorMode === m.id }"
            @click="colorMode = m.id"
          >
            <text>{{ m.label }}</text>
          </view>
        </view>
        <view class="legend-strip">
          <view v-for="l in activeLegend" :key="l.label" class="lg-item">
            <view class="lg-swatch" :style="{ background: l.color }" />
            <text class="lg-txt">{{ l.label }}</text>
          </view>
        </view>
      </view>

      <!-- Dynamic Playback Console -->
      <view class="player-card glass-card glass-card-blue">
        <view class="player-top">
          <text class="player-time tabular-num">
            {{ currentPoint ? formatClock(currentPoint.ts) : '—' }} · 已行 {{ currentPoint?.cumulativeDistKm ?? 0 }} km
          </text>
          <text class="player-progress tabular-num">{{ playIdx + 1 }} / {{ trip.points.length }}</text>
        </view>

        <slider
          class="player-slider"
          :min="0"
          :max="Math.max(0, trip.points.length - 1)"
          :value="playIdx"
          activeColor="#d9b87c"
          backgroundColor="rgba(255,255,255,0.14)"
          block-size="18"
          block-color="#63b3ff"
          @changing="onScrub"
          @change="onScrub"
        />

        <view class="controls-row">
          <view class="play-btn" @click="togglePlay">
            <text class="play-glyph">{{ isPlaying ? '❚❚ 暂停' : '▶ 动态回放' }}</text>
          </view>
          <view class="speed-pills">
            <view
              v-for="sp in playbackSpeeds"
              :key="sp"
              class="sp-btn"
              :class="{ active: playbackSpeed === sp }"
              @click="playbackSpeed = sp"
            >
              <text class="tabular-num">{{ sp }}x</text>
            </view>
          </view>
          <view class="follow-btn" :class="{ active: followCar }" @click="followCar = !followCar">
            <text>{{ followCar ? '跟随中' : '全局' }}</text>
          </view>
        </view>
      </view>

      <!-- Synchronized Telemetry Curve (Tap/Drag jumps car on map!) -->
      <view class="section-heading">
        <text class="section-title">速度 / 功率 / 电量同步遥测曲线</text>
        <text class="section-sub">滑动曲线实时定位地图车辆</text>
      </view>
      <view class="chart-card glass-card">
        <TelemetryChart
          :labels="chartLabels"
          :series="chartSeries"
          :height="196"
          left-unit="km/h · kW"
          right-unit="SOC %"
          :active-index="playIdx"
          @select-index="onChartSelect"
        />
      </view>

      <!-- Merged Trip KPI Summary -->
      <view class="section-heading">
        <text class="section-title">{{ trip.isMerged ? '虚拟合并行程总览' : '单段行程汇总' }}</text>
        <text class="section-sub">纯驾驶 vs 含充电总耗时</text>
      </view>
      <view class="summary-grid glass-card">
        <view class="sum-cell">
          <text class="sum-lbl">总行驶里程</text>
          <text class="sum-val gold-text tabular-num">{{ trip.totalDistanceKm }} km</text>
        </view>
        <view class="sum-cell">
          <text class="sum-lbl">纯驾驶 / 总跨度</text>
          <text class="sum-val tabular-num">
            {{ formatDurationMin(trip.drivingDurationMin) }} / {{ formatDurationMin(trip.totalElapsedMin) }}
          </text>
        </view>
        <view class="sum-cell">
          <text class="sum-lbl">综合电耗</text>
          <text class="sum-val blue-text tabular-num">{{ trip.avgEfficiencyWhKm }} Wh/km</text>
        </view>
        <view class="sum-cell">
          <text class="sum-lbl">累计耗电 / 中途补能</text>
          <text class="sum-val tabular-num">
            -{{ trip.totalEnergyUsedKwh }} / +{{ trip.totalEnergyAddedKwh }} kWh
          </text>
        </view>
        <view class="sum-cell">
          <text class="sum-lbl">均速 / 极速</text>
          <text class="sum-val tabular-num">{{ trip.avgMovingSpeedKmh }} / {{ trip.maxSpeedKmh }} km/h</text>
        </view>
        <view class="sum-cell">
          <text class="sum-lbl">累计爬升 / 下降</text>
          <text class="sum-val tabular-num">+{{ trip.ascentM }}m / -{{ trip.descentM }}m</text>
        </view>
      </view>

      <!-- Waypoints & Mid-Trip Charging Stops Timeline -->
      <view class="section-heading">
        <text class="section-title">行程节点与中途充电驿站</text>
        <text class="section-sub">点击节点快速定位</text>
      </view>
      <view class="wp-list glass-card">
        <view
          v-for="wp in trip.waypoints"
          :key="wp.id"
          class="wp-row"
          @click="jumpToWaypoint(wp)"
        >
          <view class="wp-badge" :class="'wp-' + wp.kind">
            <text>{{ wp.kind === 'charge_stop' ? '⚡' : wp.kind === 'start' ? '起' : wp.kind === 'end' ? '终' : '停' }}</text>
          </view>
          <view class="wp-text">
            <text class="wp-name">{{ wp.title }}</text>
            <text class="wp-desc">{{ wp.subtitle }}</text>
          </view>
          <text
            v-if="wp.chargeSessionId"
            class="wp-link"
            @click.stop="openChargeDetail(wp.chargeSessionId)"
          >
            充电详情 →
          </text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import RouteMap from '../../components/RouteMap.vue'
import TelemetryChart, { type ChartSeries } from '../../components/TelemetryChart.vue'
import { useApptslStore } from '../../services/store'
import { formatClock, formatDurationMin } from '../../utils/format'
import {
  getTrackColor,
  mergeDrivesVirtually,
  type MergedWaypoint,
  type TrackColorMode,
} from '../../utils/routeMerge'

const store = useApptslStore()

const selectedDrives = computed(() => {
  const ids = new Set(store.state.selectedDriveIds)
  const matched = store.drives.filter((d) => ids.has(d.id))
  return matched.length ? matched : [store.drives[0]]
})

const trip = computed(() =>
  mergeDrivesVirtually(selectedDrives.value, store.chargingSessions),
)

const playIdx = ref(0)
const isPlaying = ref(false)
const playbackSpeed = ref(5)
const followCar = ref(false)
const colorMode = ref<TrackColorMode>('speed')
const activeWaypoint = ref<MergedWaypoint | null>(null)

const playbackSpeeds = [1, 2, 5, 10, 30]
const colorModes: Array<{ id: TrackColorMode; label: string }> = [
  { id: 'speed', label: '速度热力' },
  { id: 'power', label: '功率/回收' },
  { id: 'elevation', label: '海拔起伏' },
]

const activeLegend = computed(() => {
  if (colorMode.value === 'speed') {
    return [
      { color: '#f25f5c', label: '<30 拥堵' },
      { color: '#e5a94c', label: '30-60 城市' },
      { color: '#dfc08b', label: '60-90 快速' },
      { color: '#38bdf8', label: '90-115 高速' },
      { color: '#8b7cf6', label: '115+ 极速' },
    ]
  }
  if (colorMode.value === 'power') {
    return [
      { color: '#34d399', label: '动能回收' },
      { color: '#63b3ff', label: '滑行低耗' },
      { color: '#dfc08b', label: '巡航输出' },
      { color: '#f25f5c', label: '大功率加速' },
    ]
  }
  return [
    { color: '#38bdf8', label: '<20m' },
    { color: '#34d399', label: '20-80m' },
    { color: '#dfc08b', label: '80-180m' },
    { color: '#c084fc', label: '180m+' },
  ]
})

const currentPoint = computed(() => trip.value.points[playIdx.value] || null)
const currentSpeedColor = computed(() =>
  currentPoint.value ? getTrackColor(currentPoint.value, 'speed') : '#e4c68e',
)

const chartLabels = computed(() => trip.value.points.map((p) => formatClock(p.ts).slice(0, 5)))
const chartSeries = computed<ChartSeries[]>(() => [
  {
    name: '车速',
    type: 'line',
    color: '#38bdf8',
    unit: ' km/h',
    yAxisIndex: 0,
    area: true,
    data: trip.value.points.map((p) => p.speedKmh),
  },
  {
    name: '功率',
    type: 'line',
    color: '#34d399',
    unit: ' kW',
    yAxisIndex: 0,
    data: trip.value.points.map((p) => p.powerKw),
  },
  {
    name: '电量',
    type: 'line',
    color: '#e4c68e',
    unit: '%',
    yAxisIndex: 1,
    dashed: true,
    data: trip.value.points.map((p) => p.batteryLevel),
  },
])

let timer: any = null

function stopPlayback() {
  isPlaying.value = false
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

function togglePlay() {
  if (isPlaying.value) {
    stopPlayback()
    return
  }
  if (playIdx.value >= trip.value.points.length - 1) {
    playIdx.value = 0
  }
  isPlaying.value = true
  timer = setInterval(() => {
    const step = playbackSpeed.value >= 10 ? 2 : 1
    const next = Math.min(trip.value.points.length - 1, playIdx.value + step)
    // Check if we crossed a charge waypoint
    const hitWp = trip.value.waypoints.find(
      (w) => w.kind === 'charge_stop' && w.afterPointIndex > playIdx.value && w.afterPointIndex <= next,
    )
    if (hitWp) {
      activeWaypoint.value = hitWp
    }
    playIdx.value = next
    if (next >= trip.value.points.length - 1) {
      stopPlayback()
    }
  }, Math.max(30, Math.round(240 / Math.min(10, playbackSpeed.value))))
}

function onScrub(e: any) {
  stopPlayback()
  playIdx.value = Number(e?.detail?.value || 0)
}

function onChartSelect(idx: number) {
  stopPlayback()
  playIdx.value = Math.max(0, Math.min(trip.value.points.length - 1, idx))
}

function onWaypointClick(wp: MergedWaypoint) {
  activeWaypoint.value = wp
  playIdx.value = wp.afterPointIndex
}

function jumpToWaypoint(wp: MergedWaypoint) {
  stopPlayback()
  playIdx.value = wp.afterPointIndex
  activeWaypoint.value = wp
}

function openChargeDetail(chargeId: string) {
  store.setSelectedCharge(chargeId)
  uni.navigateTo({ url: '/subpackages/energy/charge-detail' })
}

function goBack() {
  stopPlayback()
  uni.navigateBack({
    fail() {
      uni.redirectTo({ url: '/subpackages/drives/list' })
    },
  })
}

onBeforeUnmount(stopPlayback)
</script>

<style scoped>
.replay-head {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 12px;
}

.back-btn {
  flex-shrink: 0;
  margin-top: 2px;
}

.head-meta {
  flex: 1;
}

.head-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 4px;
}

.merged-pill {
  font-size: 10px;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(201, 164, 106, 0.24);
  border: 1px solid rgba(201, 164, 106, 0.42);
  color: #edd29e;
  font-weight: 600;
}

.date-pill {
  font-size: 11px;
  color: #8b99b0;
}

.trip-title {
  display: block;
  font-size: 17px;
  font-weight: 700;
  color: #f6f2e8;
}

.hud-card {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  padding: 12px 10px;
  margin-bottom: 12px;
}

.hud-cell {
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.hud-val {
  font-size: 20px;
  font-weight: 700;
  color: #f4f6fa;
}

.hud-lbl {
  font-size: 10px;
  color: #8c99af;
}

.regen-text {
  color: #34d399;
}

.wp-banner {
  margin-top: 10px;
  padding: 12px 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.wp-body {
  flex: 1;
  min-width: 180px;
}

.wp-title {
  display: block;
  font-size: 13px;
  font-weight: 700;
  color: #f6e7c8;
}

.wp-sub {
  display: block;
  margin-top: 3px;
  font-size: 11px;
  color: #b4c2d8;
}

.wp-actions {
  display: flex;
  gap: 6px;
}

.mode-bar {
  margin-top: 12px;
  padding: 10px 12px;
}

.legend-strip {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin-top: 10px;
}

.lg-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.lg-swatch {
  width: 10px;
  height: 4px;
  border-radius: 2px;
}

.lg-txt {
  font-size: 10px;
  color: #9ba8bd;
}

.player-card {
  margin-top: 12px;
  padding: 14px 16px;
}

.player-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
}

.player-time {
  color: #e6d1a4;
  font-weight: 600;
}

.player-progress {
  color: #8ea3c4;
}

.player-slider {
  margin: 8px 0 10px;
}

.controls-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.play-btn {
  padding: 8px 16px;
  border-radius: 14px;
  background: linear-gradient(135deg, #d9b87c 0%, #b58d50 100%);
  color: #090b10;
  font-size: 13px;
  font-weight: 700;
}

.speed-pills {
  display: flex;
  gap: 4px;
}

.sp-btn {
  padding: 5px 8px;
  border-radius: 10px;
  font-size: 11px;
  background: rgba(255, 255, 255, 0.07);
  color: #9ba8bd;
}

.sp-btn.active {
  background: rgba(47, 124, 246, 0.34);
  border: 1px solid rgba(99, 179, 255, 0.45);
  color: #eaf3ff;
  font-weight: 600;
}

.follow-btn {
  padding: 6px 12px;
  border-radius: 12px;
  font-size: 11px;
  background: rgba(255, 255, 255, 0.08);
  color: #a6b4ca;
}

.follow-btn.active {
  background: rgba(201, 164, 106, 0.25);
  border: 1px solid rgba(201, 164, 106, 0.45);
  color: #f3dfb8;
}

.chart-card {
  padding: 14px 12px;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  padding: 16px;
}

.sum-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.sum-lbl {
  font-size: 11px;
  color: #8896ac;
}

.sum-val {
  font-size: 14px;
  font-weight: 700;
  color: #f3f6fb;
}

.wp-list {
  padding: 6px 14px;
}

.wp-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
}

.wp-row:last-child {
  border-bottom: none;
}

.wp-badge {
  width: 28px;
  height: 28px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
  flex-shrink: 0;
}

.wp-start {
  background: rgba(52, 211, 153, 0.2);
  color: #6ee7b7;
}

.wp-end {
  background: rgba(47, 124, 246, 0.24);
  color: #8cc5ff;
}

.wp-charge_stop {
  background: rgba(201, 164, 106, 0.26);
  color: #efd49d;
}

.wp-rest_stop {
  background: rgba(255, 255, 255, 0.08);
  color: #aeb9cc;
}

.wp-text {
  flex: 1;
}

.wp-name {
  display: block;
  font-size: 13px;
  font-weight: 600;
  color: #f0f4fa;
}

.wp-desc {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  color: #8c99af;
}

.wp-link {
  font-size: 11px;
  color: #7cc0ff;
  flex-shrink: 0;
}
</style>
