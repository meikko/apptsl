import type { ChargingSession, DriveRecord } from '../services/types'
import { calcBearing, haversineKm, wgs84ToGcj02 } from './coordTransform'

export type TrackColorMode = 'speed' | 'power' | 'elevation'

export interface MergedTrackPoint {
  index: number
  segmentIndex: number
  driveId: string
  driveTitle: string
  ts: number
  lat: number // GCJ-02 ready for China map rendering
  lng: number // GCJ-02
  speedKmh: number
  powerKw: number
  batteryLevel: number
  elevationM: number
  heading: number
  cumulativeDistKm: number
}

export interface MergedWaypoint {
  id: string
  kind: 'start' | 'end' | 'charge_stop' | 'rest_stop'
  afterPointIndex: number
  lat: number // GCJ-02
  lng: number // GCJ-02
  title: string
  subtitle: string
  durationMin?: number
  energyAddedKwh?: number
  peakPowerKw?: number
  costCny?: number
  chargeSessionId?: string
}

export interface MergedTripView {
  isMerged: boolean
  driveCount: number
  driveIds: string[]
  title: string
  dateRangeLabel: string
  totalDistanceKm: number
  drivingDurationMin: number
  totalElapsedMin: number
  totalEnergyUsedKwh: number
  totalEnergyAddedKwh: number
  avgEfficiencyWhKm: number
  avgMovingSpeedKmh: number
  maxSpeedKmh: number
  ascentM: number
  descentM: number
  chargeStopCount: number
  points: MergedTrackPoint[]
  waypoints: MergedWaypoint[]
  segmentBreaks: number[] // point indices where a new drive segment starts
}

export interface SuggestedTripGroup {
  id: string
  title: string
  subtitle: string
  driveIds: string[]
  totalDistanceKm: number
  chargeCount: number
  dateLabel: string
}

/**
 * Returns Apple Gold/Blue/Semantic color for a track segment.
 */
export function getTrackColor(pt: Pick<MergedTrackPoint, 'speedKmh' | 'powerKw' | 'elevationM'>, mode: TrackColorMode): string {
  if (mode === 'speed') {
    const s = pt.speedKmh
    if (s < 30) return '#f25f5c' // 拥堵/低速 珊瑚红
    if (s < 60) return '#e5a94c' // 城市道路 琥珀
    if (s < 90) return '#dfc08b' // 快速路 土金
    if (s < 115) return '#38bdf8' // 高速巡航 科技蓝
    return '#8b7cf6' // 极速区间 极光紫
  }
  if (mode === 'power') {
    const p = pt.powerKw
    if (p < -5) return '#34d399' // 强动能回收 翠绿
    if (p < 8) return '#63b3ff' // 滑行/低负载 浅蓝
    if (p < 28) return '#dfc08b' // 巡航功率 土金
    if (p < 55) return '#e5a94c' // 加速爬坡 琥珀
    return '#f25f5c' // 大功率输出 珊瑚红
  }
  // elevation
  const e = pt.elevationM
  if (e < 20) return '#38bdf8'
  if (e < 80) return '#34d399'
  if (e < 180) return '#dfc08b'
  if (e < 320) return '#e5a94c'
  return '#c084fc'
}

/**
 * Non-destructive virtual merge of 1..N drives into a unified dynamic playback model.
 * Never mutates source drive records or database state.
 */
