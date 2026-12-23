<template>
  <view class="apple-page">
    <view class="apple-shell">
      <view class="page-head">
        <view>
          <text class="page-title">历史行程与轨迹</text>
          <text class="page-sub">WGS-84 → GCJ-02 实时纠偏 · 支持多行程虚拟合并动态回放</text>
        </view>
        <view
          class="glass-pill"
          :class="mergeMode ? 'glass-pill-gold' : 'glass-pill-blue'"
          @click="toggleMergeMode"
        >
          <text>{{ mergeMode ? '退出多选' : '多选合并' }}</text>
        </view>
      </view>

      <!-- Overview KPI Strip -->
      <view class="kpi-strip glass-card">
        <view class="kpi-cell">
          <text class="kpi-val gold-text tabular-num">{{ totalKm.toFixed(1) }}</text>
          <text class="kpi-lbl">累计里程 km</text>
        </view>
        <view class="kpi-cell">
          <text class="kpi-val blue-text tabular-num">{{ avgWhKm }}</text>
          <text class="kpi-lbl">平均电耗 Wh/km</text>
        </view>
        <view class="kpi-cell">
          <text class="kpi-val tabular-num">{{ maxSpeed }}</text>
          <text class="kpi-lbl">最高车速 km/h</text>
        </view>
        <view class="kpi-cell">
          <text class="kpi-val tabular-num">{{ store.drives.length }}</text>
          <text class="kpi-lbl">记录段数</text>
        </view>
      </view>

      <!-- Smart Long-Trip Auto-Grouping Card -->
      <view v-for="grp in suggestedGroups" :key="grp.id" class="smart-card glass-card glass-card-gold">
        <view class="smart-top">
          <view class="glass-pill glass-pill-gold"><text>✦ 智能长途聚组建议</text></view>
          <text class="smart-date tabular-num">{{ grp.dateLabel }}</text>
        </view>
        <text class="smart-title">{{ grp.title }}</text>
        <text class="smart-sub">{{ grp.subtitle }}</text>
        <text class="smart-note">仅在前端动态渲染时虚拟拼合，不修改数据库原始分段记录。</text>
        <view class="smart-actions">
          <button class="glass-btn glass-btn-gold smart-btn" @click="launchReplay(grp.driveIds)">
            一键合并动态回放 →
          </button>
        </view>
      </view>

      <!-- Filter Bar -->
      <view class="filter-row">
        <view
          v-for="f in filters"
          :key="f.id"
          class="filter-chip"
          :class="{ active: activeFilter === f.id }"
          @click="activeFilter = f.id"
        >
          <text>{{ f.label }}</text>
        </view>
      </view>

      <!-- Drive List -->
      <view class="drive-list">
        <view
          v-for="drv in filteredDrives"
          :key="drv.id"
          class="drive-card glass-card"
          :class="{ 'drive-selected': mergeMode && selectedSet.has(drv.id) }"
          @click="onDriveTap(drv.id)"
        >
          <view class="drive-top">
            <view class="drive-title-row">
              <view v-if="mergeMode" class="check-box" :class="{ checked: selectedSet.has(drv.id) }">
                <text v-if="selectedSet.has(drv.id)" class="check-mark">✓</text>
              </view>
              <text class="drive-title">{{ maskDriveTitle(drv.title) }}</text>
            </view>
            <text class="drive-date tabular-num">{{ drv.startedAt.slice(5) }}</text>
          </view>

          <view class="drive-route-meta">
            <text class="route-addr">
              {{ maskText(drv.startGeofence || drv.startAddress, store.state.privacyMode) }}
              →
              {{ maskText(drv.endGeofence || drv.endAddress, store.state.privacyMode) }}
            </text>
          </view>

          <view class="drive-metrics">
            <view class="dm-item">
              <text class="dm-val gold-text tabular-num">{{ drv.distanceKm }} km</text>
              <text class="dm-lbl">{{ formatDurationMin(drv.durationMin) }}</text>
            </view>
            <view class="dm-item">
              <text class="dm-val blue-text tabular-num">{{ drv.efficiencyWhKm }} Wh/km</text>
              <text class="dm-lbl">耗电 {{ drv.energyUsedKwh }} kWh</text>
            </view>
            <view class="dm-item">
              <text class="dm-val tabular-num">{{ drv.startBattery }}% → {{ drv.endBattery }}%</text>
              <text class="dm-lbl">均 {{ drv.avgSpeedKmh }} / 极 {{ drv.maxSpeedKmh }} km/h</text>
            </view>
          </view>

          <view class="drive-foot">
            <view class="tag-list">
              <text v-for="t in drv.tags" :key="t" class="drv-tag">{{ t }}</text>
              <text class="drv-tag tabular-num">爬升 +{{ drv.ascentM }}m</text>
            </view>
            <text class="replay-link">{{ mergeMode ? (selectedSet.has(drv.id) ? '已勾选' : '点击勾选') : '动态回放 →' }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- Floating Multi-Select Virtual Merge Action Bar -->
    <view v-if="mergeMode" class="merge-bar-wrap">
      <view class="merge-bar glass-card glass-card-blue">
        <view class="merge-info">
          <text class="merge-count tabular-num">已选 {{ selectedIds.length }} 段 · 共 {{ selectedSummary.km }} km</text>
          <text class="merge-sub">虚拟合并展示 · 保留原始数据库记录</text>
        </view>
        <button
          class="glass-btn glass-btn-gold merge-go-btn"
          :disabled="selectedIds.length === 0"
          @click="launchReplay(selectedIds)"
        >
          合并回放
        </button>
      </view>
    </view>

    <GlassTabBar current="drives" />
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import GlassTabBar from '../../components/GlassTabBar.vue'
import { useApptslStore } from '../../services/store'
import { formatDurationMin, maskText } from '../../utils/format'
import { detectLongTripGroups } from '../../utils/routeMerge'

const store = useApptslStore()

const mergeMode = ref(false)
const selectedIds = ref<string[]>(['drv-trip-1', 'drv-trip-2', 'drv-trip-3'])
const activeFilter = ref<'all' | 'highway' | 'commute'>('all')

const filters: Array<{ id: 'all' | 'highway' | 'commute'; label: string }> = [
  { id: 'all', label: '全部行程' },
  { id: 'highway', label: '高速长途' },
  { id: 'commute', label: '城市通勤' },
]

const selectedSet = computed(() => new Set(selectedIds.value))

const suggestedGroups = computed(() =>
  detectLongTripGroups(store.drives, store.chargingSessions),
)

const filteredDrives = computed(() => {
  if (activeFilter.value === 'highway') {
    return store.drives.filter((d) => d.distanceKm >= 50)
  }
  if (activeFilter.value === 'commute') {
    return store.drives.filter((d) => d.distanceKm < 50)
  }
  return store.drives
})

const totalKm = computed(() => store.drives.reduce((s, d) => s + d.distanceKm, 0))
const totalKwh = computed(() => store.drives.reduce((s, d) => s + d.energyUsedKwh, 0))
const avgWhKm = computed(() => (totalKm.value > 0 ? Math.round((totalKwh.value * 1000) / totalKm.value) : 0))
const maxSpeed = computed(() => Math.max(...store.drives.map((d) => d.maxSpeedKmh), 0))

const selectedSummary = computed(() => {
  const picked = store.drives.filter((d) => selectedSet.value.has(d.id))
  return {
    km: picked.reduce((s, d) => s + d.distanceKm, 0).toFixed(1),
  }
})

function maskDriveTitle(title: string) {
  if (!store.state.privacyMode) return title
  return title.replace('陆家嘴家', '住宅区').replace('张江科学城', '办公区')
}

function toggleMergeMode() {
  mergeMode.value = !mergeMode.value
}

function onDriveTap(id: string) {
  if (!mergeMode.value) {
    launchReplay([id])
    return
  }
  const idx = selectedIds.value.indexOf(id)
  if (idx >= 0) {
    selectedIds.value.splice(idx, 1)
  } else {
    selectedIds.value.push(id)
  }
}

function launchReplay(ids: string[]) {
  if (!ids.length) {
    uni.showToast({ title: '请至少选择一段行程', icon: 'none' })
    return
  }
  store.setReplayDrives(ids)
  uni.navigateTo({ url: '/subpackages/drives/replay' })
}
</script>

<style scoped>
.page-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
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

.kpi-strip {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  padding: 14px 10px;
  margin-bottom: 14px;
}

.kpi-cell {
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.kpi-val {
  font-size: 17px;
  font-weight: 700;
  color: #f3f6fb;
}

.kpi-lbl {
  font-size: 10px;
  color: #8492a8;
}

.smart-card {
  padding: 16px;
  margin-bottom: 14px;
}

.smart-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.smart-date {
  font-size: 11px;
  color: #a8b4c9;
}

.smart-title {
  display: block;
  font-size: 17px;
  font-weight: 700;
  color: #fbf4e4;
}

.smart-sub {
  display: block;
  margin-top: 4px;
  font-size: 13px;
  color: #7cc0ff;
}

.smart-note {
  display: block;
  margin-top: 6px;
  font-size: 11px;
  color: #9ba7bc;
}

.smart-actions {
  margin-top: 12px;
}

.smart-btn {
  height: 42px;
  font-size: 14px;
}

.filter-row {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.filter-chip {
  padding: 6px 14px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  font-size: 12px;
  color: #99a6bc;
}

.filter-chip.active {
  background: linear-gradient(135deg, rgba(201, 164, 106, 0.24), rgba(47, 124, 246, 0.24));
  border-color: rgba(201, 164, 106, 0.42);
  color: #f7efe0;
  font-weight: 600;
}

.drive-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-bottom: 64px;
}

.drive-card {
  padding: 15px 16px;
  transition: border-color 0.2s ease;
}

.drive-selected {
  border-color: rgba(228, 198, 142, 0.65);
  box-shadow: 0 12px 32px rgba(201, 164, 106, 0.18);
}

.drive-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.drive-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.check-box {
  width: 20px;
  height: 20px;
  border-radius: 6px;
  border: 1.5px solid rgba(201, 164, 106, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
}

.check-box.checked {
  background: linear-gradient(135deg, #d9b87c, #b58d50);
  border-color: #f0d7a7;
}

.check-mark {
  font-size: 12px;
  font-weight: 700;
  color: #0b0d12;
}

.drive-title {
  font-size: 15px;
  font-weight: 700;
  color: #f3f6fb;
}

.drive-date {
  font-size: 11px;
  color: #8492a8;
  flex-shrink: 0;
}

.drive-route-meta {
  margin-top: 5px;
}

.route-addr {
  font-size: 12px;
  color: #8f9cb3;
}

.drive-metrics {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-top: 12px;
  padding: 10px;
  border-radius: 14px;
  background: rgba(8, 11, 18, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.06);
}

.dm-item {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.dm-val {
  font-size: 13px;
  font-weight: 700;
  color: #f0f4fa;
}

.dm-lbl {
  font-size: 10px;
  color: #8290a6;
}

.drive-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.drv-tag {
  font-size: 10px;
  padding: 3px 8px;
  border-radius: 8px;
  background: rgba(47, 124, 246, 0.14);
  color: #9ccaff;
}

.replay-link {
  font-size: 12px;
  font-weight: 600;
  color: #e4c68e;
}

.merge-bar-wrap {
  position: fixed;
  left: 0;
  right: 0;
  bottom: calc(82px + env(safe-area-inset-bottom));
  z-index: 85;
  padding: 0 16px;
  display: flex;
  justify-content: center;
}

.merge-bar {
  width: 100%;
  max-width: 520px;
  padding: 12px 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border-radius: 20px;
}

.merge-info {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.merge-count {
  font-size: 14px;
  font-weight: 700;
  color: #f6ecd7;
}

.merge-sub {
  font-size: 11px;
  color: #9fc4f5;
}

.merge-go-btn {
  height: 38px;
  padding: 0 18px;
  font-size: 13px;
  flex-shrink: 0;
}
</style>
