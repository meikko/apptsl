<template>
  <view class="apple-page">
    <view class="apple-shell">
      <view class="page-head">
        <view>
          <text class="page-title">电量与充电大数据</text>
          <text class="page-sub">充电统计 · 电池健康衰减 · 温度/时速电耗分析</text>
        </view>
        <view class="glass-pill glass-pill-gold">
          <text>{{ store.activeVehicle.value.nickname }}</text>
        </view>
      </view>

      <!-- Apple Liquid Glass Segmented Switch -->
      <view class="glass-segment seg-mb">
        <view
          v-for="tab in subTabs"
          :key="tab.id"
          class="glass-segment-item"
          :class="{ active: activeSub === tab.id }"
          @click="activeSub = tab.id"
        >
          <text>{{ tab.label }}</text>
        </view>
      </view>

      <!-- ==================== SUBTAB 1: 充电统计 ==================== -->
      <template v-if="activeSub === 'charging'">
        <!-- KPI 4-Grid -->
        <view class="kpi-grid">
          <view class="kpi-box glass-card glass-card-gold">
            <text class="kpi-k">累计充入电量</text>
            <text class="kpi-v gold-text tabular-num">{{ chargeKpi.addedKwh }} kWh</text>
            <text class="kpi-s tabular-num">电网消耗 {{ chargeKpi.usedKwh }} kWh</text>
          </view>
          <view class="kpi-box glass-card glass-card-blue">
            <text class="kpi-k">充电转化效率</text>
            <text class="kpi-v blue-text tabular-num">{{ chargeKpi.efficiencyPct }}%</text>
            <text class="kpi-s">充入 ÷ 消耗（含预热损耗）</text>
          </view>
          <view class="kpi-box glass-card">
            <text class="kpi-k">累计充电费用</text>
            <text class="kpi-v tabular-num">¥{{ chargeKpi.totalCost }}</text>
            <text class="kpi-s tabular-num">均价 ¥{{ chargeKpi.avgUnitPrice }} / 度</text>
          </view>
          <view class="kpi-box glass-card">
            <text class="kpi-k">AC 慢充 / DC 快充</text>
            <text class="kpi-v tabular-num">{{ chargeKpi.acPct }}% / {{ chargeKpi.dcPct }}%</text>
            <text class="kpi-s tabular-num">共 {{ store.chargingSessions.length }} 次充电记录</text>
          </view>
        </view>

        <!-- Monthly Comparison Chart -->
        <view class="section-heading">
          <text class="section-title">月度充电趋势对比</text>
          <view class="mini-switch">
            <text
              class="ms-btn"
              :class="{ active: monthMetric === 'kwh' }"
              @click="monthMetric = 'kwh'"
            >电量 kWh</text>
            <text
              class="ms-btn"
              :class="{ active: monthMetric === 'cost' }"
              @click="monthMetric = 'cost'"
            >费用 ¥</text>
          </view>
        </view>
        <view class="chart-box glass-card">
          <TelemetryChart
            :labels="monthLabels"
            :series="monthSeries"
            :height="196"
            :left-unit="monthMetric === 'kwh' ? 'kWh' : '¥'"
          />
        </view>

        <!-- Where I Charged (Location Ranking) -->
        <view class="section-heading">
          <text class="section-title">在哪里充电 · 站点排行</text>
          <text class="section-sub">按累计充入电量排序</text>
        </view>
        <view class="loc-card glass-card">
          <view v-for="(loc, idx) in locationRank" :key="loc.name" class="loc-row">
            <view class="loc-rank" :class="{ 'rank-top': idx === 0 }">
              <text class="tabular-num">{{ idx + 1 }}</text>
            </view>
            <view class="loc-info">
              <view class="loc-name-row">
                <text class="loc-name">{{ maskText(loc.name, store.state.privacyMode) }}</text>
                <text class="loc-tag" :class="loc.chargeType === 'DC' ? 'tag-dc' : 'tag-ac'">
                  {{ loc.tag }}
                </text>
              </view>
              <text class="loc-sub tabular-num">
                {{ loc.count }} 次 · 峰值 {{ loc.peakKw }} kW · 费用 ¥{{ loc.cost.toFixed(1) }}
              </text>
              <view class="loc-bar-bg">
                <view
                  class="loc-bar-fill"
                  :style="{ width: Math.max(10, Math.round((loc.kwh / maxLocKwh) * 100)) + '%' }"
                />
              </view>
            </view>
            <text class="loc-kwh gold-text tabular-num">{{ loc.kwh.toFixed(1) }} kWh</text>
          </view>
        </view>

        <!-- Charging Session List (Click to inspect Voltage / Current / Power Big-Data Charts) -->
        <view class="section-heading">
          <text class="section-title">单次充电记录（点击查看电压/电流/功率曲线）</text>
          <text class="section-sub">含 AC/DC 智能识别</text>
        </view>
        <view class="session-list">
          <view
            v-for="s in store.chargingSessions"
            :key="s.id"
            class="session-card glass-card"
            @click="openChargeDetail(s.id)"
          >
            <view class="ses-top">
              <view class="ses-left">
                <text class="ses-badge" :class="s.chargeType === 'DC' ? 'tag-dc' : 'tag-ac'">
                  {{ s.chargeType }}
                </text>
                <text class="ses-name">{{ maskText(s.locationName, store.state.privacyMode) }}</text>
              </view>
              <text class="ses-date tabular-num">{{ s.startedAt.slice(5) }}</text>
            </view>

            <view class="ses-metrics">
              <view class="sm-col">
                <text class="sm-val gold-text tabular-num">+{{ s.energyAddedKwh }} kWh</text>
                <text class="sm-lbl">{{ s.startBattery }}% → {{ s.endBattery }}%</text>
              </view>
              <view class="sm-col">
                <text class="sm-val blue-text tabular-num">{{ s.peakPowerKw }} kW</text>
                <text class="sm-lbl">{{ s.avgVoltageV }}V · 峰 {{ s.maxCurrentA }}A</text>
              </view>
              <view class="sm-col">
                <text class="sm-val tabular-num">¥{{ s.costCny.toFixed(2) }}</text>
                <text class="sm-lbl">{{ formatDurationMin(s.durationMin) }} · 效 {{ s.efficiencyPct }}%</text>
              </view>
            </view>

            <view class="ses-foot">
              <text class="ses-tariff">{{ s.tariffLabel }} · ¥{{ s.unitPriceCny }}/度</text>
              <text class="ses-link">大数据曲线 →</text>
            </view>
          </view>
        </view>
      </template>

      <!-- ==================== SUBTAB 2: 电池健康衰减 ==================== -->
      <template v-else-if="activeSub === 'battery'">
        <view class="health-hero glass-card glass-card-gold">
          <view class="health-ring">
            <text class="health-pct tabular-num">{{ latestHealthPct }}%</text>
            <text class="health-lbl">电池健康度</text>
          </view>
          <view class="health-stats">
            <view class="hs-row">
              <text class="muted-text">当前估算可用容量</text>
              <text class="gold-text tabular-num fw-700">{{ latestHealth.usableCapacityKwh }} / {{ store.activeVehicle.value.batteryCapacityKwh }} kWh</text>
            </view>
            <view class="hs-row">
              <text class="muted-text">相比出厂累计衰减</text>
              <text class="blue-text tabular-num fw-700">-{{ latestHealth.degradationPct }}%</text>
            </view>
            <view class="hs-row">
              <text class="muted-text">估算满电表显续航</text>
              <text class="tabular-num fw-700">{{ latestHealth.maxRangeKm }} km（新车 {{ store.activeVehicle.value.ratedRangeNewKm }} km）</text>
            </view>
            <text class="hs-note">参照 TeslaMate 最新算法：基于近 10 次有效充电滑动平均估算，避免单次 BMS 抖动。</text>
          </view>
        </view>

        <view class="section-heading">
          <text class="section-title">电池容量与续航衰减趋势</text>
          <view class="mini-switch">
            <text
              class="ms-btn"
              :class="{ active: healthAxis === 'odo' }"
              @click="healthAxis = 'odo'"
            >按里程</text>
            <text
              class="ms-btn"
              :class="{ active: healthAxis === 'date' }"
              @click="healthAxis = 'date'"
            >按时间</text>
          </view>
        </view>
        <view class="chart-box glass-card">
          <TelemetryChart
            :labels="healthLabels"
            :series="healthSeries"
            :height="205"
            left-unit="kWh"
            right-unit="km"
          />
        </view>

        <view class="section-heading">
          <text class="section-title">日常电量 SOC 习惯分布</text>
          <text class="section-sub gold-text">20%–80% 健康区间占比 {{ healthyZonePct }}%</text>
        </view>
        <view class="chart-box glass-card">
          <TelemetryChart
            :labels="socLabels"
            :series="socSeries"
            :height="176"
            left-unit="占比 %"
          />
        </view>
      </template>

      <!-- ==================== SUBTAB 3: 温度 / 时速电耗分析 ==================== -->
      <template v-else>
        <view class="eff-summary glass-card glass-card-blue">
          <view class="eff-col">
            <text class="eff-k">最佳舒适电耗 (20°C)</text>
            <text class="eff-v gold-text tabular-num">124 Wh/km</text>
            <text class="eff-s">续航达成率 102%</text>
          </view>
          <view class="eff-col">
            <text class="eff-k">冬季低温电耗 (-2°C)</text>
            <text class="eff-v blue-text tabular-num">186 Wh/km</text>
            <text class="eff-s">续航达成率 72%</text>
          </view>
        </view>

        <view class="section-heading">
          <text class="section-title">环境温度 vs 百公里电耗 & 续航达成率</text>
          <text class="section-sub">滑动查看各温度区间样本</text>
        </view>
        <view class="chart-box glass-card">
          <TelemetryChart
            :labels="tempLabels"
            :series="tempSeries"
            :height="210"
            left-unit="Wh/km"
            right-unit="达成率 %"
          />
        </view>

        <view class="section-heading">
          <text class="section-title">时速区间 vs 真实电耗对比</text>
          <text class="section-sub">高速巡航规划参考</text>
        </view>
        <view class="chart-box glass-card">
          <TelemetryChart
            :labels="speedLabels"
            :series="speedSeries"
            :height="185"
            left-unit="Wh/km"
          />
        </view>

        <view class="speed-table glass-card">
          <view v-for="b in store.speedEfficiency" :key="b.label" class="st-row">
            <text class="st-range tabular-num">{{ b.label }}</text>
            <text class="st-wh gold-text tabular-num">{{ b.whPerKm }} Wh/km</text>
            <text class="st-dist muted-text tabular-num">{{ b.distanceKm.toLocaleString() }} km ({{ b.sharePct }}%)</text>
          </view>
        </view>
      </template>
    </view>

    <GlassTabBar current="energy" />
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import GlassTabBar from '../../components/GlassTabBar.vue'
import TelemetryChart, { type ChartSeries } from '../../components/TelemetryChart.vue'
import { useApptslStore } from '../../services/store'
import { formatDurationMin, maskText } from '../../utils/format'

