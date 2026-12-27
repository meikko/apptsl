import { calcBearing, haversineKm, wgs84ToGcj02 } from './coordTransform'
import type { DrivePoint, TripDetail } from '../../../services/types'
export type TrackColorMode = 'speed' | 'power' | 'elevation'
export interface MergedTrackPoint extends DrivePoint {
  averageKmh?: number
  edgeEnd?: number
  heading: number
  elapsed: number
  segment: number
  index: number
}
export interface MergedWaypoint {
  lat: number
  lng: number
  title: string
  kind: 'start' | 'end'
  index: number
}
export const SPEED_LOW_RATIO = 0.5
export const SPEED_HIGH_RATIO = 0.75
export function getTrackColor(p: MergedTrackPoint, mode: TrackColorMode) {
  const v = mode === 'speed' ? p.speedKmh : mode === 'power' ? p.powerKw : p.elevationM
  if (!Number.isFinite(v)) return '#a1a6af'
  if (mode === 'speed') {
    const avg = p.averageKmh
    if (!Number.isFinite(avg) || avg <= 0 || v < 0) return '#a1a6af'
    return v < avg * SPEED_LOW_RATIO ? '#D96B62' : v > avg * SPEED_HIGH_RATIO ? '#C99A41' : '#3EAD79'
  }
  const f = mode === 'power' ? v / 45 : v / 300
  return f < 0 ? '#c8a66d' : f < 0.25 ? '#486897' : f < 0.55 ? '#689fe8' : f < 0.8 ? '#96c9ff' : '#f5f9ff'
}
export function mergeDrivesVirtually(rows: (TripDetail & { points: DrivePoint[] })[]) {
  const points: MergedTrackPoint[] = [],
    waypoints: MergedWaypoint[] = [],
    breaks: number[] = [],
    mapPoints: MergedTrackPoint[] = [],
    mapBreaks: number[] = []
  let elapsed = 0,
    previous: DrivePoint,
    cut = true
  const segments = rows.map((s, segment) => {
    const first = points.length
    previous = undefined
    for (const p of s.points) {
      if (
        !Number.isFinite(p.ts) ||
        p.ts < s.startTs ||
        p.ts > s.endTs ||
        (previous && p.ts <= previous.ts)
      ) {
        cut = true
        continue
      }
      if (!previous || p.breakBefore) {
        cut = true
        if (points.length) breaks.push(points.length)
      } else elapsed += p.ts - previous.ts
      const item = { ...p, elapsed, index: points.length, heading: 0, segment }
      points.push(item)
      if (
        Number.isFinite(p.lat) &&
        Number.isFinite(p.lng) &&
        Math.abs(p.lat) <= 90 &&
        Math.abs(p.lng) <= 180
      ) {
        const pos = wgs84ToGcj02(p.lat, p.lng)
        if (cut && mapPoints.length) mapBreaks.push(mapPoints.length)
        if (!cut) item.heading = calcBearing(previous.lat, previous.lng, p.lat, p.lng)
        mapPoints.push({ ...item, ...pos })
        if (first === item.index)
          waypoints.push({ ...pos, index: item.index, title: '起点', kind: 'start' })
        cut = false
      } else cut = true
      previous = p
    }
    const last = mapPoints[mapPoints.length - 1]
    if (last?.segment === segment && last.index === points.length - 1)
      waypoints.push({ lat: last.lat, lng: last.lng, index: last.index, title: '终点', kind: 'end' })
    return {
      ...s,
      first: first < points.length ? first : -1,
      charge:
        s.nextDriveId &&
        s.nextDriveId === rows[segment + 1]?.id &&
        s.vehicleId === rows[segment + 1].vehicleId
          ? s.linkedChargeId
          : null,
    }
  })
  return { segments, points, breaks, mapPoints, mapBreaks, waypoints, elapsed }
}
export function indexAt(points: { elapsed: number }[], ms: number) {
  let lo = 0,
    hi = points.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (points[mid].elapsed <= ms) lo = mid + 1
    else hi = mid
  }
  return Math.max(0, lo - 1)
}
export const advance = (cursor: number, delta: number, speed: number, total: number) =>
  Math.min(total, cursor + Math.max(0, delta) * speed)


// Only non-empty edges are searchable. Equal-distance stops and gaps cost no playback time.
export function distancePreview(trip: ReturnType<typeof mergeDrivesVirtually>) {
  const { points, mapPoints, mapBreaks, segments } = trip
  const breaks = new Set(mapBreaks)
  const edges: { start: number; end: number; to: number }[] = []
  const byIndex = new Map<number, number>()
  const distances = new Array<number>(points.length).fill(0)
  const totals = segments.map(() => ({ km: 0, ms: 0 }))
  let km = 0
  mapPoints.forEach((b, i) => {
    byIndex.set(b.index, i)
    const a = mapPoints[i - 1]
    if (!a || breaks.has(i) || b.breakBefore || a.segment !== b.segment || a.index + 1 !== b.index) return
    const x = points[a.index], y = points[b.index]
    const length = haversineKm(x.lat, x.lng, y.lat, y.lng)
    const dt = y.ts - x.ts
    if (!Number.isFinite(length) || !(dt > 0)) return
    totals[b.segment].km += length
    totals[b.segment].ms += dt
    if (length <= 0) return
    edges.push({ start: km, end: km + length, to: i })
    km += length
    distances[b.index] = length
  })
  for (let i = 1; i < distances.length; i++) distances[i] += distances[i-1]
  const averages = segments.map((s, i) => {
    const elapsed = s.endTs - s.startTs
    const reported = s.distanceKm * 3600000 / elapsed
    if (elapsed > 0 && Number.isFinite(reported) && reported > 0) return reported
    return totals[i].ms ? totals[i].km * 3600000 / totals[i].ms : 0
  })
  const track = mapPoints.map(p => ({ ...p, averageKmh: averages[p.segment] }))
  function locate(progress: number) {
    if (!edges.length) return { index: 0, marker: track[0] }
    if (progress >= 1) {
      const marker = track[track.length-1]
      return { index: marker.index, marker }
    }
    const target = Math.max(0, progress) * km
    let lo = 0, hi = edges.length - 1
    while (lo < hi) {
      const mid = (lo + hi) >>> 1
      if (edges[mid].end <= target) lo = mid + 1
      else hi = mid
    }
    const { start, end, to } = edges[lo]
    const a = track[to-1], b = track[to]
    const t = (target-start)/(end-start)
    const sample = t < 0.5 ? a : b
    const dx = ((b.lng-a.lng+540)%360)-180
    return { index: sample.index, marker: {
      ...sample, edgeEnd: to, heading: b.heading, lat: a.lat+(b.lat-a.lat)*t,
      lng: ((a.lng+dx*t+540)%360)-180, ts: Math.round(a.ts+(b.ts-a.ts)*t),
    } }
  }
  return { km, track, locate, byIndex, distances }
}

// Distance-compressed preview, not real-time playback.
export function replayDuration(km: number) {
  return Math.round(1000 * Math.min(25, 8 + Math.sqrt(Math.max(0, km))))
}
