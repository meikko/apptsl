<template>
  <view class="product"
    ><view class="body">
      <view v-if="!multi" class="tabs" style="margin-bottom:14px">
        <view class="choice" :class="{chosen: !reports}" @click="reports = false">行程记录</view>
        <view class="choice" :class="{chosen: reports}" @click="reports = true">日历与报告</view>
      </view>
      <DriveReports v-if="reports" :today="today" ref="reportPanel" />
      <template v-else>
      <view class="pair">
        <view class="tabs"
          ><view
            v-for="n in periods"
            :key="n"
            class="choice"
            :class="{ chosen: n === days }"
            @click="days = n"
            >{{ n === 1 ? '今日' : '近 7 日' }}</view
          ></view
        >
        <view class="action" @click="toggle">{{ multi ? '取消' : '多选合并' }}</view>
      </view>
      <Feedback :status="stats.r" @retry="stats.refresh" />
      <view class="summary journey" v-if="stats.r.data">
        <view v-for="m in metrics" :key="m[0]" class="figure">
          <view class="secondary">{{ m[0] }}</view>
          <view class="amount">{{ m[1] }}<text v-if="m[1] !== '—'" class="unit">{{ m[2] }}</text></view>
        </view>
      </view>
      <view class="section">全部行程记录</view>
      <view v-for="group in groups" :key="group.day">
        <view class="day">{{ group.day === date(today) ? '今天' : group.day }}</view>
        <view class="pair entry trip" :class="{ picked: multi && selected.includes(d.id) }" v-for="d in group.items" :key="d.id" @click="pick(d.id)">
          <view v-if="multi" class="check" :class="{ checked: selected.includes(d.id) }" />
          <view class="grow">
            <view class="route"
              ><text class="crop">{{ place(d.startAddress, state.privacyMode, '起点') }}</text
              ><view class="link" /><text class="crop">{{ place(d.endAddress, state.privacyMode, '终点') }}</text></view
            >
            <view class="secondary">{{ timeSpan(d) }} · {{ duration(minutes(d)) }}</view>
          </view>
          <view class="right"
            ><view class="amount">{{ num(d.distanceKm, '', 1) }}<text v-if="d.distanceKm != null" class="unit">km</text></view><view class="secondary">{{ num(totals([d]).whKm, ' Wh/km') }}</view></view
          >
        </view>
      </view>
      <Feedback v-if="car" :status="list" :empty="!rows.length ? '暂无行程' : ''" @retry="more" />
      <view class="action" v-if="list.data?.nextCursor && !list.busy" @click="more">加载更多</view>
      <view v-if="multi" class="footer pair"
        ><text class="small">已选 {{ selected.length }} 段　{{ num(sum, ' km', 1) }}</text
        ><view class="primary" :class="{ disabled: selected.length < 2 }" @click="merge"
          >合并回放</view
        ></view
      >
      <view v-if="multi" style="height: 80px" /></template> </view
    ><GlassTabBar current="drives"
  /></view>
</template>
<script setup lang="ts">
import DriveReports from '../components/DriveReports.vue'
import { ref, computed, watch, toRef } from 'vue'
import { onReachBottom, onPullDownRefresh } from '@dcloudio/uni-app'
import GlassTabBar from '../../../components/GlassTabBar.vue'
import Feedback from '../../../components/Feedback.vue'
import { MAX_REPLAY, views, useApptslStore, useDay, useList, useResource } from '../../../services/store'
import { totals } from '../../../services/stats'
import { num, date, place, timeSpan, duration, minutes } from '../../../utils/format'
import type { Drive } from '../../../services/types'
const { state, activeVehicle: car, setReplayDrives } = useApptslStore(),
  today = useDay()
const reports = toRef(views, 'reports')
const reportPanel = ref<{refresh: () => Promise<void>} | null>(null)
const periods = [1, 7] as const,
  days = toRef(views, 'days'),
  multi = ref(false),
  selected = ref<string[]>([])