const store = useApptslStore()

const activeSub = ref<'charging' | 'battery' | 'efficiency'>('charging')
const subTabs: Array<{ id: 'charging' | 'battery' | 'efficiency'; label: string }> = [
  { id: 'charging', label: '充电统计' },
  { id: 'battery', label: '电池健康' },
  { id: 'efficiency', label: '温度/时速电耗' },
]

// ---- Subtab 1: Charging ----
const monthMetric = ref<'kwh' | 'cost'>('kwh')

const chargeKpi = computed(() => {
  const list = store.chargingSessions
  const added = list.reduce((s, c) => s + c.energyAddedKwh, 0)
  const used = list.reduce((s, c) => s + c.energyUsedKwh, 0)
  const cost = list.reduce((s, c) => s + c.costCny, 0)
  const acAdded = list.filter((c) => c.chargeType === 'AC').reduce((s, c) => s + c.energyAddedKwh, 0)
  const acPct = added > 0 ? Math.round((acAdded / added) * 100) : 0
  return {
    addedKwh: added.toFixed(1),
    usedKwh: used.toFixed(1),
    efficiencyPct: used > 0 ? ((added / used) * 100).toFixed(1) : '—',
    totalCost: cost.toFixed(2),
    avgUnitPrice: used > 0 ? (cost / used).toFixed(2) : '—',
    acPct,
    dcPct: 100 - acPct,
  }
})