export function mergeDrivesVirtually(
  selectedDrives: DriveRecord[],
  allCharges: ChargingSession[],
): MergedTripView {
  const sorted = [...selectedDrives].sort((a, b) => a.startTs - b.startTs)
  const points: MergedTrackPoint[] = []
  const waypoints: MergedWaypoint[] = []
  const segmentBreaks: number[] = []

  let cumDist = 0
  let totalEnergyUsed = 0
  let totalEnergyAdded = 0
  let drivingDuration = 0
  let maxSpeed = 0
  let ascentM = 0
  let descentM = 0
  let chargeStopCount = 0

  sorted.forEach((drive, segIdx) => {
    if (segIdx > 0) {
      segmentBreaks.push(points.length)
      const prevDrive = sorted[segIdx - 1]
      const gapMin = Math.max(0, Math.round((drive.startTs - prevDrive.endTs) / 60000))
      const matchedCharge = allCharges.find(
        (c) => c.startTs >= prevDrive.endTs - 15 * 60000 && c.endTs <= drive.startTs + 15 * 60000,
      )
      const lastPt = points[points.length - 1]
      if (matchedCharge && lastPt) {
        chargeStopCount++
        totalEnergyAdded += matchedCharge.energyAddedKwh
        const gcj = wgs84ToGcj02(matchedCharge.lat, matchedCharge.lng)
        waypoints.push({
          id: `wp-charge-${matchedCharge.id}`,
          kind: 'charge_stop',
          afterPointIndex: Math.max(0, points.length - 1),
          lat: gcj.lat,
          lng: gcj.lng,
          title: matchedCharge.locationName,
          subtitle: `+${matchedCharge.energyAddedKwh.toFixed(1)} kWh · ${matchedCharge.durationMin} 分钟 · 峰值 ${matchedCharge.peakPowerKw} kW`,
          durationMin: matchedCharge.durationMin,
          energyAddedKwh: matchedCharge.energyAddedKwh,
          peakPowerKw: matchedCharge.peakPowerKw,
          costCny: matchedCharge.costCny,
          chargeSessionId: matchedCharge.id,
        })
      } else if (lastPt && gapMin >= 5) {
        waypoints.push({
          id: `wp-rest-${segIdx}`,
          kind: 'rest_stop',
          afterPointIndex: Math.max(0, points.length - 1),
          lat: lastPt.lat,
          lng: lastPt.lng,
          title: prevDrive.endGeofence || prevDrive.endAddress,
          subtitle: `停留 ${gapMin} 分钟`,
          durationMin: gapMin,
        })
      }
    }

    totalEnergyUsed += drive.energyUsedKwh
    drivingDuration += drive.durationMin
    if (drive.maxSpeedKmh > maxSpeed) maxSpeed = drive.maxSpeedKmh
    ascentM += drive.ascentM
    descentM += drive.descentM

    drive.points.forEach((raw, idx) => {
      const gcj = wgs84ToGcj02(raw.lat, raw.lng)
      if (points.length > 0 && idx > 0) {
        const prev = points[points.length - 1]
        cumDist += haversineKm(prev.lat, prev.lng, gcj.lat, gcj.lng)
      }
      const nextRaw = drive.points[Math.min(idx + 1, drive.points.length - 1)]
      const nextGcj = wgs84ToGcj02(nextRaw.lat, nextRaw.lng)
      const heading =
        idx < drive.points.length - 1
          ? calcBearing(gcj.lat, gcj.lng, nextGcj.lat, nextGcj.lng)
          : points.length > 0
            ? points[points.length - 1].heading
            : 0

      points.push({
        index: points.length,
        segmentIndex: segIdx,
        driveId: drive.id,
        driveTitle: drive.title,
        ts: raw.ts,
        lat: gcj.lat,
        lng: gcj.lng,
        speedKmh: raw.speedKmh,
        powerKw: raw.powerKw,
        batteryLevel: raw.batteryLevel,
        elevationM: raw.elevationM,
        heading,
        cumulativeDistKm: Number(cumDist.toFixed(2)),
      })
    })
  })

  if (points.length > 0) {
    const first = sorted[0]
    const last = sorted[sorted.length - 1]
    waypoints.unshift({
      id: 'wp-start',
      kind: 'start',
      afterPointIndex: 0,
      lat: points[0].lat,
      lng: points[0].lng,
      title: first.startGeofence || first.startAddress,
      subtitle: `出发 ${first.startedAt.slice(11, 16)} · 电量 ${first.startBattery}%`,
    })
    waypoints.push({
      id: 'wp-end',
      kind: 'end',
      afterPointIndex: points.length - 1,
      lat: points[points.length - 1].lat,
      lng: points[points.length - 1].lng,
      title: last.endGeofence || last.endAddress,
      subtitle: `到达 ${last.endedAt.slice(11, 16)} · 电量 ${last.endBattery}%`,
    })
  }

  const totalDistanceKm = Number(
    sorted.reduce((sum, d) => sum + d.distanceKm, 0).toFixed(1),
  )
  const totalElapsedMin =
    sorted.length > 0
      ? Math.max(
          drivingDuration,
          Math.round((sorted[sorted.length - 1].endTs - sorted[0].startTs) / 60000),
        )
      : 0
  const avgEfficiencyWhKm =
    totalDistanceKm > 0 ? Math.round((totalEnergyUsed * 1000) / totalDistanceKm) : 0
  const avgMovingSpeedKmh =
    drivingDuration > 0 ? Number((totalDistanceKm / (drivingDuration / 60)).toFixed(1)) : 0

  const firstDrive = sorted[0]
  const lastDrive = sorted[sorted.length - 1]
  const title =
    sorted.length === 1
      ? firstDrive.title
      : `${firstDrive.startGeofence || firstDrive.startAddress.slice(0, 6)} → ${lastDrive.endGeofence || lastDrive.endAddress.slice(0, 6)}（合并 ${sorted.length} 段）`

  const dateRangeLabel =
    sorted.length > 0
      ? `${firstDrive.startedAt.slice(5, 16)} 至 ${lastDrive.endedAt.slice(11, 16)}`
      : ''

  return {
    isMerged: sorted.length > 1,
    driveCount: sorted.length,
    driveIds: sorted.map((d) => d.id),
    title,
    dateRangeLabel,
    totalDistanceKm,
    drivingDurationMin: drivingDuration,
    totalElapsedMin,
    totalEnergyUsedKwh: Number(totalEnergyUsed.toFixed(1)),
    totalEnergyAddedKwh: Number(totalEnergyAdded.toFixed(1)),
    avgEfficiencyWhKm,
    avgMovingSpeedKmh,
    maxSpeedKmh: maxSpeed,
    ascentM,
    descentM,
    chargeStopCount,
    points,
    waypoints,
    segmentBreaks,
  }
}

