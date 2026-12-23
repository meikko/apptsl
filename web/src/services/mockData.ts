import type {
  BatteryHealthPoint,
  ChargeSample,
  ChargingSession,
  DrivePoint,
  DriveRecord,
  MonthlyChargeSummary,
  OtaUpdateRecord,
  SocDistributionBin,
  SpeedEfficiencyBucket,
  TempEfficiencyPoint,
  VehicleProfile,
  VehicleScenarioId,
  VehicleSnapshot,
} from './types'

export const MOCK_VEHICLES: VehicleProfile[] = [
  {
    id: 'veh-m3h-black',
    nickname: '曜黑焕新 3',
    modelName: 'Model 3 焕新版 后轮驱动',
    modelCode: 'model3_highland',
    paintCode: 'solid_black',
    paintName: '星空黑',
    wheelName: '18" 光子轮毂',
    vinMasked: 'LRW3E7FA9RC***821',
    batteryCapacityKwh: 60.0,
    ratedRangeNewKm: 438,
    plateMasked: '沪A·D***88',
  },
  {
    id: 'veh-my-blue',
    nickname: '深海蓝 Y',
    modelName: 'Model Y 长续航全轮驱动',
    modelCode: 'modely',
    paintCode: 'deep_blue',
    paintName: '深海蓝',
    wheelName: '19" 双子星轮毂',
    vinMasked: 'LRWYGDEF2PC***309',
    batteryCapacityKwh: 78.4,
    ratedRangeNewKm: 545,
    plateMasked: '沪A·F***16',
  },
]

export const MOCK_OTA_UPDATES: OtaUpdateRecord[] = [
  {
    id: 'ota-6',
    version: '2026.44.25',
    installedAt: '2026-12-18 03:12',
    odometerKm: 28190,
    daysOnPrevious: 27,
    category: 'major',
    highlights: ['冬季假日大版本', '能量曲线可视化优化', '高速匝道跟车更平顺'],
  },
  {
    id: 'ota-5',
    version: '2026.38.9',
    installedAt: '2026-11-21 02:45',
    odometerKm: 26640,
    daysOnPrevious: 24,
    category: 'feature',
    highlights: ['哨兵低功耗策略升级', '电池低温预热效率提升', '导航车道引导增强'],
  },
  {
    id: 'ota-4',
    version: '2026.32.6',
    installedAt: '2026-10-28 04:05',
    odometerKm: 24820,
    daysOnPrevious: 31,
    category: 'feature',
    highlights: ['自动泊车高精度构图', '充电站实时空闲桩显示'],
  },
  {
    id: 'ota-3',
    version: '2026.26.7',
    installedAt: '2026-09-27 01:58',
    odometerKm: 22910,
    daysOnPrevious: 29,
    category: 'major',
    highlights: ['夏季 UI 玻璃层次改版', '预约充电谷电时段优化'],
  },
  {
    id: 'ota-2',
    version: '2026.20.9',
    installedAt: '2026-08-29 03:20',
    odometerKm: 20450,
    daysOnPrevious: 35,
    category: 'fix',
    highlights: ['高温座舱过热保护细节修复', '蓝牙钥匙稳定性优化'],
  },
  {
    id: 'ota-1',
    version: '2026.14.8',
    installedAt: '2026-07-25 02:14',
    odometerKm: 18120,
    daysOnPrevious: 42,
    category: 'major',
    highlights: ['全屏停车 3D 视效', '动能回收滑行脚感调校'],
  },
]