const monthLabels = computed(() => store.monthlyCharging.map((m) => m.month))
const monthSeries = computed<ChartSeries[]>(() => {
  if (monthMetric.value === 'cost') {
    return [
      {
        name: '月度总电费',
        type: 'bar',
        color: '#e4c68e',
        unit: ' 元',
        data: store.monthlyCharging.map((m) => m.totalCostCny),
      },
    ]
  }
  return [
    {
      name: '家充 AC',
      type: 'bar',
      color: '#34d399',
      unit: ' kWh',
      stack: true,
      data: store.monthlyCharging.map((m) => m.homeAcKwh),
    },
    {
      name: '特斯拉超充 DC',
      type: 'bar',
      color: '#38bdf8',
      unit: ' kWh',
      stack: true,
      data: store.monthlyCharging.map((m) => m.superchargerDcKwh),
    },
    {
      name: '第三方快充 DC',
      type: 'bar',
      color: '#c9a46a',
      unit: ' kWh',
      stack: true,
      data: store.monthlyCharging.map((m) => m.thirdPartyDcKwh),
    },
  ]
})

const locationRank = computed(() => {
  const map = new Map<
    string,
    { name: string; tag: string; chargeType: 'AC' | 'DC'; count: number; kwh: number; cost: number; peakKw: number }
  >()
  for (const s of store.chargingSessions) {
    const existing = map.get(s.locationName)
    if (existing) {
      existing.count += 1
      existing.kwh += s.energyAddedKwh
      existing.cost += s.costCny
      existing.peakKw = Math.max(existing.peakKw, s.peakPowerKw)
    } else {
      map.set(s.locationName, {
        name: s.locationName,
        tag: s.geofenceTag,
        chargeType: s.chargeType,
        count: 1,
        kwh: s.energyAddedKwh,
        cost: s.costCny,
        peakKw: s.peakPowerKw,
      })
    }
  }
  return [...map.values()].sort((a, b) => b.kwh - a.kwh)
})