/**
 * Automatically detects contiguous road trips (drives separated by <= 4h or charging stops)
 * so users can merge long highway trips in one tap.
 */
export function detectLongTripGroups(
  drives: DriveRecord[],
  charges: ChargingSession[],
): SuggestedTripGroup[] {
  const sorted = [...drives].sort((a, b) => a.startTs - b.startTs)
  const groups: DriveRecord[][] = []
  let current: DriveRecord[] = []

  for (const d of sorted) {
    if (current.length === 0) {
      current.push(d)
      continue
    }
    const prev = current[current.length - 1]
    const gapHours = (d.startTs - prev.endTs) / 3600000
    const hasChargeBetween = charges.some(
      (c) => c.startTs >= prev.endTs - 15 * 60000 && c.endTs <= d.startTs + 15 * 60000,
    )
    if (gapHours <= 4.0 || hasChargeBetween) {
      current.push(d)
    } else {
      if (current.length >= 2) groups.push(current)
      current = [d]
    }
  }
  if (current.length >= 2) groups.push(current)

  return groups
    .map((g, idx) => {
      const dist = Number(g.reduce((s, d) => s + d.distanceKm, 0).toFixed(1))
      const chargeCount = charges.filter(
        (c) => c.startTs >= g[0].startTs && c.endTs <= g[g.length - 1].endTs,
      ).length
      const startLabel = g[0].startGeofence || g[0].startAddress.slice(0, 6)
      const endLabel = g[g.length - 1].endGeofence || g[g.length - 1].endAddress.slice(0, 6)
      return {
        id: `trip-group-${idx}`,
        title: `${startLabel} → ${endLabel}`,
        subtitle: `${g.length} 段行程${chargeCount > 0 ? ` · 含 ${chargeCount} 次中途补能` : ''} · 共 ${dist} km`,
        driveIds: g.map((d) => d.id),
        totalDistanceKm: dist,
        chargeCount,
        dateLabel: g[0].startedAt.slice(0, 10),
      }
    })
    .reverse()
}

/**
 * Douglas-Peucker simplification to keep huge multi-day merged tracks fluid on mobile/WeChat.
 */
export function simplifyTrack(points: MergedTrackPoint[], maxPoints = 1800): MergedTrackPoint[] {
  if (points.length <= maxPoints) return points
  const step = Math.ceil(points.length / maxPoints)
  const result: MergedTrackPoint[] = []
  for (let i = 0; i < points.length; i += step) {
    result.push(points[i])
  }
  if (result[result.length - 1] !== points[points.length - 1]) {
    result.push(points[points.length - 1])
  }
  return result
}