export function buildVehicleSnapshot(
  vehicle: VehicleProfile,
  scenario: VehicleScenarioId,
): VehicleSnapshot {
  const isModelY = vehicle.modelCode === 'modely'
  const odo = isModelY ? 41820 : 28460
  const baseRangeFactor = isModelY ? 5.2 : 4.22

  const common: VehicleSnapshot = {
    vehicleId: vehicle.id,
    state: 'parked',
    stateLabel: '已停放',
    batteryLevel: 78,
    usableBatteryLevel: 77,
    ratedRangeKm: Math.round(78 * baseRangeFactor),
    estRangeKm: Math.round(78 * baseRangeFactor * 0.92),
    chargeLimitSoc: 80,
    isCharging: false,
    chargeType: null,
    chargePowerKw: null,
    chargerVoltageV: null,
    chargerCurrentA: null,
    chargerPhases: null,
    timeToFullMin: null,
    chargeAddedKwh: null,
    speedKmh: 0,
    powerKw: 0,
    shiftState: 'P',
    insideTempC: 19.5,
    outsideTempC: 11.2,
    climateOn: false,
    batteryHeaterOn: false,
    locked: true,
    sentryMode: true,
    doorsOpen: false,
    frunkOpen: false,
    trunkOpen: false,
    windowsOpen: false,
    chargePortOpen: false,
    odometerKm: odo,
    softwareVersion: '2026.44.25',
    locationName: '上海市浦东新区 · 地下车库 B2',
    tpms: {
      fl: 2.9,
      fr: 2.9,
      rl: 2.85,
      rr: 2.9,
      updatedAt: '今天 18:42 行驶结束采样',
    },
    collectedAt: '2026-12-23T21:18:00',
    dataStatus: 'ok',
    isMock: true,
    todayDistanceKm: 42.6,
    todayEfficiencyWhKm: 134,
  }

  switch (scenario) {
    case 'parked':
      return common

    case 'driving':
      return {
        ...common,
        state: 'driving',
        stateLabel: '行驶中',
        batteryLevel: 64,
        usableBatteryLevel: 64,
        ratedRangeKm: Math.round(64 * baseRangeFactor),
        estRangeKm: Math.round(64 * baseRangeFactor * 0.9),
        speedKmh: 108,
        powerKw: 21.4,
        shiftState: 'D',
        insideTempC: 22.0,
        outsideTempC: 9.5,
        climateOn: true,
        sentryMode: false,
        locationName: 'G60 沪昆高速 · 嘉兴段西行',
        collectedAt: '2026-12-23T21:19:45',
        todayDistanceKm: 126.4,
        todayEfficiencyWhKm: 146,
      }

    case 'charging_dc':
      return {
        ...common,
        state: 'charging',
        stateLabel: '直流超充中',
        batteryLevel: 52,
        usableBatteryLevel: 52,
        ratedRangeKm: Math.round(52 * baseRangeFactor),
        estRangeKm: Math.round(52 * baseRangeFactor * 0.93),
        chargeLimitSoc: 90,
        isCharging: true,
        chargeType: 'DC',
        chargePowerKw: 148.6,
        chargerVoltageV: 382,
        chargerCurrentA: 389,
        chargerPhases: null,
        timeToFullMin: 18,
        chargeAddedKwh: 24.8,
        chargePortOpen: true,
        batteryHeaterOn: true,
        insideTempC: 21.5,
        climateOn: true,
        locationName: '嘉兴服务区 · Tesla V3 超级充电站',
        collectedAt: '2026-12-23T21:19:52',
      }

    case 'charging_ac':
      return {
        ...common,
        state: 'charging',
        stateLabel: '交流家充中',
        batteryLevel: 68,
        usableBatteryLevel: 68,
        ratedRangeKm: Math.round(68 * baseRangeFactor),
        estRangeKm: Math.round(68 * baseRangeFactor * 0.95),
        chargeLimitSoc: 90,
        isCharging: true,
        chargeType: 'AC',
        chargePowerKw: 7.0,
        chargerVoltageV: 226,
        chargerCurrentA: 31,
        chargerPhases: 1,
        timeToFullMin: 112,
        chargeAddedKwh: 16.2,
        chargePortOpen: true,
        sentryMode: false,
        locationName: '家 · 7kW 私人充电桩（谷电时段）',
        collectedAt: '2026-12-23T22:15:10',
      }

    case 'asleep':
      return {
        ...common,
        state: 'asleep',
        stateLabel: '深度休眠',
        batteryLevel: 76,
        usableBatteryLevel: 75,
        ratedRangeKm: Math.round(76 * baseRangeFactor),
        estRangeKm: Math.round(76 * baseRangeFactor * 0.92),
        sentryMode: false,
        insideTempC: 14.0,
        outsideTempC: 8.4,
        collectedAt: '2026-12-23T17:40:00',
        dataStatus: 'stale_cache',
      }

    case 'network_error':
      return {
        ...common,
        state: 'offline',
        stateLabel: '刷新失败',
        batteryLevel: null,
        usableBatteryLevel: null,
        ratedRangeKm: null,
        estRangeKm: null,
        insideTempC: null,
        outsideTempC: null,
        odometerKm: odo,
        tpms: { fl: null, fr: null, rl: null, rr: null, updatedAt: '暂无最新采样' },
        collectedAt: '2026-12-23T15:05:00',
        dataStatus: 'network_error',
        errorMessage: '网络连接超时，无法获取实时车况，未知电量不会按 0% 显示。',
      }

    case 'no_data':
      return {
        ...common,
        state: 'offline',
        stateLabel: '尚未获取数据',
        batteryLevel: null,
        usableBatteryLevel: null,
        ratedRangeKm: null,
        estRangeKm: null,
        chargeLimitSoc: null,
        insideTempC: null,
        outsideTempC: null,
        odometerKm: null,
        locationName: '等待首次车辆数据同步',
        tpms: { fl: null, fr: null, rl: null, rr: null, updatedAt: '尚未采集' },
        collectedAt: null,
        dataStatus: 'no_data',
        errorMessage: '当前车辆尚无缓存快照，请完成授权或等待首次上报。',
      }
  }
}