const maxLocKwh = computed(() => Math.max(...locationRank.value.map((l) => l.kwh), 1))

function openChargeDetail(id: string) {
  store.setSelectedCharge(id)
  uni.navigateTo({ url: '/subpackages/energy/charge-detail' })
}

// ---- Subtab 2: Battery Health ----
const healthAxis = ref<'odo' | 'date'>('odo')
const latestHealth = computed(
  () => store.batteryHealth[store.batteryHealth.length - 1],
)
const latestHealthPct = computed(() =>
  (100 - latestHealth.value.degradationPct).toFixed(1),
)
const healthyZonePct = computed(() =>
  store.socDistribution.filter((b) => b.isHealthy).reduce((s, b) => s + b.percent, 0),
)

const healthLabels = computed(() =>
  store.batteryHealth.map((p) =>
    healthAxis.value === 'odo' ? `${(p.odometerKm / 1000).toFixed(1)}万` : p.date.slice(2),
  ),
)
const healthSeries = computed<ChartSeries[]>(() => [
  {
    name: '估算可用容量',
    type: 'line',
    color: '#e4c68e',
    unit: ' kWh',
    yAxisIndex: 0,
    area: true,
    data: store.batteryHealth.map((p) => p.usableCapacityKwh),
  },
  {
    name: '满电表显续航',
    type: 'line',
    color: '#38bdf8',
    unit: ' km',
    yAxisIndex: 1,
    dashed: true,
    data: store.batteryHealth.map((p) => p.maxRangeKm),
  },
])

const socLabels = computed(() => store.socDistribution.map((b) => b.range))
const socSeries = computed<ChartSeries[]>(() => [
  {
    name: '停留占比',
    type: 'bar',
    color: '#38bdf8',
    unit: '%',
    barColors: store.socDistribution.map((b) => (b.isHealthy ? '#38bdf8' : '#c9a46a')),
    data: store.socDistribution.map((b) => b.percent),
  },
])

// ---- Subtab 3: Temperature & Speed Efficiency ----
const tempLabels = computed(() => store.tempEfficiency.map((p) => `${p.tempC}°C`))
const tempSeries = computed<ChartSeries[]>(() => [
  {
    name: '百公里电耗',
    type: 'line',
    color: '#e4c68e',
    unit: ' Wh/km',
    yAxisIndex: 0,
    area: true,
    data: store.tempEfficiency.map((p) => p.whPerKm),
  },
  {
    name: '续航达成率',
    type: 'line',
    color: '#38bdf8',
    unit: '%',
    yAxisIndex: 1,
    data: store.tempEfficiency.map((p) => p.rangeRatioPct),
  },
  {
    name: '采样点',
    type: 'scatter',
    color: '#34d399',
    unit: ' Wh/km',
    yAxisIndex: 0,
    data: store.tempEfficiency.map((p) => p.whPerKm),
  },
])

const speedLabels = computed(() => store.speedEfficiency.map((b) => b.label.replace(' km/h', '')))
const speedSeries = computed<ChartSeries[]>(() => [
  {
    name: '区间平均电耗',
    type: 'bar',
    color: '#38bdf8',
    unit: ' Wh/km',
    barColors: ['#34d399', '#e4c68e', '#38bdf8', '#8b7cf6'],
    data: store.speedEfficiency.map((b) => b.whPerKm),
  },
])
</script>

<style scoped>
.page-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 14px;
}

.page-title {
  display: block;
  font-size: 24px;
  font-weight: 700;
  color: #f6f2e8;
}

.page-sub {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: #8c99af;
}

.seg-mb {
  margin-bottom: 14px;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}

