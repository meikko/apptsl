import { computed, reactive } from 'vue'
import {
  buildVehicleSnapshot,
  MOCK_BATTERY_HEALTH,
  MOCK_CHARGING_SESSIONS,
  MOCK_DRIVES,
  MOCK_MONTHLY_CHARGING,
  MOCK_OTA_UPDATES,
  MOCK_SOC_DISTRIBUTION,
  MOCK_SPEED_EFFICIENCY,
  MOCK_TEMP_EFFICIENCY,
  MOCK_VEHICLES,
} from './mockData'
import type { PaintCode, VehicleScenarioId } from './types'

const STORAGE_KEY = 'apptsl-ui-state-v1'

interface PersistedState {
  loggedIn: boolean
  isMockMode: boolean
  userName: string
  teslaAuthorized: boolean
  activeVehicleId: string
  paintOverride: PaintCode | null
  scenario: VehicleScenarioId
  privacyMode: boolean
  selectedDriveIds: string[]
  selectedChargeId: string
}

function loadInitial(): PersistedState {
  const defaults: PersistedState = {
    loggedIn: true,
    isMockMode: true,
    userName: 'Leiko 车主',
    teslaAuthorized: false,
    activeVehicleId: MOCK_VEHICLES[0].id,
    paintOverride: null,
    scenario: 'parked',
    privacyMode: false,
    selectedDriveIds: ['drv-trip-1', 'drv-trip-2', 'drv-trip-3'],
    selectedChargeId: 'chg-trip-1',
  }
  try {
    const raw = uni.getStorageSync(STORAGE_KEY)
    if (raw && typeof raw === 'string') {
      return { ...defaults, ...JSON.parse(raw) }
    }
    if (raw && typeof raw === 'object') {
      return { ...defaults, ...raw }
    }
  } catch {
    // ignore storage read error in SSR/test
  }
  return defaults
}

const state = reactive<PersistedState>(loadInitial())

function persist() {
  try {
    uni.setStorageSync(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // ignore storage write error
  }
}

export function useApptslStore() {
  const vehicles = MOCK_VEHICLES
  const activeVehicle = computed(
    () => vehicles.find((v) => v.id === state.activeVehicleId) || vehicles[0],
  )
  const vehicleSnapshot = computed(() =>
    buildVehicleSnapshot(activeVehicle.value, state.scenario),
  )

  function setVehicle(id: string) {
    state.activeVehicleId = id
    state.paintOverride = null
    persist()
  }

  function setPaintOverride(code: PaintCode | null) {
    state.paintOverride = code
    persist()
  }

  function setScenario(s: VehicleScenarioId) {
    state.scenario = s
    persist()
  }

  function togglePrivacy() {
    state.privacyMode = !state.privacyMode
    persist()
  }

  function loginDemo(name = 'Leiko 车主') {
    state.loggedIn = true
    state.isMockMode = true
    state.userName = name
    persist()
  }

  function loginAccount(account: string) {
    state.loggedIn = true
    state.isMockMode = true
    state.userName = account.trim() || 'Leiko 车主'
    persist()
  }

  function toggleTeslaAuth() {
    state.teslaAuthorized = !state.teslaAuthorized
    persist()
  }

  function logout() {
    state.loggedIn = false
    state.teslaAuthorized = false
    persist()
  }

  function setReplayDrives(ids: string[]) {
    state.selectedDriveIds = ids.length ? [...ids] : [MOCK_DRIVES[0].id]
    persist()
  }

  function setSelectedCharge(id: string) {
    state.selectedChargeId = id
    persist()
  }

  return {
    state,
    vehicles,
    activeVehicle,
    vehicleSnapshot,
    otaUpdates: MOCK_OTA_UPDATES,
    drives: MOCK_DRIVES,
    chargingSessions: MOCK_CHARGING_SESSIONS,
    monthlyCharging: MOCK_MONTHLY_CHARGING,
    batteryHealth: MOCK_BATTERY_HEALTH,
    socDistribution: MOCK_SOC_DISTRIBUTION,
    tempEfficiency: MOCK_TEMP_EFFICIENCY,
    speedEfficiency: MOCK_SPEED_EFFICIENCY,
    setVehicle,
    setPaintOverride,
    setScenario,
    togglePrivacy,
    loginDemo,
    loginAccount,
    toggleTeslaAuth,
    logout,
    setReplayDrives,
    setSelectedCharge,
  }
}