/**
 * Generates realistic interpolated WGS-84 GPS track points along a series of control waypoints.
 */
function buildRoutePoints(
  anchors: Array<[number, number, number, number]>, // [lat, lng, targetSpeedKmh, elevationM]
  startTs: number,
  durationMin: number,
  startBattery: number,
  endBattery: number,
  samplesPerLeg = 14,
): DrivePoint[] {
  const pts: DrivePoint[] = []
  const totalSteps = (anchors.length - 1) * samplesPerLeg
  const durationMs = durationMin * 60000

  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i]
    const b = anchors[i + 1]
    const steps = i === anchors.length - 2 ? samplesPerLeg : samplesPerLeg
    for (let s = 0; s < steps; s++) {
      if (i > 0 && s === 0) continue
      const t = s / steps
      const globalIdx = i * samplesPerLeg + s
      const progress = Math.min(1, globalIdx / totalSteps)
      // Gentle sinusoidal road curvature & speed variation
      const curve = Math.sin(t * Math.PI) * 0.0042 * (i % 2 === 0 ? 1 : -1)
      const lat = a[0] + (b[0] - a[0]) * t + curve * 0.45
      const lng = a[1] + (b[1] - a[1]) * t + curve
      const baseSpeed = a[2] + (b[2] - a[2]) * t
      const jitter = Math.sin(globalIdx * 0.9) * 7 + Math.cos(globalIdx * 0.45) * 4
      const speedKmh = Math.max(
        0,
        Math.round(
          globalIdx === 0 || globalIdx >= totalSteps - 1 ? 8 : Math.max(10, baseSpeed + jitter),
        ),
      )
      const elev = Math.round(a[3] + (b[3] - a[3]) * t + Math.sin(globalIdx * 0.6) * 5)
      const prevSpeed = pts.length > 0 ? pts[pts.length - 1].speedKmh : speedKmh
      const accel = speedKmh - prevSpeed
      const aeroPower = (speedKmh / 100) * (speedKmh / 100) * 16.5 + 1.8
      const powerKw = Number(
        Math.max(-38, Math.min(95, aeroPower + accel * 2.4 + Math.sin(globalIdx * 0.8) * 3)).toFixed(1),
      )
      const batteryLevel = Number(
        (startBattery + (endBattery - startBattery) * progress).toFixed(1),
      )
      pts.push({
        ts: Math.round(startTs + durationMs * progress),
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        speedKmh,
        powerKw,
        batteryLevel,
        elevationM: elev,
      })
    }
  }
  // Ensure final anchor included
  const lastA = anchors[anchors.length - 1]
  pts.push({
    ts: startTs + durationMs,
    lat: lastA[0],
    lng: lastA[1],
    speedKmh: 0,
    powerKw: 0.4,
    batteryLevel: endBattery,
    elevationM: lastA[3],
  })
  return pts
}

/**
 * Generates realistic DC Supercharger or AC Home charging curves.
 */
