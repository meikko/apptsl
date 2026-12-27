import { driveReport, drivesInWindow, habits } from './insights'
import type {
  Source,
  VehicleProfile,
  Drive,
  Charge,
  Sample,
  DrivePoint,
  Page,
  VehicleStateKind, VehicleScenarioId, VehicleSnapshot,
} from './types'
import { DAY, dayStart, minutes } from '../utils/format'
import { monthly, driveStats, totals, speedBuckets } from './stats'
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
  },
]

const min = 60000
function page<T>(rows: T[], cursor = '0'): Page<T> {
  const offset = Number(cursor),
    end = offset + 10
  return { items: rows.slice(offset, end), nextCursor: end < rows.length ? String(end) : null }
}
function lookup<T extends { id: string }>(items: T[], id: string) {
  const item = items.find((x) => x.id === id)
  if (!item) throw Error('记录不存在或已失效')
  return item
}
const round = (n: number) => Math.round(n * 100) / 100
const places = ['陆家嘴', '张江科学城', '嘉兴南站', '杭州钱江新城', '宁波东部新城']
const coords = [
  [31.24, 121.5],
  [31.2, 121.61],
  [30.69, 120.79],
  [30.24, 120.2],
  [29.86, 121.61],
]
// Synthetic routes and measurements, always generated from the same session.
function points(s: Drive): DrivePoint[] {
  const [a, b] = coords[places.indexOf(s.startAddress)],
    [c, d] = coords[places.indexOf(s.endAddress)]
  // Match both the peak and the integral by solving for a speed envelope.
  const mean = (s.distanceKm * 60) / minutes(s)
  const wave = Array.from({ length: 121 }, (_, i) =>
    i % 24 === 0 ? 0 : Math.abs(Math.sin((i * Math.PI) / 24)),
  )
  let low = 0,
    high = 32
  for (let step = 0; step < 32; step++) {
    const p = (low + high) / 2
    if ((wave.reduce((n, v) => n + v ** p, 0) * s.maxSpeedKmh) / 120 > mean) low = p
    else high = p
  }
  let km = 0,
    kwh = 0,
    prevSpeed = 0,
    prevPower = 0
  return wave.map((value, i) => {
    const t = i / 120,
      speedKmh = round(s.maxSpeedKmh * value ** high)
    const powerKw = round((speedKmh * s.energyUsedKwh) / s.distanceKm + 7 * Math.sin(20 * t * Math.PI))
    km += (((prevSpeed + speedKmh) / 2) * minutes(s)) / 7200
    kwh += (((prevPower + powerKw) / 2) * minutes(s)) / 7200
    prevSpeed = speedKmh
    prevPower = powerKw
    const f = Math.min(1, km / s.distanceKm)
    return {
      ts: Math.round(s.startTs + t * (s.endTs - s.startTs)),
      lat: a + (c - a) * f + 0.009 * Math.sin(f * 4 * Math.PI),
      lng: b + (d - b) * f + 0.006 * Math.sin(f * 7 * Math.PI),
      speedKmh,
      powerKw,
      batteryLevel: round(s.startBattery + ((s.endBattery - s.startBattery) * kwh) / s.energyUsedKwh),
      elevationM: null,
    }
  })
}
function samples(s: Charge): Sample[] {
  const mean = (s.energyAddedKwh * 60) / minutes(s)
  return Array.from({ length: 61 }, (_, i) => {
    const t = i / 60,
      voltageV = 350 + i,
      powerKw = round(mean * (1 - 0.6 * Math.cos(2 * Math.PI * t)))
    return {
      ts: s.startTs + t * (s.endTs - s.startTs),
      powerKw,
      voltageV,
      currentA: round((powerKw * 1000) / voltageV),
      soc: round(
        s.startBattery +
          (s.endBattery - s.startBattery) * (t - (0.6 * Math.sin(t * 2 * Math.PI)) / (2 * Math.PI)),
      ),
      heaterActive: false,
    }
  })
}
export function mockSource(now = () => Date.now()): Source {
  const primary = MOCK_VEHICLES[0].id
  function drives(v: string): Drive[] {
    if (v !== primary) return []
    const today = dayStart(now())
    const list: Drive[] = []
    for (let i = 0; i < 32; i++) {
      const slot = i % 5,
        days = Math.floor(i / 5) * 8 + [0, 0, 2, 2, 2][slot]
      const distanceKm = [19.4, 18.8, 143, 91, 93.3][slot],
        energyUsedKwh = [2.79, 2.59, 22.9, 14.2, 14.17][slot]
      const startTs = today - days * DAY + [1115, 505, 705, 596, 495][slot] * min
      const startBattery = [68, 73, 82, 75, 84][slot]
      list.push({
        id: 'd' + Math.floor(startTs / min),
        vehicleId: v,
        startTs,
        endTs: startTs + [46, 39, 93, 68, 68][slot] * min,
        startAddress: places[[1, 0, 3, 2, 0][slot]],
        endAddress: places[[0, 1, 4, 3, 2][slot]],
        distanceKm,
        energyUsedKwh,
        startBattery,
        endBattery: startBattery - Math.round(energyUsedKwh / 0.6),
        maxSpeedKmh: [82, 76, 126, 116, 110][slot],
        outsideTempC: 8 + (i % 18),
      })
    }
    return list.filter((x) => x.endTs <= now())
  }
  function charges(v: string): Charge[] {
    if (v !== primary) return []
    const today = dayStart(now())
    return Array.from({ length: 45 }, (_, i) => {
      const startTs = today - (1 + 4 * i) * DAY + 20 * 60 * min,
        startBattery = 20 + ((i * 7) % 30),
        endBattery = 80
      return {
        id: 'c' + startTs,
        vehicleId: v,
        startTs,
        endTs: startTs + (i % 2 ? 360 : 42) * min,
        startBattery,
        endBattery,
        chargeType: i % 2 ? ('AC' as const) : ('DC' as const),
        energyAddedKwh: round((endBattery - startBattery) * 0.6),
      }
    }).filter((x) => x.endTs <= now())
  }
  return {
    async report(v, period, anchor) {
      const ts = now()
      return driveReport(drives(v), ts, period, anchor, v === primary ? dayStart(ts) - 48 * DAY : Infinity)
    },
    async overview(v) {
      const through = now(), rows = drives(v), lastDrive = rows[0] ?? null
      const lastCharge = charges(v)[0] ?? null
      return {
        through, lastDrive, lastCharge,
        parking: lastDrive ? {
          since: lastDrive.endTs,
        } : null,
      }
    },
    async vehicles() {
      return MOCK_VEHICLES
    },
    async snapshot(v, scenario) {
      return mockSnapshot(v, scenario, now)
    },
    async drives(v, c) {
      return page(drives(v), c)
    },
    async driveStats(v, n) {
      return driveStats(drives(v), now(), n, v === primary)
    },
    async drive(v, id) {
      return lookup(drives(v), id)
    },
    async track(v, id) {
      return points(lookup(drives(v), id))
    },
    async charges(v, c) {
      return page(charges(v), c)
    },
    async chargeStats(v) {
      return v === primary ? monthly(charges(v), now()) : []
    },
    async charge(v, id) {
      const s = lookup(charges(v), id)
      return {
        ...s,
        peakPowerKw: Math.max(...samples(s).map((x) => x.powerKw)),
        avgPowerKw: round((s.energyAddedKwh * 60) / minutes(s)),
      }
    },
    async curve(v, id) {
      return samples(lookup(charges(v), id))
    },
    async analysis(v, query) {
      const ts = now()
      const empty = { soc: [], health: [], temperature: [], speed: [] }
      if (query.section === 'habits') {
        return { ...empty, habits: habits(charges(v), ts, v === primary ? dayStart(ts) - 177 * DAY : Infinity) }
      }
      if (query.section === 'consumption') {
        const rows = drivesInWindow(drives(v), ts, query.start, query.endExclusive)
        const buckets = new Map<number, Drive[]>()
        for (const row of rows) {
          if (!Number.isFinite(row.outsideTempC)) continue
          const key = Math.floor(row.outsideTempC / 5) * 5
          if (!buckets.has(key)) buckets.set(key, [])
          buckets.get(key).push(row)
        }
        return {
          ...empty, count: rows.length,
          complete: v === primary && Date.parse(query.start + 'T00:00:00+08:00') >= dayStart(ts) - 48 * DAY,
          temperature: [...buckets].sort(([a],[b]) => a-b)
            .map(([k, list]) => ({ label: k + '–' + (k + 5) + '°C', ...totals(list) })),
          speed: speedBuckets(rows),
        }
      }
      const rows = drives(v)
      const hist = new Map<number, number>()
      for (const row of rows)
        for (const p of points(row).slice(1)) {
          if (!Number.isFinite(p.batteryLevel) || p.batteryLevel < 0 || p.batteryLevel > 100 || p.breakBefore) continue
          const k = Math.min(9, Math.floor(p.batteryLevel / 10)) * 10
          hist.set(k, (hist.get(k) || 0) + minutes(row) / 120)
        }
      return {
        ...empty,
        // Independent observations, unrelated to the 80% charging sessions.
        health: v !== primary ? [] : Array.from({ length: 12 }, (_, i) => ({
          ts: dayStart(now()) - (11 - i) * 30 * DAY,
          capacityKwh: round(60 - i * .08 + .2 * Math.sin(i)),
          rangeKm: [438, 437, 439, 436, 435, 437, 434, 433, 435, 433, 432, 433][i],
          odometerKm: 15000 + i * 1200,
        })),
        soc: [...hist]
          .sort(([a], [b]) => a - b)
          .map(([k, m]) => ({ label: k + '–' + (k + 10) + '%', minutes: Math.round(m) })),
      }
    },
  }
}

