<template>
  <view class="reports">
    <view class="tabs">
      <view v-for="p in periods" :key="p.id" class="choice" :class="{chosen: period === p.id}" @click="change(p.id)">{{ p.title }}</view>
    </view>
    <view class="pair">
      <view class="action" @click="move(-1)">‹ 上{{ unit }}</view>
      <view class="headline" @click="reset">{{ title }}</view>
      <view class="action" :class="{disabled: current}" @click="move(1)">下{{ unit }} ›</view>
    </view>
    <Feedback :status="report.r" @retry="report.refresh" />
    <template v-if="result">
      <view class="summary sky">
        <view class="pair quiet">
          <text>{{ result.complete ? '行驶里程' : '里程 · 仅含已采集时段' }}</text>
          <text v-if="!current" class="blue" @click="reset">返回本{{ unit }}</text>
        </view>
        <view v-if="!result.complete && !total.count" class="empty">暂无采集记录</view>
        <template v-else>
        <view class="hero">{{ num(total.distanceKm, '', 1) }}<text v-if="total.distanceKm != null" class="unit">km</text></view>
        <view class="secondary">{{ total.count }} 段 · {{ duration(total.durationMin) }}</view>
        <view class="twins">
          <view>行驶耗电<view class="figure">{{ num(total.energyUsedKwh, ' kWh', 2) }}</view></view>
          <view>平均电耗<view class="figure">{{ num(total.whKm, ' Wh/km') }}</view></view>
        </view>
        </template>
      </view>
      <view class="section">{{ period === 'year' ? '月度里程' : '里程日历' }}<text class="unit">km</text></view>
      <view class="sheet">
        <view class="grid" :class="{annual: period === 'year'}">
          <template v-if="period !== 'year'">
            <text v-for="w in weekdays" :key="w" class="quiet">{{ w }}</text>
            <view v-for="blank in padding" :key="blank" />
          </template>
          <view v-for="b in cells" :key="b.key" class="cell"
            :class="{picked: b.key === selected, muted: b.future, activeDay: b.count > 0}"
            @click="choose(b.key, b.future)">
            <text>{{ b.label }}</text>
            <view class="reading">{{ b.value }}</view>
          </view>
        </view>
        <view v-if="chosen" class="detail">
          <view class="pair">
            <text>{{ chosen.key }}</text>
            <text v-if="period === 'year'" class="blue" @click="change('month')">查看该月 ›</text>
          </view>
          <view v-if="chosen.complete || chosen.count" class="secondary">
            {{ chosen.complete ? '' : '仅含已采集时段 · ' }}{{ chosen.count }} 段 · {{ num(chosen.distanceKm, '', 1) }} km · {{ num(chosen.energyUsedKwh, ' kWh', 2) }}
          </view>
          <view v-else class="secondary">暂无采集记录</view>
        </view>
      </view>
      <template v-if="period === 'week'">
        <view class="section">当日行程</view>
        <view v-for="d in selectedDrives" :key="d.id" class="entry sky" @click="replay(d.id)">
          <view class="pair">
            <text class="crop">{{ place(d.startAddress, state.privacyMode, '起点') }} → {{ place(d.endAddress, state.privacyMode, '终点') }}</text>
            <text class="right">{{ num(d.distanceKm, ' km', 1) }} ›</text>
          </view>
          <view class="pair secondary"><text>{{ timeSpan(d) }}</text>{{ num(d.energyUsedKwh, ' kWh', 2) }}</view>
        </view>
        <view v-if="!selectedDrives.length" class="notice">{{ chosen?.complete && !chosen.count ? '当天没有行程' : '暂无行程明细' }}</view>
      </template>
      <template v-else-if="total.count">
        <view class="section">{{ period === 'year' ? '每月里程' : '每日里程' }}<text class="unit">km</text></view>
        <view class="trend">
          <view class="pair"><text>{{ chosen ? chosen.key : '—' }}</text><text>{{ num(chosen && (chosen.complete || chosen.count) ? chosen.distanceKm : null,' km',1) }}</text></view>
          <view class="bars">
            <view v-for="b in cells" :key="b.key" class="barcell" @click="choose(b.key, b.future)">
              <view v-if="!b.missing" class="column" :class="{focused: b.key === selected}" :style="{height: b.height}" />
              <text class="tick">{{ b.tick }}</text>
            </view>
          </view>
        </view>
      </template>
    </template>
  </view>