function buildChargeSamples(
  chargeType: 'AC' | 'DC',
  startTs: number,
  durationMin: number,
  startSoc: number,
  endSoc: number,
  peakKw: number,
  pointsCount = 48,
): ChargeSample[] {
  const samples: ChargeSample[] = []
  let soc = startSoc
  for (let i = 0; i <= pointsCount; i++) {
    const ratio = i / pointsCount
    const elapsedMin = Number((durationMin * ratio).toFixed(1))
    const ts = Math.round(startTs + elapsedMin * 60000)

    let powerKw: number
    let voltageV: number
    let currentA: number
    let batteryTempC: number
    let heaterActive: boolean

    if (chargeType === 'DC') {
      // Realistic Tesla V3 DC curve: ramp quickly -> plateau -> smooth exponential taper
      const currentSoc = startSoc + (endSoc - startSoc) * Math.pow(ratio, 0.82)
      soc = Number(Math.min(endSoc, currentSoc).toFixed(1))
      if (ratio < 0.08) {
        powerKw = peakKw * (0.45 + (ratio / 0.08) * 0.55)
      } else if (soc < 38) {
        powerKw = peakKw * (0.98 - (soc - startSoc) * 0.003)
      } else {
        const taper = Math.max(0.14, Math.exp(-((soc - 36) / 39)))
        powerKw = peakKw * taper
      }
      powerKw = Number(Math.max(12, powerKw + Math.sin(i * 0.7) * 1.6).toFixed(1))
      voltageV = Number((352 + (soc / 100) * 52 + Math.sin(i * 0.4) * 1.2).toFixed(1))
      currentA = Number(((powerKw * 1000) / voltageV).toFixed(0))
      batteryTempC = Number((26 + Math.min(22, ratio * 24) - Math.max(0, ratio - 0.75) * 6).toFixed(1))
      heaterActive = ratio < 0.16
    } else {
      // Realistic Home 7kW AC single-phase 220V/32A curve with end balancing taper
      soc = Number((startSoc + (endSoc - startSoc) * ratio).toFixed(1))
      const tailFactor = ratio > 0.94 ? 1 - ((ratio - 0.94) / 0.06) * 0.52 : 1
      voltageV = Number((225.5 + Math.sin(i * 0.5) * 2.2).toFixed(1))
      currentA = Number((31.2 * tailFactor).toFixed(1))
      powerKw = Number(((voltageV * currentA) / 1000).toFixed(2))
      batteryTempC = Number((14 + ratio * 7.5).toFixed(1))
      heaterActive = ratio < 0.08
    }

    const chargeRateKmh = Math.round(powerKw * 6.8)
    samples.push({
      ts,
      elapsedMin,
      soc,
      powerKw,
      voltageV,
      currentA,
      batteryTempC,
      heaterActive,
      chargeRateKmh,
    })
  }
  return samples
}

// Timestamps anchored around Dec 20-23, 2026
const T_TRIP_1_START = new Date('2026-12-20T08:15:00+08:00').getTime()
const T_TRIP_1_END = new Date('2026-12-20T09:23:00+08:00').getTime()
const T_CHG_1_START = new Date('2026-12-20T09:26:00+08:00').getTime()
const T_CHG_1_END = new Date('2026-12-20T09:50:00+08:00').getTime()

const T_TRIP_2_START = new Date('2026-12-20T09:56:00+08:00').getTime()
const T_TRIP_2_END = new Date('2026-12-20T11:04:00+08:00').getTime()
const T_CHG_2_START = new Date('2026-12-20T11:12:00+08:00').getTime()
const T_CHG_2_END = new Date('2026-12-20T11:34:00+08:00').getTime()

const T_TRIP_3_START = new Date('2026-12-20T11:45:00+08:00').getTime()
const T_TRIP_3_END = new Date('2026-12-20T13:18:00+08:00').getTime()

const T_COMMUTE_1_START = new Date('2026-12-22T08:25:00+08:00').getTime()
const T_COMMUTE_1_END = new Date('2026-12-22T09:04:00+08:00').getTime()
const T_COMMUTE_2_START = new Date('2026-12-22T18:35:00+08:00').getTime()
const T_COMMUTE_2_END = new Date('2026-12-22T19:21:00+08:00').getTime()

const T_HOME_CHG_START = new Date('2026-12-22T22:02:00+08:00').getTime()
const T_HOME_CHG_END = new Date('2026-12-23T03:28:00+08:00').getTime()

const T_MALL_CHG_START = new Date('2026-12-16T19:10:00+08:00').getTime()
const T_MALL_CHG_END = new Date('2026-12-16T19:46:00+08:00').getTime()

const T_HOME_CHG_2_START = new Date('2026-12-12T22:05:00+08:00').getTime()
const T_HOME_CHG_2_END = new Date('2026-12-13T04:15:00+08:00').getTime()

