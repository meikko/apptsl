export type VehicleStateKind = 'parked' | 'driving' | 'charging' | 'asleep' | 'offline'

export type VehicleScenarioId =
  | 'parked'
  | 'driving'
  | 'charging_dc'
  | 'charging_ac'
  | 'asleep'
  | 'offline'
  | 'network_error'
  | 'no_data'

export type VehicleModelCode = 'model3_highland' | 'modely' | 'model3' | 'models'

export type PaintCode =
  'solid_black' | 'pearl_white' | 'stealth_grey' | 'ultra_red' | 'deep_blue' | 'quicksilver'
  | 'matte_black' | 'glacier_blue' | 'cream_white'

export interface VehicleProfile {
  id: string
  nickname: string
  modelName: string
  modelCode: VehicleModelCode
  paintCode: PaintCode
  paintName: string
  wheelName: string
  vinMasked: string
  batteryCapacityKwh: number | null
}

export interface VehicleSnapshot {
  vehicleId: string
  state: VehicleStateKind | null
  collectedAt: number | null
  stale: boolean
  batteryLevel: number | null
  ratedRangeKm: number | null
  estRangeKm: number | null
  chargeLimitSoc: number | null
  chargeType: 'AC' | 'DC' | null
  chargePowerKw: number | null
  chargerVoltageV: number | null
  chargerCurrentA: number | null
  timeToFullMin: number | null
  chargeAddedKwh: number | null
  speedKmh: number | null
  powerKw: number | null
  shiftState: 'P' | 'D' | 'N' | 'R' | null
  insideTempC: number | null
  outsideTempC: number | null
  climateOn: boolean | null
  batteryHeaterOn: boolean | null
  locked: boolean | null
  sentryMode: boolean | null
  doorsOpen: boolean | null
  windowsOpen: boolean | null
  chargePortOpen: boolean | null
  odometerKm: number | null
  softwareVersion: string | null
  locationName: string | null
}
export interface Session {
  id: string
  vehicleId: string
  startTs: number
  endTs: number
  startBattery: number | null
  endBattery: number | null
}
export interface Drive extends Session {
  startAddress: string | null
  endAddress: string | null
  distanceKm: number | null
  energyUsedKwh: number | null
  maxSpeedKmh: number | null
  outsideTempC: number | null
}
export interface TripDetail extends Drive {
  nextDriveId?: string
  linkedChargeId?: string
}
export interface DrivePoint {
  ts: number
  lat: number | null
  lng: number | null
  speedKmh: number | null
  powerKw: number | null
  batteryLevel: number | null
  elevationM: number | null
  breakBefore?: boolean
}
export interface Charge extends Session {
  chargeType: 'AC' | 'DC' | null
  energyAddedKwh: number | null
}
export interface ChargeDetail extends Charge {
  peakPowerKw: number | null
  avgPowerKw: number | null
}
export interface Sample {
  ts: number
  soc: number | null
  powerKw: number | null
  voltageV: number | null
  currentA: number | null
  heaterActive: boolean | null
  breakBefore?: boolean
}
export interface DriveStats {
  distanceKm: number | null
  whKm: number | null
  maxSpeedKmh: number | null
  count: number
}
export interface Month {
  month: string
  count: number
  energyAddedKwh: number | null
  durationMin: number
}
export interface Analysis {
  health: { ts: number; odometerKm: number | null; capacityKwh: number | null; rangeKm: number | null }[]
  soc: { label: string; minutes: number }[]
  temperature: Bucket[]
  speed: Bucket[]
}
export interface Bucket {
  label: string
  whKm: number | null
  distanceKm: number | null
  count: number
}
export interface Page<T> {
  items: T[]
  nextCursor: string | null
}
export interface Source {
  vehicles(): Promise<VehicleProfile[]>
  snapshot(v: string, scenario: VehicleScenarioId): Promise<VehicleSnapshot | null>
  drives(v: string, cursor?: string): Promise<Page<Drive>>
  driveStats(v: string, days: 1 | 7): Promise<DriveStats>
  drive(v: string, id: string): Promise<TripDetail>
  track(v: string, id: string): Promise<DrivePoint[]>
  charges(v: string, cursor?: string): Promise<Page<Charge>>
  chargeStats(v: string): Promise<Month[]>
  charge(v: string, id: string): Promise<ChargeDetail>
  curve(v: string, id: string): Promise<Sample[]>
  analysis(v: string): Promise<Analysis>
}
