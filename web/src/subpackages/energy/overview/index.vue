<template>
  <view class="product energy"
    ><view class="body">
      <view class="tabs"
        ><view
          class="choice"
          v-for="(t, i) in tabs"
          :key="t"
          :class="{ chosen: tab === i }"
          @click="tab = i"
          >{{ t }}</view
        ></view
      >
      <template v-if="tab === 0">
        <Feedback :status="stats.r" :empty="!current ? '暂无月度统计' : ''" @retry="stats.refresh" />
        <template v-if="current">
          <view class="summary">
          <view class="quiet">本月充入</view>
          <view class="pair">
            <view class="hero"
              >{{ num(current.energyAddedKwh, '', 1) }}<text v-if="current.energyAddedKwh != null" class="unit">kWh</text></view
            >
            <view class="right"
              ><view>{{ current.count }} 次</view
              ><view class="secondary">{{ duration(current.durationMin) }}</view></view
            >
          </view>
          </view>
          <view class="section">月度趋势</view>
          <TelemetryChart
            :labels="months"
            :series="bars"
            :height="196"
            left-unit="kWh"
            :show-legend="false"
          />
        </template>
        <view class="section">充电习惯<text class="unit">近 30 天</text></view>
        <Feedback v-if="analysis.r.error" :status="analysis.r" @retry="analysis.refresh" />
        <view v-else-if="habit?.count" class="entry habits">
          <view class="pair">
            <text>{{ habit.complete ? '充电频率' : '仅已记录' }}</text>
            <text class="blue">{{ habit.count }} 次{{ habit.complete ? ' · 每周约 ' + num(habit.count * 7 / 30, '', 1) + ' 次' : '' }}</text>
          </view>
          <view class="pair"><text>平均起止电量</text>{{ num(habit.averageStart, '%') }} → {{ num(habit.averageEnd, '%') }}</view>
          <view class="pair"><text>交流 / 直流</text>{{ habit.ac }} 次 / {{ habit.dc }} 次</view>
          <view v-if="habit.count > habit.ac + habit.dc" class="quiet">另有 {{ habit.count - habit.ac - habit.dc }} 次类型未知</view>
          <view class="pair"><text>夜间充电 · 22–06 时</text>{{ habit.night }} 次</view>
        </view>
        <view v-else class="quiet">{{ analysis.r.busy ? '加载中…' : habit?.complete ? '近 30 天未充电' : '暂无完整充电记录' }}</view>
        <view class="section">充电记录</view>
        <view v-for="s in rows" :key="s.id" class="entry session" @click="detail(s.id)">
          <ChargeTime :session="s" />
        </view>
        <Feedback v-if="car" :status="list" :empty="!rows.length ? '暂无充电记录' : ''" @retry="more" />
        <view class="action" v-if="list.data?.nextCursor && !list.busy" @click="more">加载更多</view>
      </template>
      <template v-else>
        <template v-if="tab === 2">
          <view class="tabs ranges">
            <view v-for="option in ranges" :key="option.days" class="choice"
              :class="{chosen: option.days === views.consumption.days}"
              @click="chooseRange(option.days)">{{ option.label }}</view>
          </view>
          <view v-if="!views.consumption.days" class="pair dates">
            <picker mode="date" :value="range.start" :end="today" @change="changeDate('start', $event)">
              <view class="date-input">{{ range.start }} ﹀</view>
            </picker>
            <text class="quiet">至</text>
            <picker mode="date" :value="lastDay" :end="today" @change="changeDate('end', $event)">
              <view class="date-input">{{ lastDay }} ﹀</view>
            </picker>
          </view>
          <view v-else class="secondary period">{{ range.start === lastDay ? lastDay : range.start + ' 至 ' + lastDay }}</view>
        </template>
        <Feedback :status="analysis.r" @retry="analysis.refresh" />
        <template v-if="a">
          <template v-if="tab === 1">
            <view class="pair section"
              ><text>容量与满充续航</text
              ><view class="row"
                ><view class="action" :class="{ quiet: odo }" @click="odo = false">日期</view
                ><view class="action" :class="{ quiet: !odo }" @click="odo = true">里程</view></view
              ></view
            >
            <view v-if="health.length">
              <view class="entry habits">
                <view class="quiet">{{ span }} · {{ health.length }} 次记录</view>
                <view v-for="item in changes" :key="item.name" class="pair">
                  <text>{{ item.name }}</text><text>{{ item.value }}</text>
                </view>
              </view>
              <TelemetryChart v-if="healthAxis.length > 1 && healthAxis[healthAxis.length - 1] > healthAxis[0]"
                :axis="healthAxis"
                :labels="healthLabels"
                :series="healthSeries"
                left-unit="kWh"
                right-unit="km"
              />
            </view>
            <view v-else class="notice">暂无电池记录</view>
            <view class="section">行驶电量分布</view>
            <TelemetryChart
              v-if="a.soc.length"
              :labels="socLabels"
              :series="socBars"
              left-unit="分钟"
              :show-legend="false"
            />
            <view v-else class="notice">暂无行驶记录</view>
          </template>
          <template v-else>
            <view v-if="a.count === 0" class="notice">{{ a.complete ? '这段时间没有行程' : '这段时间暂无采集记录' }}</view>
            <template v-else>
            <view v-if="a.complete === false" class="quiet period">仅含已采集时段</view>
            <view v-for="g in groups" :key="g.name">
              <view class="section">{{ g.name }}</view>
              <view class="pair quiet"
                ><text>{{ g.unit }}</text><text>里程 · 记录段数</text><text>平均电耗</text></view
              >
              <view v-if="!g.rows.length" class="notice">暂无记录</view>
              <view v-for="b in g.rows" :key="b.label" class="band">
                <view class="pair small"
                  ><text>{{ b.label }}</text
                  ><text class="quiet">{{ b.count ? num(b.distanceKm, ' km', 1) + ' · ' + b.count + ' 段' : '暂无记录' }}</text
                  ><text>{{ num(b.whKm, ' Wh/km') }}</text></view
                >
                <view class="track"
                  ><view class="bar" :style="{ width: ratio(b.whKm, g.max) }"
                /></view> </view
            ></view>
            </template>
          </template>
        </template>
      </template> </view
    ><GlassTabBar current="energy"
  /></view>