export const MOCK_DRIVES: DriveRecord[] = [
  {
    id: 'drv-commute-2',
    vehicleId: 'veh-m3h-black',
    title: '张江科学城 → 陆家嘴家',
    startedAt: '2026-12-22 18:35',
    endedAt: '2026-12-22 19:21',
    startTs: T_COMMUTE_2_START,
    endTs: T_COMMUTE_2_END,
    startAddress: '浦东新区张江高科园区',
    endAddress: '浦东新区世纪大道住宅区',
    startGeofence: '公司',
    endGeofence: '家',
    distanceKm: 19.4,
    durationMin: 46,
    startBattery: 61,
    endBattery: 56,
    energyUsedKwh: 2.8,
    efficiencyWhKm: 144,
    avgSpeedKmh: 25.3,
    maxSpeedKmh: 76,
    ascentM: 34,
    descentM: 31,
    outsideTempC: 9.2,
    tags: ['晚高峰通勤'],
    points: buildRoutePoints(
      [
        [31.2035, 121.6022, 18, 6],
        [31.2098, 121.5844, 34, 9],
        [31.2165, 121.5612, 68, 14],
        [31.2248, 121.5420, 26, 11],
        [31.2312, 121.5255, 22, 8],
        [31.2368, 121.5095, 16, 7],
      ],
      T_COMMUTE_2_START,
      46,
      61,
      56,
      10,
    ),
  },
  {
    id: 'drv-commute-1',
    vehicleId: 'veh-m3h-black',
    title: '陆家嘴家 → 张江科学城',
    startedAt: '2026-12-22 08:25',
    endedAt: '2026-12-22 09:04',
    startTs: T_COMMUTE_1_START,
    endTs: T_COMMUTE_1_END,
    startAddress: '浦东新区世纪大道住宅区',
    endAddress: '浦东新区张江高科园区',
    startGeofence: '家',
    endGeofence: '公司',
    distanceKm: 18.8,
    durationMin: 39,
    startBattery: 67,
    endBattery: 62,
    energyUsedKwh: 2.6,
    efficiencyWhKm: 138,
    avgSpeedKmh: 28.9,
    maxSpeedKmh: 82,
    ascentM: 29,
    descentM: 32,
    outsideTempC: 8.5,
    tags: ['早高峰通勤'],
    points: buildRoutePoints(
      [
        [31.2368, 121.5095, 22, 7],
        [31.2305, 121.5290, 42, 11],
        [31.2210, 121.5528, 76, 15],
        [31.2115, 121.5790, 52, 10],
        [31.2035, 121.6022, 18, 6],
      ],
      T_COMMUTE_1_START,
      39,
      67,
      62,
      10,
    ),
  },
  // 3-Leg Yangtze River Delta Road Trip (ideal for Multi-Drive Virtual Merge demo!)
  {
    id: 'drv-trip-3',
    vehicleId: 'veh-m3h-black',
    title: '杭州西湖超充 → 宁波东部新城',
    startedAt: '2026-12-20 11:45',
    endedAt: '2026-12-20 13:18',
    startTs: T_TRIP_3_START,
    endTs: T_TRIP_3_END,
    startAddress: '杭州市上城区万象城超充',
    endAddress: '宁波市鄞州区东部新城',
    startGeofence: '杭州万象城超充',
    endGeofence: '宁波东部新城',
    distanceKm: 146.5,
    durationMin: 93,
    startBattery: 84,
    endBattery: 45,
    energyUsedKwh: 22.8,
    efficiencyWhKm: 156,
    avgSpeedKmh: 94.5,
    maxSpeedKmh: 126,
    ascentM: 286,
    descentM: 294,
    outsideTempC: 11.4,
    tags: ['高速长途', '杭甬高速'],
    points: buildRoutePoints(
      [
        [30.2518, 120.2145, 36, 18],
        [30.2280, 120.3650, 88, 28],
        [30.1510, 120.5420, 118, 62],
        [30.0680, 120.7640, 122, 115],
        [30.0150, 121.0280, 114, 148],
        [29.9680, 121.2850, 119, 86],
        [29.9140, 121.4820, 74, 24],
        [29.8732, 121.6225, 28, 9],
      ],
      T_TRIP_3_START,
      93,
      84,
      45,
      14,
    ),
  },
  {
    id: 'drv-trip-2',
    vehicleId: 'veh-m3h-black',
    title: '嘉兴服务区超充 → 杭州万象城',
    startedAt: '2026-12-20 09:56',
    endedAt: '2026-12-20 11:04',
    startTs: T_TRIP_2_START,
    endTs: T_TRIP_2_END,
    startAddress: 'G60 沪昆高速嘉兴服务区',
    endAddress: '杭州市上城区万象城超充',
    startGeofence: '嘉兴服务区超充',
    endGeofence: '杭州万象城超充',
    distanceKm: 88.2,
    durationMin: 68,
    startBattery: 82,
    endBattery: 59,
    energyUsedKwh: 13.4,
    efficiencyWhKm: 152,
    avgSpeedKmh: 77.8,
    maxSpeedKmh: 121,
    ascentM: 122,
    descentM: 112,
    outsideTempC: 10.6,
    tags: ['高速长途', 'G60 沪昆'],
    points: buildRoutePoints(
      [
        [30.7580, 120.8050, 46, 12],
        [30.6340, 120.6680, 116, 16],
        [30.5120, 120.5140, 119, 24],
        [30.3980, 120.3820, 108, 36],
        [30.3120, 120.2850, 62, 26],
        [30.2518, 120.2145, 24, 18],
      ],
      T_TRIP_2_START,
      68,
      82,
      59,
      14,
    ),
  },
  {
    id: 'drv-trip-1',
    vehicleId: 'veh-m3h-black',
    title: '上海陆家嘴 → 嘉兴服务区超充',
    startedAt: '2026-12-20 08:15',
    endedAt: '2026-12-20 09:23',
    startTs: T_TRIP_1_START,
    endTs: T_TRIP_1_END,
    startAddress: '浦东新区世纪大道住宅区',
    endAddress: 'G60 沪昆高速嘉兴服务区',
    startGeofence: '家',
    endGeofence: '嘉兴服务区超充',
    distanceKm: 92.6,
    durationMin: 68,
    startBattery: 64,
    endBattery: 38,
    energyUsedKwh: 14.9,
    efficiencyWhKm: 161,
    avgSpeedKmh: 81.7,
    maxSpeedKmh: 124,
    ascentM: 94,
    descentM: 88,
    outsideTempC: 8.8,
    tags: ['高速长途', 'G60 沪昆'],
    points: buildRoutePoints(
      [
        [31.2368, 121.5095, 24, 7],
        [31.1860, 121.4020, 58, 11],
        [31.1120, 121.2580, 96, 14],
        [31.0150, 121.1180, 121, 16],
        [30.8920, 120.9640, 118, 14],
        [30.7580, 120.8050, 38, 12],
      ],
      T_TRIP_1_START,
      68,
      64,
      38,
      14,
    ),
  },
]

