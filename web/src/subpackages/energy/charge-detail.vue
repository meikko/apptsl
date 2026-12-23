<template>
  <view class="apple-page">
    <view class="apple-shell-wide">
      <view class="detail-head">
        <view class="glass-pill" @click="goBack"><text>← 返回电量</text></view>
        <view class="glass-pill" :class="session.chargeType === 'DC' ? 'glass-pill-blue' : 'glass-pill-gold'">
          <text>{{ session.chargeType === 'DC' ? 'DC 直流快充曲线' : 'AC 交流慢充曲线' }}</text>
        </view>
      </view>

      <!-- Session Overview Card -->
      <view class="hero-card glass-card glass-card-gold">
        <text class="loc-title">{{ maskText(session.locationName, store.state.privacyMode) }}</text>
        <text class="loc-addr">
          {{ maskText(session.address, store.state.privacyMode) }} · {{ session.startedAt }} ~ {{ session.endedAt.slice(11) }}
        </text>

        <view class="hero-kpis">
          <view class="hk-cell">
            <text class="hk-val gold-text tabular-num">+{{ session.energyAddedKwh }} kWh</text>
            <text class="hk-lbl">{{ session.startBattery }}% → {{ session.endBattery }}%</text>
          </view>
          <view class="hk-cell">
            <text class="hk-val blue-text tabular-num">{{ session.peakPowerKw }} kW</text>
            <text class="hk-lbl">峰值功率 · 均 {{ session.avgPowerKw }} kW</text>
          </view>
          <view class="hk-cell">
            <text class="hk-val tabular-num">{{ session.efficiencyPct }}%</text>
            <text class="hk-lbl">转化率 (耗 {{ session.energyUsedKwh }} kWh)</text>
          </view>
          <view class="hk-cell">
            <text class="hk-val tabular-num">¥{{ session.costCny.toFixed(2) }}</text>
            <text class="hk-lbl">{{ formatDurationMin(session.durationMin) }} · ¥{{ session.unitPriceCny }}/度</text>
          </view>
        </view>

        <view class="elec-note">
          <text v-if="session.chargeType === 'DC'">
            直流快充监测：电池包直流电压均 {{ session.avgVoltageV }}V · 峰值电流 {{ session.maxCurrentA }}A（按 TeslaMate 规范隐藏无效交流相数）
          </text>
          <text v-else>
            交流慢充监测：电网输入 {{ session.phases || 1 }} 相交流 · 均压 {{ session.avgVoltageV }}V · 峰值电流 {{ session.maxCurrentA }}A
          </text>
        </view>
      </view>

      <!-- X-Axis & DataZoom Controls -->
      <view class="toolbar glass-card">
        <view class="glass-segment">
          <view
            class="glass-segment-item"
            :class="{ active: xAxisMode === 'time' }"
            @click="xAxisMode = 'time'"
          >
            <text>按充电时间 (min)</text>
          </view>
          <view
            class="glass-segment-item"
            :class="{ active: xAxisMode === 'soc' }"
            @click="xAxisMode = 'soc'"
          >
            <text>按电量 SOC (%)</text>
          </view>
        </view>

        <view class="zoom-row">
          <text class="zoom-lbl">曲线缩放区间：</text>
          <view
            v-for="z in zoomPresets"
            :key="z.id"
            class="zoom-pill"
            :class="{ active: activeZoom === z.id }"
            @click="applyZoom(z)"
          >
            <text>{{ z.label }}</text>
          </view>
        </view>
      </view>

      <!-- Synchronized Sample Readout Bar -->
      <view v-if="activeSample" class="readout-card glass-card glass-card-blue">
        <view class="ro-head">
          <text class="ro-title tabular-num">
            当前采样点：第 {{ activeSample.elapsedMin }} 分钟 · SOC {{ activeSample.soc }}%
          </text>
          <text v-if="activeSample.heaterActive" class="heater-tag">电池预热中</text>
        </view>
        <view class="ro-vals">
          <view class="rv-item">
            <text class="rv-k">实时功率</text>
            <text class="rv-v gold-text tabular-num">{{ activeSample.powerKw }} kW</text>
          </view>
          <view class="rv-item">
            <text class="rv-k">充电电压</text>
            <text class="rv-v tabular-num">{{ activeSample.voltageV }} V</text>
          </view>
          <view class="rv-item">
            <text class="rv-k">充电电流</text>
            <text class="rv-v blue-text tabular-num">{{ activeSample.currentA }} A</text>
          </view>
          <view class="rv-item">
            <text class="rv-k">电池温度</text>
            <text class="rv-v tabular-num">{{ activeSample.batteryTempC }}°C</text>
          </view>
        </view>
      </view>

      <!-- Big-Data Chart 1: Power (kW) & SOC (%) -->
      <view class="section-heading">
        <text class="section-title">充电功率 (kW) 与电量 SOC (%) 曲线</text>
        <text class="section-sub">滑动任意图可双图同步联动</text>
      </view>
      <view class="chart-card glass-card">
        <TelemetryChart
          :labels="xLabels"
          :series="powerSocSeries"
          :height="215"
          left-unit="kW"
          right-unit="SOC %"
          :active-index="scrubIdx"
          :zoom-start="zoomStart"
          :zoom-end="zoomEnd"
          @select-index="onScrub"
        />
      </view>

      <!-- Big-Data Chart 2: Voltage (V), Current (A), Battery Temp (°C) -->
      <view class="section-heading">
        <text class="section-title">充电电压 (V) · 电流 (A) · 电池温度 (°C)</text>
        <text class="section-sub">双 Y 轴高精度电气大数据视图</text>
      </view>
      <view class="chart-card glass-card">
        <TelemetryChart
          :labels="xLabels"
          :series="voltAmpSeries"
          :height="215"
          left-unit="V / °C"
          right-unit="电流 A"
          :active-index="scrubIdx"
          :zoom-start="zoomStart"
          :zoom-end="zoomEnd"
          @select-index="onScrub"
        />
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import TelemetryChart, { type ChartSeries } from '../../components/TelemetryChart.vue'
import { useApptslStore } from '../../services/store'
import { formatDurationMin, maskText } from '../../utils/format'

