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
              >{{ num(current.energyAddedKwh, '', 1) }}<text class="unit">kWh</text></view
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
        <view class="section">充电记录</view>
        <view v-for="s in rows" :key="s.id" class="entry pair session" @click="detail(s.id)">
          <view class="grow"
            ><view>{{ date(s.startTs).slice(5) }}　{{ timeSpan(s) }}</view
            ><view class="change"
              >{{ num(s.startBattery, '%') }} → {{ num(s.endBattery, '%') }} <text class="quiet">·
              {{ duration(minutes(s)) }}</text></view
            ></view
          >
          <view class="right"
            > <view class="amount">{{ num(s.energyAddedKwh, '', 1) }}<text class="unit">kWh</text></view><view class="secondary">{{ s.chargeType || '' }}</view></view
          >
        </view>
        <Feedback v-if="car" :status="list" :empty="!rows.length ? '暂无充电记录' : ''" @retry="more" />
        <view class="action" v-if="list.data?.nextCursor && !list.busy" @click="more">加载更多</view>
      </template>
      <template v-else>
        <Feedback :status="analysis.r" @retry="analysis.refresh" />
        <template v-if="a">
          <template v-if="tab === 1">
            <view class="pair section"
              ><text>满充容量趋势</text
              ><view class="row"
                ><view class="action" :class="{ quiet: odo }" @click="odo = false">日期</view
                ><view class="action" :class="{ quiet: !odo }" @click="odo = true">里程</view></view
              ></view
            >
            <view v-if="a.health.length">
              <TelemetryChart
                :labels="healthLabels"
                :series="healthSeries"
                left-unit="kWh"
                right-unit="km"
              />
              <view class="secondary">容量为车辆报告的标称满充能量。样本不足时不估算衰减率。</view>
            </view>
            <view v-else class="notice">暂无可信容量样本</view>
            <view class="section">行驶电量分布</view>
            <TelemetryChart
              v-if="a.soc.length"
              :labels="socLabels"
              :series="socBars"
              left-unit="分钟"
              :show-legend="false"
            />
            <view v-else class="notice">暂无行驶电量样本</view>
          </template>
          <template v-else>
            <view v-for="g in groups" :key="g.name">
              <view class="section">{{ g.name }}</view>
              <view class="pair quiet"
                ><text>区间</text><text>里程 · 记录段数</text><text>平均电耗</text></view
              >
              <view v-if="!g.rows.length" class="notice">暂无有效样本</view>
              <view v-for="b in g.rows" :key="b.label" class="entry">
                <view class="pair small"
                  ><text>{{ b.label }}</text
                  ><text class="quiet">{{ num(b.distanceKm, ' km', 1) }} · {{ b.count }} 段</text
                  ><text>{{ num(b.whKm, ' Wh/km') }}</text></view
                >
                <view class="track"
                  ><view class="bar" :style="{ width: ratio(b.whKm, g.max) }"
                /></view> </view
            ></view>
          </template>
        </template>
      </template> </view
    ><GlassTabBar current="energy"
  /></view>
</template>
<script setup lang="ts">
import { ref, computed } from 'vue'
import { onReachBottom } from '@dcloudio/uni-app'
import GlassTabBar from '../../components/GlassTabBar.vue'
import Feedback from '../../components/Feedback.vue'
import TelemetryChart from '../../components/TelemetryChart.vue'
import { useApptslStore, useDay, useList, useResource } from '../../services/store'
import { num, minutes, duration, date, timeSpan } from '../../utils/format'
const { activeVehicle: car, setSelectedCharge } = useApptslStore(),
  day = useDay()
const tabs = ['充电', '电池健康', '电耗分析'],
  tab = ref(0),
  odo = ref(false)
const stats = useResource(
  (api, v) => api.chargeStats(v),
  () => day.value,
)
const { rows, list, more } = useList((api, v, c) => api.charges(v, c))
const analysis = useResource(
  (api, v) => api.analysis(v),
  () => day.value,
)
const a = computed(() => analysis.r.data)
const current = computed(() => stats.r.data?.find((x) => x.month === date(day.value).slice(0, 7)))
const months = computed(() => stats.r.data.map((x) => Number(x.month.slice(5)) + '月'))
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
    stats.r.data.map((x) => (x.energyAddedKwh == null ? null : Number(x.energyAddedKwh.toFixed(1)))),
    ' kWh',
  ),
)
const socLabels = computed(() => a.value.soc.map((x) => x.label)),
  socBars = computed(() =>
    bar(
      '时长',
      a.value.soc.map((x) => x.minutes),
      ' 分钟',
    ),
  )
const healthLabels = computed(() =>
  a.value.health.map((x) => (odo.value ? num(x.odometerKm, ' km') : date(x.ts).slice(5))),
)
const healthSeries = computed(() => [
  {
    name: '标称容量',
    type: 'line' as const,
    data: a.value.health.map((x) => x.capacityKwh),
    color: '#316ab0',
    unit: ' kWh',
  },
  {
    name: '满充额定续航',
    type: 'line' as const,
    data: a.value.health.map((x) => x.rangeKm),
    color: '#97703a',
    unit: ' km',
    dashed: true,
    yAxisIndex: 1 as const,
  },
])
const groups = computed(() =>
  [a.value.temperature, a.value.speed].map((rows, i) => ({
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
  uni.navigateTo({ url: '/subpackages/energy/charge-detail' })
}
onReachBottom(() => {
  if (!tab.value && list.data?.nextCursor) more()
})
</script>
<style scoped>
.energy { --blue: #89652f; }
.energy .tabs { background: #eeeae3; }
.energy .chosen, .session .amount { color: #825e29; }
.session .grow { font-size: 14px; }
.change { margin-top: 6px; font-weight: 500; }
.change .quiet { font-weight: 400; }
@media (max-width: 365px) {
  .session .grow { font-size: 13px; }
  .change .quiet { display: block; }
}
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