.kpi-box {
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.kpi-k {
  font-size: 11px;
  color: #93a1b7;
}

.kpi-v {
  font-size: 20px;
  font-weight: 700;
  color: #f4f6fa;
}

.kpi-s {
  font-size: 11px;
  color: #7f8ca3;
}

.mini-switch {
  display: flex;
  gap: 4px;
  padding: 3px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.06);
}

.ms-btn {
  padding: 3px 9px;
  border-radius: 8px;
  font-size: 11px;
  color: #93a1b8;
}

.ms-btn.active {
  background: rgba(201, 164, 106, 0.28);
  color: #f7efe0;
  font-weight: 600;
}

.chart-box {
  padding: 14px 12px;
}

.loc-card {
  padding: 6px 14px;
}

.loc-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
}

.loc-row:last-child {
  border-bottom: none;
}

.loc-rank {
  width: 24px;
  height: 24px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.07);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
  color: #9ba8bd;
  flex-shrink: 0;
}

.rank-top {
  background: linear-gradient(135deg, #d9b87c, #b58d50);
  color: #0b0d12;
}

.loc-info {
  flex: 1;
}

.loc-name-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.loc-name {
  font-size: 13px;
  font-weight: 600;
  color: #f0f4fa;
}

.loc-tag,
.ses-badge {
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 6px;
  font-weight: 600;
}

.tag-dc {
  background: rgba(47, 124, 246, 0.24);
  color: #8cc5ff;
}

.tag-ac {
  background: rgba(52, 211, 153, 0.18);
  color: #79ecc0;
}

.loc-sub {
  display: block;
  margin-top: 3px;
  font-size: 11px;
  color: #8492a8;
}

.loc-bar-bg {
  height: 5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.07);
  margin-top: 6px;
  overflow: hidden;
}

.loc-bar-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #c9a46a, #38bdf8);
}

.loc-kwh {
  font-size: 13px;
  font-weight: 700;
  flex-shrink: 0;
}

.session-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.session-card {
  padding: 14px 16px;
}

.ses-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ses-left {
  display: flex;
  align-items: center;
  gap: 7px;
}

.ses-name {
  font-size: 14px;
  font-weight: 600;
  color: #f3f6fb;
}

.ses-date {
  font-size: 11px;
  color: #8492a8;
}

.ses-metrics {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-top: 10px;
  padding: 10px;
  border-radius: 14px;
  background: rgba(8, 11, 18, 0.54);
}

.sm-col {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.sm-val {
  font-size: 14px;
  font-weight: 700;
  color: #f3f6fb;
}

.sm-lbl {
  font-size: 10px;
  color: #8492a8;
}

.ses-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 9px;
  font-size: 11px;
}

.ses-tariff {
  color: #8f9cb3;
}

.ses-link {
  color: #e4c68e;
  font-weight: 600;
}

/* Battery Health */
.health-hero {
  padding: 18px;
  display: flex;
  align-items: center;
  gap: 16px;
}

.health-ring {
  width: 96px;
  height: 96px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(12, 16, 24, 0.92) 58%, transparent 60%),
    conic-gradient(#e4c68e 0deg 260deg, #38bdf8 260deg 345deg, rgba(255, 255, 255, 0.12) 345deg 360deg);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-shadow: 0 0 24px rgba(201, 164, 106, 0.25);
}

.health-pct {
  font-size: 20px;
  font-weight: 700;
  color: #f8eed9;
}

.health-lbl {
  font-size: 10px;
  color: #9ba8bd;
}

.health-stats {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.hs-row {
  display: flex;
  justify-content: space-between;
  gap: 6px;
  font-size: 12px;
}

.fw-700 {
  font-weight: 700;
}

.hs-note {
  margin-top: 4px;
  font-size: 11px;
  color: #8996ac;
  line-height: 1.5;
}

/* Efficiency */
.eff-summary {
  display: flex;
  gap: 12px;
  padding: 16px;
}

.eff-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.eff-k {
  font-size: 11px;
  color: #9fb4d3;
}

.eff-v {
  font-size: 22px;
  font-weight: 700;
}

.eff-s {
  font-size: 11px;
  color: #8c9bb3;
}

.speed-table {
  margin-top: 12px;
  padding: 4px 16px;
}

.st-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
  font-size: 13px;
}

.st-row:last-child {
  border-bottom: none;
}

.st-range {
  font-weight: 600;
  color: #eef3fb;
}

.st-wh {
  font-weight: 700;
}

.st-dist {
  font-size: 11px;
}
</style>