export const MOCK_CHARGING_SESSIONS: ChargingSession[] = [
  {
    id: 'chg-home-1',
    vehicleId: 'veh-m3h-black',
    chargeType: 'AC',
    locationName: '家 · 7kW 私人充电桩',
    address: '上海市浦东新区地下车库 B2',
    geofenceTag: '家充',
    lat: 31.2368,
    lng: 121.5095,
    startedAt: '2026-12-22 22:02',
    endedAt: '2026-12-23 03:28',
    startTs: T_HOME_CHG_START,
    endTs: T_HOME_CHG_END,
    durationMin: 326,
    startBattery: 32,
    endBattery: 90,
    energyAddedKwh: 34.6,
    energyUsedKwh: 37.5,
    efficiencyPct: 92.3,
    peakPowerKw: 7.1,
    avgPowerKw: 6.4,
    avgVoltageV: 226,
    maxCurrentA: 32,
    phases: 1,
    costCny: 12.38,
    unitPriceCny: 0.33,
    tariffLabel: '上海低谷电价',
    outsideTempC: 7.5,
    samples: buildChargeSamples('AC', T_HOME_CHG_START, 326, 32, 90, 7.1, 48),
  },
  {
    id: 'chg-trip-2',
    vehicleId: 'veh-m3h-black',
    chargeType: 'DC',
    locationName: '杭州万象城 · Tesla V3 超充',
    address: '杭州市上城区富春路 701 号 B3',
    geofenceTag: '特斯拉超充',
    lat: 30.2518,
    lng: 120.2145,
    startedAt: '2026-12-20 11:12',
    endedAt: '2026-12-20 11:34',
    startTs: T_CHG_2_START,
    endTs: T_CHG_2_END,
    durationMin: 22,
    startBattery: 59,
    endBattery: 84,
    energyAddedKwh: 15.2,
    energyUsedKwh: 16.4,
    efficiencyPct: 92.7,
    peakPowerKw: 118.4,
    avgPowerKw: 41.5,
    avgVoltageV: 389,
    maxCurrentA: 312,
    phases: null,
    costCny: 26.24,
    unitPriceCny: 1.6,
    tariffLabel: '平峰超充',
    outsideTempC: 11.2,
    samples: buildChargeSamples('DC', T_CHG_2_START, 22, 59, 84, 118.4, 40),
  },
  {
    id: 'chg-trip-1',
    vehicleId: 'veh-m3h-black',
    chargeType: 'DC',
    locationName: '嘉兴服务区 · Tesla V3 超充',
    address: 'G60 沪昆高速嘉兴服务区（杭州方向）',
    geofenceTag: '特斯拉超充',
    lat: 30.758,
    lng: 120.805,
    startedAt: '2026-12-20 09:26',
    endedAt: '2026-12-20 09:50',
    startTs: T_CHG_1_START,
    endTs: T_CHG_1_END,
    durationMin: 24,
    startBattery: 38,
    endBattery: 82,
    energyAddedKwh: 26.8,
    energyUsedKwh: 29.1,
    efficiencyPct: 92.1,
    peakPowerKw: 172.8,
    avgPowerKw: 67.0,
    avgVoltageV: 378,
    maxCurrentA: 468,
    phases: null,
    costCny: 49.47,
    unitPriceCny: 1.7,
    tariffLabel: '高速超充',
    outsideTempC: 9.6,
    samples: buildChargeSamples('DC', T_CHG_1_START, 24, 38, 82, 172.8, 48),
  },
  {
    id: 'chg-mall-1',
    vehicleId: 'veh-m3h-black',
    chargeType: 'DC',
    locationName: '前滩太古里 · 特来电 180kW 液冷快充',
    address: '上海市浦东新区东育路 500 弄',
    geofenceTag: '第三方快充',
    lat: 31.1522,
    lng: 121.4792,
    startedAt: '2026-12-16 19:10',
    endedAt: '2026-12-16 19:46',
    startTs: T_MALL_CHG_START,
    endTs: T_MALL_CHG_END,
    durationMin: 36,
    startBattery: 16,
    endBattery: 85,
    energyAddedKwh: 41.2,
    energyUsedKwh: 45.4,
    efficiencyPct: 90.7,
    peakPowerKw: 164.5,
    avgPowerKw: 68.6,
    avgVoltageV: 374,
    maxCurrentA: 446,
    phases: null,
    costCny: 54.48,
    unitPriceCny: 1.2,
    tariffLabel: '商圈优惠快充',
    outsideTempC: 10.4,
    samples: buildChargeSamples('DC', T_MALL_CHG_START, 36, 16, 85, 164.5, 52),
  },
  {
    id: 'chg-home-2',
    vehicleId: 'veh-m3h-black',
    chargeType: 'AC',
    locationName: '家 · 7kW 私人充电桩',
    address: '上海市浦东新区地下车库 B2',
    geofenceTag: '家充',
    lat: 31.2368,
    lng: 121.5095,
    startedAt: '2026-12-12 22:05',
    endedAt: '2026-12-13 04:15',
    startTs: T_HOME_CHG_2_START,
    endTs: T_HOME_CHG_2_END,
    durationMin: 370,
    startBattery: 22,
    endBattery: 95,
    energyAddedKwh: 43.4,
    energyUsedKwh: 47.0,
    efficiencyPct: 92.3,
    peakPowerKw: 7.0,
    avgPowerKw: 7.0,
    avgVoltageV: 225,
    maxCurrentA: 31,
    phases: 1,
    costCny: 15.51,
    unitPriceCny: 0.33,
    tariffLabel: '上海低谷电价',
    outsideTempC: 12.0,
    samples: buildChargeSamples('AC', T_HOME_CHG_2_START, 370, 22, 95, 7.0, 48),
  },
]