</template>
<script setup lang="ts">
import { toRef, computed } from 'vue'
import { onReachBottom, onPullDownRefresh } from '@dcloudio/uni-app'
import GlassTabBar from '../../../components/GlassTabBar.vue'
import Feedback from '../../../components/Feedback.vue'
import ChargeTime from '../components/ChargeTime.vue'
import { speedScale } from '../../../services/stats'
import TelemetryChart from '../../../components/TelemetryChart.vue'
import { views, useApptslStore, useDay, useList, useResource } from '../../../services/store'
import { consumptionWindow, editWindow, shiftDate } from '../../../services/insights'
import type { AnalysisQuery } from '../../../services/types'
import { num, duration, date } from '../../../utils/format'
const { activeVehicle: car, setSelectedCharge } = useApptslStore(),
  day = useDay()
const tabs = ['充电', '电池健康', '电耗分析'],
  tab = toRef(views, 'energyTab'),
  odo = toRef(views, 'odo')
const chargingTab = () => tab.value === 0
const stats = useResource(
  (api, v) => api.chargeStats(v),
  () => day.value,
  undefined, chargingTab,
)
const { rows, list, more, refreshList } = useList((api, v, c) => api.charges(v, c), chargingTab)
const ranges = [
  {days: 1, label: '今日'}, {days: 7, label: '近 7 日'},
  {days: 30, label: '近 30 日'}, {days: 0, label: '自定义'},
] as const
const today = computed(() => date(day.value))
const range = computed(() => consumptionWindow(today.value, views.consumption))
const lastDay = computed(() => shiftDate(range.value.endExclusive, -1))
function chooseRange(days: 0 | 1 | 7 | 30) {
  if (days === views.consumption.days) return
  views.consumption = days === 0
    ? {days: 0, start: range.value.start, end: lastDay.value}
    : {days}
}
function changeDate(side: 'start' | 'end', event: {detail: {value: string}}) {
  const next = editWindow(today.value, views.consumption, side, event.detail.value)
  if (!next) {
    uni.showToast({title:'请选择今天或之前的日期', icon:'none'})
    return
  }
  views.consumption = next
}
const query = computed<AnalysisQuery>(() => {
  if (tab.value === 2) return range.value
  return {section: tab.value === 0 ? 'habits' : 'health'}
})
const analysis = useResource(
  (api, v) => api.analysis(v, query.value),
  () => tab.value === 2 ? range.value.start + '/' + range.value.endExclusive + '/' + today.value : tab.value + '/' + today.value,
)
const a = computed(() => {
  const data = analysis.r.data
  if (!data) return null
  return { ...data,
    soc: Array.isArray(data.soc) ? data.soc : [],
    health: Array.isArray(data.health) ? data.health : [],
    temperature: Array.isArray(data.temperature) ? data.temperature : [],
    speed: Array.isArray(data.speed) ? data.speed : [],
  }
})
const habit = computed(() => a.value?.habits)
const health = computed(() => (a.value?.health || []).filter(x => Number.isFinite(x.ts) &&
  (!odo.value || Number.isFinite(x.odometerKm)) &&
  (Number.isFinite(x.rangeKm) || Number.isFinite(x.capacityKwh)))
  .sort((a,b) => odo.value ? a.odometerKm - b.odometerKm || a.ts - b.ts : a.ts - b.ts))
