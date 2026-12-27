import { computed, reactive, ref, watch, onScopeDispose, shallowReactive } from 'vue'
import { onShow, onHide } from '@dcloudio/uni-app'
import { demo, source } from './source'
import type { VehicleProfile, VehicleScenarioId, Page, Source } from './types'
import { normalizeProfile } from '../utils/vehicleAppearance'
import { periodKey, type ConsumptionRange } from './insights'
import type { Period, TripDetail, DrivePoint } from './types'
import { date, dayStart } from '../utils/format'
const key = 'apptsl-ui-state-v1'
const state = reactive({
  isMockMode: demo,
  activeVehicleId: '',
  privacyMode: false,
  scenario: 'parked' as VehicleScenarioId,
  selectedDriveIds: [] as string[],
  selectedChargeId: '',
})
const saved = ['activeVehicleId', 'privacyMode']
try {
  const raw = uni.getStorageSync(key)
  const data = typeof raw === 'string' ? JSON.parse(raw) : raw
  for (const k of saved) if (typeof data?.[k] === typeof state[k]) state[k] = data[k]
} catch {}
function persist() {
  try {
    uni.setStorageSync(key, JSON.stringify(Object.fromEntries(saved.map((k) => [k, state[k]]))))
  } catch {}
}
const vehicles = reactive<VehicleProfile[]>([])
const activeVehicle = computed(() => vehicles.find((x) => x.id === state.activeVehicleId))
const fleetError = ref('')
const fleetBusy = ref(false)
let pending: Promise<void>
function setVehicle(id: string) {
  if (!vehicles.some((v) => v.id === id)) return
  Object.assign(state, {
    scenario: 'parked',
    selectedDriveIds: [],
    selectedChargeId: '',
    activeVehicleId: id,
  })
  persist()
}
async function init() {
  fleetBusy.value = true
  fleetError.value = ''
  try {
    const list = await source.vehicles()
    if (!Array.isArray(list) || list.some((v) => !v.id)) throw Error('车辆数据异常')
    if (!list.length) throw Error('暂无车辆')
    const profiles = list.map(normalizeProfile)
    if (!list.some((v) => v.id === state.activeVehicleId)) state.activeVehicleId = list[0].id
    vehicles.splice(0, vehicles.length, ...profiles)
  } catch (e) {
    fleetError.value = e.message || '加载失败'
  } finally {
    fleetBusy.value = false
    pending = undefined
  }
}
function retry() {
  if (!pending) pending = init()
  return pending
}
export function useApptslStore() {
  if (!vehicles.length) retry()
  return {
    vehicles,
    state,
    activeVehicle,
    fleetError,
    fleetBusy,
    retry,
    setVehicle,
    togglePrivacy() {
      state.privacyMode = !state.privacyMode
      persist()
    },
    setReplayDrives(ids: string[]) {
      state.selectedDriveIds = [...new Set(ids)]
    },
    setSelectedCharge(id: string) {
      state.selectedChargeId = id
    },
  }
}
const today = ref(dayStart(Date.now()))
// UI preferences live only in this app session, never cache vehicle records here.
export const views = reactive({
  consumption: { days: 7 } as ConsumptionRange,
  reports: false, days: 1 as 1 | 7, energyTab: 0, odo: false,
  period: 'month' as Period, anchor: date(today.value), selected: date(today.value),
})
export function followToday(previous: number, next: number) {
  if (views.selected !== periodKey(date(previous), views.period)) return
  views.anchor = date(next)
  views.selected = periodKey(views.anchor, views.period)
}
watch(today, (next, previous) => followToday(previous, next), { flush: 'sync' })
export function useDay() {
  let timer: ReturnType<typeof setInterval>
  const stop = () => clearInterval(timer)
  onShow(() => {
    stop()
    const check = () => (today.value = dayStart(Date.now()))
    check()
    timer = setInterval(check, 15000)
  })
  onHide(stop)
  onScopeDispose(stop)
  return today
}
// Each view owns its resources. A synchronous invalidation also protects A → B → A.
export function useResource<T>(
  read: (api: Source, id: string, cursor?: string) => Promise<T>,
  deps: () => unknown = () => null,
  combine?: (a: T, b: T) => T,
  enabled: () => boolean = () => true,
) {
  const r = shallowReactive({ data: null as T | null, busy: false, error: '' })
  let epoch = 0
  async function load(cursor?: string, retain = false) {
    const id = activeVehicle.value?.id,
      token = ++epoch
    if (!cursor && !retain) r.data = null
    r.busy = !!id && enabled()
    r.error = ''
    if (!r.busy) return
    try {
      const value = await read(source, id, cursor)
      if (token !== epoch) return
      if (value == null) {
        r.data = null
        r.error = '暂无数据'
        return
      }
      if ((value as any).vehicleId && (value as any).vehicleId !== id) throw Error('车辆数据不匹配')
      r.data = cursor && combine && r.data ? combine(r.data, value) : value
    } catch (e) {
      if (token === epoch) {
        r.data = cursor ? r.data : null
        r.error = e.message || '加载失败'
      }
    } finally {
      if (token === epoch) r.busy = false
    }
  }
  watch([() => activeVehicle.value?.id, deps], () => load(), { immediate: true, flush: 'sync' })
  // Reuse pagination when returning to a tab, but never across a vehicle or day change.
  watch(enabled, active => {
    if (active && !r.busy && r.data == null) void load()
  }, { flush: 'sync' })
  onScopeDispose(() => epoch++)
  return { r, refresh: () => load(), revalidate: () => load(undefined, true), load }
}
export function useList<T extends { id: string; vehicleId?: string }>(
  read: (api: Source, v: string, c?: string) => Promise<Page<T>>,
  enabled?: () => boolean,
) {
  const ctx = useResource<Page<T>>(
    async (api, v, c) => {
      const p = await read(api, v, c)
      if (!Array.isArray(p.items) || p.items.some((x) => !x.id || (x.vehicleId && x.vehicleId !== v)))
        throw Error('记录数据异常')
      return p
    },
    () => today.value,
    (a, b) => ({
      items: [...new Map([...a.items, ...b.items].map((x) => [x.id, x])).values()],
      nextCursor: b.nextCursor,
    }),
    enabled,
  )
  return {
    list: ctx.r,
    refreshList: ctx.revalidate,
    rows: computed(() => ctx.r.data?.items || []),
    more: () => {
      if (!ctx.r.busy) ctx.load(ctx.r.data?.nextCursor || undefined)
    },
  }
}
export const MAX_REPLAY = 8
export async function loadReplay(api: Source, v: string, ids: string[]) {
  if (!ids.length) throw Error('未选择行程')
  if (ids.length > MAX_REPLAY) throw Error('最多合并 8 段行程')
  const segments: (TripDetail & {points: DrivePoint[]})[] = []
  // Up to three pairs of requests at once, leaving room for other mobile requests.
  for (let start = 0; start < ids.length; start += 3) {
    const batch = await Promise.all(ids.slice(start,start+3).map(async id => {
      const [s, points] = await Promise.all([api.drive(v,id), api.track(v,id)])
      if (s.vehicleId !== v || s.id !== id || !Array.isArray(points)) throw Error('行程已失效')
      return { ...s, points }
    }))
    segments.push(...batch)
  }
  return segments.sort((a,b) => a.startTs - b.startTs)
}
export function useReplay() {
  return useResource(
    (api,v) => loadReplay(api, v, state.selectedDriveIds.slice()),
    () => state.selectedDriveIds,
  )
}
export function useCharge() {
  return useResource(
    async (api, v) => {
      const id = state.selectedChargeId
      if (!id) throw Error('未选择充电记录')
      const [s, samples] = await Promise.all([api.charge(v, id), api.curve(v, id)])
      if (s.vehicleId !== v || s.id !== id || !Array.isArray(samples)) throw Error('记录已失效')
      return { ...s, samples }
    },
    () => state.selectedChargeId,
  )
}
