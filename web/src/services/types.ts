export type VehicleStateKind = 'parked' | 'driving' | 'charging' | 'asleep' | 'offline'

export type VehicleScenarioId =
  | 'parked'
  | 'driving'
  | 'charging_dc'
  | 'charging_ac'
  | 'asleep'
  | 'network_error'
  | 'no_data'

export type VehicleModelCode = 'model3_highland' | 'modely' | 'model3' | 'models'

export type PaintCode =
  | 'solid_black'
  | 'pearl_white'
  | 'stealth_grey'
  | 'ultra_red'
  | 'deep_blue'
  | 'quicksilver'

export interface VehicleProfile {
  id: string
  nickname: string
  modelName: string
  modelCode: VehicleModelCode
  paintCode: PaintCode
  paintName: string
  wheelName: string
  vinMasked: string
  batteryCapacityKwh: number
  ratedRangeNewKm: number
  plateMasked: string
}

export interface TpmsReading {
  fl: number | null
  fr: number | null
  rl: number | null
  rr: number | null
  updatedAt: string
}

export interface VehicleSnapshot {
  vehicleId: string
  state: VehicleStateKind
  stateLabel: string
  batteryLevel: number | null
  usableBatteryLevel: number | null
  ratedRangeKm: number | null
  estRangeKm: number | null
  chargeLimitSoc: number | null
  isCharging: boolean
  chargeType: 'AC' | 'DC' | null
  chargePowerKw: number | null
  chargerVoltageV: number | null
  chargerCurrentA: number | null
  chargerPhases: number | null
  timeToFullMin: number | null
  chargeAddedKwh: number | null
  speedKmh: number | null
  powerKw: number | null
  shiftState: 'P' | 'D' | 'R' | 'N' | null
  insideTempC: number | null
  outsideTempC: number | null
  climateOn: boolean
  batteryHeaterOn: boolean
  locked: boolean
  sentryMode: boolean
  doorsOpen: boolean
  frunkOpen: boolean
  trunkOpen: boolean
  windowsOpen: boolean
  chargePortOpen: boolean
  odometerKm: number | null
  softwareVersion: string
  locationName: string
  tpms: TpmsReading
  collectedAt: string | null
  dataStatus: 'ok' | 'stale_cache' | 'network_error' | 'no_data'
  errorMessage?: string
  isMock: boolean
  todayDistanceKm: number
  todayEfficiencyWhKm: number
}

export interface OtaUpdateRecord {
  id: string
  version: string
  installedAt: string
  odometerKm: number
  daysOnPrevious: number
  category: 'major' | 'feature' | 'fix'
  highlights: string[]
}

export interface DrivePoint {
  ts: number
  lat: number // WGS-84
  lng: number // WGS-84
  speedKmh: number
  powerKw: number
  batteryLevel: number
  elevationM: number
}

export interface DriveRecord {
  id: string
  vehicleId: string
  title: string
  startedAt: string
  endedAt: string
  startTs: number
  endTs: number
  startAddress: string
  endAddress: string
  startGeofence?: string
  endGeofence?: string
  distanceKm: number
  durationMin: number
  startBattery: number
  endBattery: number
  energyUsedKwh: number
  efficiencyWhKm: number
  avgSpeedKmh: number
  maxSpeedKmh: number
  ascentM: number
  descentM: number
  outsideTempC: number
  tags: string[]
  points: DrivePoint[]
}

export interface ChargeSample {
  ts: number
  elapsedMin: number
  soc: number
  powerKw: number
  voltageV: number
  currentA: number
  batteryTempC: number
  heaterActive: boolean
  chargeRateKmh: number
}

export interface ChargingSession {
  id: string
  vehicleId: string
  chargeType: 'AC' | 'DC'
  locationName: string
  address: string
  geofenceTag: '家充' | '特斯拉超充' | '第三方快充' | '目的地充'
  lat: number // WGS-84
  lng: number // WGS-84
  startedAt: string
  endedAt: string
  startTs: number
  endTs: number
  durationMin: number
  startBattery: number
  endBattery: number
  energyAddedKwh: number
  energyUsedKwh: number
  efficiencyPct: number
  peakPowerKw: number
  avgPowerKw: number
  avgVoltageV: number
  maxCurrentA: number
  phases: number | null // AC only
  costCny: number
  unitPriceCny: number
  tariffLabel: string
  outsideTempC: number
  samples: ChargeSample[]
}

export interface MonthlyChargeSummary {
  month: string
  homeAcKwh: number
  superchargerDcKwh: number
  thirdPartyDcKwh: number
  totalCostCny: number
}

export interface BatteryHealthPoint {
  date: string
  odometerKm: number
  usableCapacityKwh: number
  maxRangeKm: number
  degradationPct: number
}

export interface SocDistributionBin {
  range: string
  percent: number
  isHealthy: boolean
}

export interface TempEfficiencyPoint {
  tempC: number
  whPerKm: number
  rangeRatioPct: number
  sampleDrives: number
}

export interface SpeedEfficiencyBucket {
  label: string
  whPerKm: number
  distanceKm: number
  sharePct: number
}
