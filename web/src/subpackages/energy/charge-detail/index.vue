<template>
  <view class="product"
    ><view class="body">
      <view class="pair">
        <!-- #ifdef H5 -->
        <view class="action" @click="back">返回</view>
        <!-- #endif -->
        <view class="spacer" />
        <text class="quiet">{{ chargeName(s?.chargeType) }}</text>
      </view>
      <Feedback :status="r" @retry="refresh" />
      <template v-if="s">
        <view class="summary"><ChargeTime :session="s" detail />
        <view class="pair"
          ><view class="hero">{{ num(s.energyAddedKwh, '', 1) }}<text v-if="s.energyAddedKwh != null" class="unit">kWh</text></view
          ><view class="right"
            >{{ num(s.startBattery, '%') }} 至 {{ num(s.endBattery, '%')
            }}</view
          ></view
        >
        <view class="pair quiet peak"
          >峰值 {{ num(s.peakPowerKw, ' kW', 1)
          }}<text>平均 {{ num(s.avgPowerKw, ' kW', 1) }}</text></view
        >
        </view>
        <template v-if="sample">
          <view class="tabs axes"
            ><view class="choice" :class="{ chosen: !soc }" @click="soc = false">时间</view
            ><view class="choice" :class="{ chosen: soc, disabled: !canSoc }" @click="showSoc"
              >电量</view
            ></view
          >
          <view class="row"
            ><view
              v-for="(z, i) in zooms"
              :key="z.name"
              class="action grow"
              :class="{ quiet: i !== zoom }"
              @click="selectZoom(i)"
              >{{ z.name }}</view
            ></view
          >
          <view class="pair"
            ><text>{{ clock(sample.ts, true) }}　{{ num(sample.soc, '%', 1) }}</text
            ><text v-if="sample.heaterActive" class="gold">电池加热中</text></view
          >
          <view class="metrics entry"
            ><view v-for="m in values" :key="m[0]" class="metric"
              ><view class="value">{{ m[1] }}</view
              ><view class="quiet">{{ m[0] }}</view></view
            ></view
          >
          <TelemetryChart
            v-for="g in charts"
            :key="g.unit"
            :labels="labels"
            :axis="axis"
            :breaks="breaks"
            :series="g.series"
            :left-unit="g.unit"
            :right-unit="g.right"
            :active-index="index"
            :zoom-start="zooms[zoom].start"
            :zoom-end="zooms[zoom].end"
            @select-index="scrub"
          />
        </template>
        <view class="notice" v-else>暂无曲线采样</view>
      </template></view
    ></view
  >
</template>
<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import ChargeTime from '../components/ChargeTime.vue'
import TelemetryChart from '../../../components/TelemetryChart.vue'
import Feedback from '../../../components/Feedback.vue'
import { useCharge, useApptslStore } from '../../../services/store'
import { num, clock, chargeName } from '../../../utils/format'
useApptslStore()
const { r, refresh } = useCharge(),
  s = computed(() => r.data),
  samples = computed(() => s.value?.samples || [])
const soc = ref(false),
  index = ref(0),
  zoom = ref(0)
const zooms = [
  { name: '全段', start: 0, end: 1 },
  { name: '前 45%', start: 0, end: 0.45 },
  { name: '后 55%', start: 0.45, end: 1 },
]
const sample = computed(() => samples.value[index.value])
const canSoc = computed(
  () =>
    samples.value.every((p, i) => Number.isFinite(p.soc) && (!i || p.soc >= samples.value[i - 1].soc)) &&
    samples.value[0]?.soc < samples.value[samples.value.length - 1]?.soc,
)
function showSoc() {
  if (canSoc.value) soc.value = true
}
watch(samples, () => {
  index.value = 0
  zoom.value = 0
  soc.value = false
}, {flush: 'sync'})
const axis = computed(() => samples.value.map((x) => (soc.value ? x.soc : x.ts)))
const breaks = computed(() => samples.value.map((p, i) => (p.breakBefore ? i : -1)).filter((i) => i >= 0))
const labels = computed(() => samples.value.map((x) => (soc.value ? num(x.soc, '%') : clock(x.ts))))
const values = computed(() => {
  const p = sample.value
  return [
    ['功率 kW', num(p.powerKw, '', 1)],
    ['电池电压 V', num(p.voltageV)],
    ['电池电流 A', num(p.currentA, '', 1)],
  ]
})
function line(
  name: string,
  key: 'soc' | 'powerKw' | 'voltageV' | 'currentA',
  unit: string,
  yAxisIndex: 0 | 1,
) {
  return {
    name,
    unit,
    yAxisIndex,
    type: 'line' as const,
    color: yAxisIndex ? '#956a30' : '#2563b3',
    dashed: !!yAxisIndex,
    data: samples.value.map((x) => x[key]),
  }
}
const charts = computed(() => [
  { unit: 'kW', right: '%', series: [line('功率', 'powerKw', ' kW', 0), line('电量', 'soc', '%', 1)] },
  {
    unit: 'V',
    right: 'A',
    series: [line('电压', 'voltageV', ' V', 0), line('电流', 'currentA', ' A', 1)],
  },
])
function scrub(i: number) {
  if (Number.isInteger(i) && samples.value[i]) index.value = i
}
function selectZoom(i: number) {
  zoom.value = i
  index.value = Math.floor(zooms[i].start * (samples.value.length - 1))
}
function back() {
  uni.navigateBack({ fail: () => uni.redirectTo({ url: '/subpackages/energy/overview/index' }) })
}
</script>
<style scoped>
.product { --blue: #895f26; }
.peak { margin-top: 14px; }
.metrics .value { font-size: clamp(17px,5.1vw,24px); }
.metrics .quiet { font-size: 12px; }
.axes {
  margin-top: 20px;
}
</style>