export const MOCK_MONTHLY_CHARGING: MonthlyChargeSummary[] = [
  { month: '07月', homeAcKwh: 218, superchargerDcKwh: 64, thirdPartyDcKwh: 32, totalCostCny: 215 },
  { month: '08月', homeAcKwh: 245, superchargerDcKwh: 96, thirdPartyDcKwh: 48, totalCostCny: 298 },
  { month: '09月', homeAcKwh: 196, superchargerDcKwh: 42, thirdPartyDcKwh: 26, totalCostCny: 168 },
  { month: '10月', homeAcKwh: 204, superchargerDcKwh: 168, thirdPartyDcKwh: 54, totalCostCny: 418 },
  { month: '11月', homeAcKwh: 226, superchargerDcKwh: 58, thirdPartyDcKwh: 38, totalCostCny: 218 },
  { month: '12月', homeAcKwh: 254, superchargerDcKwh: 112, thirdPartyDcKwh: 62, totalCostCny: 342 },
]

export const MOCK_BATTERY_HEALTH: BatteryHealthPoint[] = [
  { date: '2025-07', odometerKm: 2400, usableCapacityKwh: 59.8, maxRangeKm: 437, degradationPct: 0.3 },
  { date: '2025-09', odometerKm: 6100, usableCapacityKwh: 59.4, maxRangeKm: 434, degradationPct: 1.0 },
  { date: '2025-11', odometerKm: 9800, usableCapacityKwh: 59.0, maxRangeKm: 431, degradationPct: 1.7 },
  { date: '2026-01', odometerKm: 12900, usableCapacityKwh: 58.6, maxRangeKm: 428, degradationPct: 2.3 },
  { date: '2026-03', odometerKm: 15800, usableCapacityKwh: 58.5, maxRangeKm: 427, degradationPct: 2.5 },
  { date: '2026-05', odometerKm: 18400, usableCapacityKwh: 58.3, maxRangeKm: 426, degradationPct: 2.8 },
  { date: '2026-07', odometerKm: 21100, usableCapacityKwh: 58.1, maxRangeKm: 424, degradationPct: 3.2 },
  { date: '2026-09', odometerKm: 24200, usableCapacityKwh: 58.0, maxRangeKm: 423, degradationPct: 3.3 },
  { date: '2026-11', odometerKm: 26700, usableCapacityKwh: 57.9, maxRangeKm: 422, degradationPct: 3.5 },
  { date: '2026-12', odometerKm: 28460, usableCapacityKwh: 57.8, maxRangeKm: 421, degradationPct: 3.7 },
]