export function mockSnapshot(v: string, scenario: VehicleScenarioId, now = Date.now): VehicleSnapshot | null {
  const primary = MOCK_VEHICLES[0].id
  if (scenario === 'network_error') throw Error('网络连接失败')
  if (scenario === 'no_data') return null
  const charging = scenario.startsWith('charging'),
    dc = scenario === 'charging_dc',
    sleep = scenario === 'asleep' || scenario === 'offline',
    moving = scenario === 'driving'
  const state: VehicleStateKind =
    scenario === 'offline'
      ? 'offline'
      : charging
        ? 'charging'
        : moving
          ? 'driving'
          : sleep
            ? 'asleep'
            : 'parked'
  const batteryLevel = v === primary ? 63 : 48
  return {
    vehicleId: v,
    state,
    collectedAt: now() - (sleep ? 80 * min : 0),
    stale: sleep,
    batteryLevel,
    ratedRangeKm: Math.round(batteryLevel * (v === primary ? 4.38 : 5.45)),
    estRangeKm: v === primary ? 248 : null,
    chargeLimitSoc: 80,
    chargeType: charging ? (dc ? 'DC' : 'AC') : null,
    chargePowerKw: charging ? (dc ? 80 : 7) : null,
    chargerVoltageV: charging && !dc ? 220 : null,
    chargerCurrentA: charging && !dc ? 32 : null,
    timeToFullMin: charging ? (dc ? 12 : 100) : null,
    chargeAddedKwh: charging ? 10.2 : null,
    speedKmh: moving ? 68 : 0,
    powerKw: moving ? 16 : null,
    shiftState: moving ? 'D' : 'P',
    insideTempC: 21,
    outsideTempC: 12,
    climateOn: moving,
    batteryHeaterOn: false,
    locked: true,
    sentryMode: !moving,
    doorsOpen: false,
    windowsOpen: false,
    chargePortOpen: charging,
    odometerKm: v === primary ? 28340 : 9528,
    softwareVersion: v === primary ? '2026.44.25' : '2026.42',
    locationName: v === primary ? '上海 · 浦东新区' : '上海 · 静安区',
  }
}