</template>
<script setup lang="ts">
import { computed, toRefs } from 'vue'
import Feedback from '../../../components/Feedback.vue'
import { views, useApptslStore, useResource } from '../../../services/store'
import { periodBounds, periodKey, shiftDate } from '../../../services/insights'
import { date, num, duration, place, timeSpan } from '../../../utils/format'
import type { Period } from '../../../services/types'
const { state, setReplayDrives, activeVehicle } = useApptslStore()
const periods = [{id:'week', title:'周报'}, {id:'month', title:'月报'}, {id:'year', title:'年报'}] as const
const weekdays = ['一','二','三','四','五','六','日']
const props = defineProps<{ today: number }>()
const { period, anchor, selected } = toRefs(views)
const unit = computed(() => ({week:'周', month:'月', year:'年'})[period.value])
const bounds = computed(() => periodBounds(anchor.value, period.value))
const current = computed(() => bounds.value.endExclusive > date(props.today))
const previous = computed(() => shiftDate(bounds.value.start, -1))
const padding = computed(() => (new Date(bounds.value.start + 'T00:00:00Z').getUTCDay() + 6) % 7)
const title = computed(() => period.value === 'week'
  ? bounds.value.start + ' – ' + shiftDate(bounds.value.endExclusive, -1).slice(5)
  : anchor.value.slice(0, period.value === 'month' ? 7 : 4))
const report = useResource((api,v) => api.report(v, period.value, anchor.value),
  () => period.value + bounds.value.start + (current.value ? props.today : 0))
const result = computed(() => report.r.data)
const total = computed(() => result.value?.summary)
const chosen = computed(() => result.value?.buckets?.find(b => b.key === selected.value))
const selectedDrives = computed(() => (result.value?.drives || []).filter(d =>
  d.vehicleId === activeVehicle.value?.id && date(d.startTs) === selected.value))
function replay(id: string) {
  setReplayDrives([id])
  uni.navigateTo({url:'/subpackages/drives/replay/index'})
}
const maxKm = computed(() => Math.max(1, ...(result.value?.buckets || []).map(b => b.distanceKm || 0)))
const cells = computed(() => (result.value?.buckets || []).map((b, i) => {
  const future = b.key > periodKey(date(props.today), period.value)
  const tick = period.value === 'year' || i === 0 || (i + 1) % 5 === 0 ? String(i + 1) : ''
  const missing = future || (!b.complete && !b.count) || b.distanceKm == null
  const height = missing ? '0px' : (b.distanceKm > 0 ? Math.max(6, b.distanceKm / maxKm.value * 96) : 3) + 'px'
  return { ...b, future, missing, tick, height, label: Number(b.key.slice(-2)) + (period.value === 'year' ? '月' : ''),
    value: future ? '' : !b.complete && !b.count ? '—' : !b.count ? '0' : num(b.distanceKm, '', b.distanceKm >= 100 ? 0 : 1) }
}))
function jump(day: string) {
  anchor.value = day
  selected.value = periodKey(day, period.value)
}
function reset() { jump(date(props.today)) }
defineExpose({ refresh: report.revalidate })
function change(p: Period) {
  if (period.value === p) return
  const focus = selected.value.length === 7 ? selected.value + '-01' : selected.value
  period.value = p
  jump(focus)
}
function move(direction: number) {
  if (direction > 0 && current.value) return
  jump(direction < 0 ? previous.value : bounds.value.endExclusive)
}
function choose(key: string, future: boolean) {
  if (!future) selected.value = key
}
</script>
<style scoped>
.reports .tabs { background: #eeeae3; }
.reports .choice.chosen { background: white; color: #805d27; }
.reports .action { color: #855815; }
.reports .hero { color: #193f70; }
.empty { margin-top: 10px; font-size: 22px; }
.headline { font-size: 14px; font-weight: 600; }
.sheet { background: linear-gradient(145deg,#e8f1fa,#f5f7fa); padding: 14px 8px; border-radius: 22px; }
.trend { background: white; padding: 16px; border-radius: 20px; color: #234e7a; }
.bars { display: flex; align-items: flex-end; height: 140px; }
.barcell { display: flex; flex-direction: column; justify-content: flex-end; align-items: center; flex: 1; min-width: 0; height: 100%; }
.column { width: 72%; max-width: 20px; background: linear-gradient(#e2cea9,#b89b68); border-radius: 4px 4px 0 0; }
.column.focused { background: #245899; }
.tick { font-size: 10px; height: 18px; margin-top: 6px; }
.grid { display: grid; grid-template-columns: repeat(7,minmax(0,1fr)); gap: 5px 2px; text-align: center; }
.grid.annual { grid-template-columns: repeat(3,minmax(0,1fr)); }
.cell { padding: 6px 0; font-size: 13px; border-radius: 10px; color: var(--soft); }
.reading { font-size: clamp(10px,2.9vw,13px); min-height: 16px; letter-spacing: -.35px; font-weight: 600; }
.activeDay { background: #ffffffba; color: #224c81; }
.muted { opacity: .4; }
.cell.picked { background: var(--sun); color: #624619; box-shadow: inset 0 0 0 1px #c3a776; }
.sheet .secondary, .detail { margin: 12px 6px 0; font-size: 12px; }
.detail { padding: 12px; font-size: 14px; background: #ffffffa8; border-radius: 14px; }
.detail .secondary { margin: 5px 0 0; }
</style>