export const MOCK_SOC_DISTRIBUTION: SocDistributionBin[] = [
  { range: '0-20%', percent: 6, isHealthy: false },
  { range: '20-40%', percent: 18, isHealthy: true },
  { range: '40-60%', percent: 31, isHealthy: true },
  { range: '60-80%', percent: 34, isHealthy: true },
  { range: '80-100%', percent: 11, isHealthy: false },
]

export const MOCK_TEMP_EFFICIENCY: TempEfficiencyPoint[] = [
  { tempC: -2, whPerKm: 186, rangeRatioPct: 72, sampleDrives: 9 },
  { tempC: 3, whPerKm: 168, rangeRatioPct: 79, sampleDrives: 16 },
  { tempC: 8, whPerKm: 152, rangeRatioPct: 86, sampleDrives: 28 },
  { tempC: 14, whPerKm: 136, rangeRatioPct: 95, sampleDrives: 39 },
  { tempC: 20, whPerKm: 124, rangeRatioPct: 102, sampleDrives: 52 },
  { tempC: 25, whPerKm: 127, rangeRatioPct: 100, sampleDrives: 46 },
  { tempC: 31, whPerKm: 139, rangeRatioPct: 92, sampleDrives: 31 },
  { tempC: 37, whPerKm: 154, rangeRatioPct: 84, sampleDrives: 14 },
]

export const MOCK_SPEED_EFFICIENCY: SpeedEfficiencyBucket[] = [
  { label: '0-60 km/h', whPerKm: 126, distanceKm: 6420, sharePct: 24 },
  { label: '60-90 km/h', whPerKm: 131, distanceKm: 9850, sharePct: 36 },
  { label: '90-110 km/h', whPerKm: 149, distanceKm: 7320, sharePct: 27 },
  { label: '110+ km/h', whPerKm: 174, distanceKm: 3580, sharePct: 13 },
]