const stats = useResource(
  (api, v) => api.driveStats(v, days.value),
  () => [days.value, today.value],
)
const { rows, list, more, refreshList } = useList((api, v, c) => api.drives(v, c))
const metrics = computed(() => {
  const d = stats.r.data
  return [
    ['累计里程', num(d.distanceKm, '', 1), 'km'],
    ['平均电耗', num(d.whKm), 'Wh/km'],
    ['最高车速', num(d.maxSpeedKmh), 'km/h'],
    ['记录段数', num(d.count), '段'],
  ]
})
const groups = computed(() => {
  const map = new Map<string, Drive[]>()
  for (const d of rows.value) {
    const day = date(d.startTs)
    if (!map.has(day)) map.set(day, [])
    map.get(day).push(d)
  }
  return Array.from(map, ([day, items]) => ({ day, items }))
})
const sum = computed(() => totals(rows.value.filter((x) => selected.value.includes(x.id))).distanceKm)
watch([car, today], () => {
  selected.value = []
  multi.value = false
})
function toggle() {
  multi.value = !multi.value
  selected.value = []
}
function open(ids: string[]) {
  setReplayDrives(ids)
  uni.navigateTo({ url: '/subpackages/drives/replay/index' })
}
function merge() {
  if (selected.value.length >= 2) {
    open(selected.value)
    toggle()
  }
}
function pick(id: string) {
  if (!multi.value) return open([id])
  if (!selected.value.includes(id) && selected.value.length >= MAX_REPLAY) {
    uni.showToast({title: '最多合并 ' + MAX_REPLAY + ' 段行程', icon:'none'})
    return
  }
  selected.value = selected.value.includes(id)
    ? selected.value.filter((x) => x !== id)
    : [...selected.value, id]
}
onPullDownRefresh(async () => {
  try {
    if (reports.value) await reportPanel.value?.refresh()
    else {
      if (multi.value) toggle()
      await Promise.all([stats.revalidate(), refreshList()])
    }
  } finally { uni.stopPullDownRefresh() }
})
onReachBottom(() => {
  if (!reports.value && list.data?.nextCursor) more()
})
</script>
<style scoped>
.product .journey {
  display: grid;
  grid-template-columns: 1.15fr 1.1fr .9fr;
  background: var(--mist);
  gap: 12px 6px;
}
.figure:first-child { grid-column: 1 / -1; }
.figure:first-child .amount { font-size: 38px; color: #193f70; letter-spacing: -1px; }
.figure:first-child .unit { font-size: 15px; }
.figure .secondary { color: #4c627c; margin: 0 0 4px; }
.figure .amount { font-size: clamp(17px,4.9vw,22px); }
.figure .unit { display: inline-block; }
.day { font-weight: 600; font-size: 19px; margin: 24px 0 12px; }
.route { padding-left: 18px; position: relative; font-size: 16px; font-weight: 500; }
.route .crop { display: block; line-height: 23px; }
.link { height: 7px; }
.route::before, .route::after {
  content: ""; position: absolute; left: 0; top: 7px;
  width: 6px; height: 6px; border: 2px solid var(--blue); border-radius: 50%;
}
.route::after { top: 37px; background: #b28e55; border-color: #b28e55; }
.link::before { content: ""; position: absolute; left: 4px; top: 19px; width: 2px; height: 16px; background: #cbd8e6; }
.trip .secondary { margin-top: 9px; }
.trip .amount { color: #224e83; }
.product .picked { background: #edf5ff; box-shadow: inset 0 0 0 1.5px #739ed5; }
.check { width: 19px; height: 19px; border-radius: 50%; border: 1.5px solid #a0abba; flex-shrink: 0; }
.checked { background: var(--blue); border-color: var(--blue); }
.checked::after {
  content: ""; display: block; width: 5px; height: 10px;
  border: solid white; border-width: 0 2px 2px 0; transform: rotate(45deg); margin: 2px auto;
}
.footer {
  position: fixed; left: 0; right: 0; bottom: calc(78px + env(safe-area-inset-bottom));
  padding: 10px 18px; background: white; z-index: 89; box-shadow: 0 -5px 15px #1834520a;
}
.footer .primary { flex-shrink: 0; }
@media (max-width: 365px) {
  .figure .unit { font-size: 11px; margin-left: 2px; }
  .route { font-size: 15px; }
}
</style>