const healthAxis = computed(() => health.value.map(x => odo.value ? x.odometerKm : x.ts))
const span = computed(() => {
  const times = health.value.map(x => x.ts)
  const start = date(Math.min(...times)), end = date(Math.max(...times))
  return start === end ? start : start + ' 至 ' + end
})
const changes = computed(() => (['capacityKwh','rangeKm'] as const).map(key => {
  const data = health.value.map(x => x[key]).filter(Number.isFinite)
  const capacity = key === 'capacityKwh'
  const format = (n: number) => num(n, capacity ? ' kWh' : ' km', capacity ? 1 : 0)
  return { name: capacity ? '标称容量' : '满充额定续航',
    value: data.length > 1 ? format(data[0]) + ' → ' + format(data[data.length - 1]) : format(data[0]) }
}))
const current = computed(() => stats.r.data?.find((x) => x.month === date(day.value).slice(0, 7)))
const months = computed(() => (stats.r.data ?? []).map((x) => Number(x.month.slice(5)) + '月'))
function bar(name: string, data: number[], unit: string) {
  return [
    {
      name,
      type: 'bar' as const,
      color: '#316ab0',
      barColors: data.map((_, i) => (i === data.length - 1 ? '#ad813d' : '#b5cde7')),
      data,
      unit,
    },
  ]
}
const bars = computed(() =>
  bar(
    '充入',
    (stats.r.data ?? []).map((x) => (x.energyAddedKwh == null ? null : Number(x.energyAddedKwh.toFixed(1)))),
    ' kWh',
  ),
)
const socLabels = computed(() => (a.value?.soc ?? []).map((x) => x.label)),
  socBars = computed(() =>
    bar(
      '时长',
      (a.value?.soc ?? []).map((x) => x.minutes),
      ' 分钟',
    ),
  )
const healthLabels = computed(() =>
  health.value.map((x) => (odo.value ? num(x.odometerKm, ' km') : date(x.ts).slice(2,7))),
)
const healthSeries = computed(() => [
  {
    name: '标称容量',
    type: 'line' as const,
    data: health.value.map((x) => x.capacityKwh),
    color: '#316ab0',
    unit: ' kWh',
  },
  {
    name: '满充额定续航',
    type: 'line' as const,
    data: health.value.map((x) => x.rangeKm),
    color: '#97703a',
    unit: ' km',
    dashed: true,
    yAxisIndex: 1 as const,
  },
])
const groups = computed(() =>
  [a.value?.temperature ?? [], a.value?.speed?.length ? speedScale(a.value.speed) : []].map((rows, i) => ({
    unit: i ? '均速 km/h' : '温度',
    name: i ? '行程均速与电耗' : '车外温度与电耗',
    rows,
    max: Math.max(1, ...rows.map((x) => x.whKm || 0)),
  })),
)
function ratio(n: number, max: number) {
  return (Number.isFinite(n) ? Math.max(0, (n / max) * 100) : 0) + '%'
}
function detail(id: string) {
  setSelectedCharge(id)
  uni.navigateTo({ url: '/subpackages/energy/charge-detail/index' })
}
onPullDownRefresh(async () => {
  try {
    if (tab.value === 0) await Promise.all([stats.revalidate(), analysis.revalidate(), refreshList()])
    else await analysis.revalidate()
  } finally { uni.stopPullDownRefresh() }
})
onReachBottom(() => {
  if (!tab.value && list.data?.nextCursor) more()
})
</script>
<style scoped>
.habits .pair { min-height: 40px; flex-wrap: wrap; gap: 4px; }
.energy { --blue: #89652f; }
.energy .tabs { background: #eeeae3; }
.energy .chosen { color: #825e29; font-weight: 600; }
.product .ranges { margin-top: 16px; background: #e9edf2; }
.ranges .choice { font-size: 14px; padding: 0 2px; }
.ranges .choice.chosen { color: #214e80; }
.period { text-align: center; margin-top: 12px; }
.dates { margin-top: 10px; }
.dates picker { flex: 1; }
.date-input { background: white; border-radius: 12px; color: #214e80; text-align: center; font-size: 14px; line-height: 44px; }
@media (max-width: 355px) { .date-input { font-size: 13px; } }
.band { padding: 12px 0; }
.band text:first-child { width: 25%; }
.band text:last-child { width: 30%; text-align: right; }
.track {
  height: 4px;
  background: #e7edf4;
  margin-top: 10px;
}
.bar {
  height: 100%;
  background: linear-gradient(90deg,#dcc7a1,#ac8244);
  border-radius: 5px;
}
</style>