const store = useApptslStore()

const session = computed(
  () =>
    store.chargingSessions.find((s) => s.id === store.state.selectedChargeId) ||
    store.chargingSessions[0],
)

const xAxisMode = ref<'time' | 'soc'>('time')
const activeZoom = ref<'all' | 'early' | 'late'>('all')
const zoomStart = ref(0)
const zoomEnd = ref(1)
const scrubIdx = ref(Math.floor(session.value.samples.length * 0.25))

const zoomPresets: Array<{ id: 'all' | 'early' | 'late'; label: string; s: number; e: number }> = [
  { id: 'all', label: '全段 100%', s: 0, e: 1 },
  { id: 'early', label: '前段爬坡 0-45%', s: 0, e: 0.45 },
  { id: 'late', label: '后段涓流 45-100%', s: 0.45, e: 1 },
]

function applyZoom(z: { id: 'all' | 'early' | 'late'; s: number; e: number }) {
  activeZoom.value = z.id
  zoomStart.value = z.s
  zoomEnd.value = z.e
}

const activeSample = computed(
  () => session.value.samples[scrubIdx.value] || session.value.samples[0],
)

const xLabels = computed(() =>
  session.value.samples.map((s) =>
    xAxisMode.value === 'time' ? `${Math.round(s.elapsedMin)}m` : `${Math.round(s.soc)}%`,
  ),
)

const powerSocSeries = computed<ChartSeries[]>(() => [
  {
    name: '充电功率',
    type: 'line',
    color: '#38bdf8',
    unit: ' kW',
    yAxisIndex: 0,
    area: true,
    data: session.value.samples.map((s) => s.powerKw),
  },
  {
    name: '电量 SOC',
    type: 'line',
    color: '#e4c68e',
    unit: '%',
    yAxisIndex: 1,
    dashed: true,
    data: session.value.samples.map((s) => s.soc),
  },
])

const voltAmpSeries = computed<ChartSeries[]>(() => [
  {
    name: '充电电压',
    type: 'line',
    color: '#e4c68e',
    unit: ' V',
    yAxisIndex: 0,
    data: session.value.samples.map((s) => s.voltageV),
  },
  {
    name: '充电电流',
    type: 'line',
    color: '#38bdf8',
    unit: ' A',
    yAxisIndex: 1,
    area: true,
    data: session.value.samples.map((s) => s.currentA),
  },
  {
    name: '电池温度',
    type: 'line',
    color: '#34d399',
    unit: '°C',
    yAxisIndex: 0,
    dashed: true,
    data: session.value.samples.map((s) => s.batteryTempC),
  },
])

function onScrub(idx: number) {
  scrubIdx.value = idx
}

function goBack() {
  uni.navigateBack({
    fail() {
      uni.redirectTo({ url: '/subpackages/energy/index' })
    },
  })
}
</script>

<style scoped>
.detail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.hero-card {
  padding: 16px 18px;
}

.loc-title {
  display: block;
  font-size: 18px;
  font-weight: 700;
  color: #f8f2e6;
}

.loc-addr {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: #93a1b7;
}

.hero-kpis {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
  margin-top: 14px;
  padding: 12px;
  border-radius: 16px;
  background: rgba(8, 11, 18, 0.56);
}

.hk-cell {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.hk-val {
  font-size: 17px;
  font-weight: 700;
  color: #f3f6fb;
}

.hk-lbl {
  font-size: 11px;
  color: #8492a8;
}

.elec-note {
  margin-top: 10px;
  font-size: 11px;
  color: #a9b8cf;
  line-height: 1.5;
}

.toolbar {
  margin-top: 12px;
  padding: 12px;
}

.zoom-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}

.zoom-lbl {
  font-size: 11px;
  color: #8b99b0;
}

.zoom-pill {
  padding: 4px 10px;
  border-radius: 10px;
  font-size: 11px;
  background: rgba(255, 255, 255, 0.06);
  color: #9ba8bd;
}

.zoom-pill.active {
  background: rgba(47, 124, 246, 0.28);
  border: 1px solid rgba(99, 179, 255, 0.42);
  color: #edf5ff;
  font-weight: 600;
}

.readout-card {
  margin-top: 12px;
  padding: 14px 16px;
}

.ro-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.ro-title {
  font-size: 12px;
  font-weight: 600;
  color: #dbe8fc;
}

.heater-tag {
  font-size: 10px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(229, 169, 76, 0.24);
  color: #f4c876;
}

.ro-vals {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}

.rv-item {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.rv-k {
  font-size: 10px;
  color: #8a99b2;
}

.rv-v {
  font-size: 15px;
  font-weight: 700;
  color: #f4f6fa;
}

.chart-card {
  padding: 14px 12px;
}
</style>
