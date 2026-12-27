import type { MergedTrackPoint } from './routeMerge'

const location = (point: MergedTrackPoint) => ({ latitude: point.lat, longitude: point.lng })

// An interpolated sample belongs to the incoming edge of edgeEnd, regardless of
// which telemetry reading is nearer. Do not draw a shortcut across a missing fix.
export function motionPath(points: MergedTrackPoint[], cuts: number[],
  from: MergedTrackPoint, to: MergedTrackPoint) {
  const start = from.edgeEnd, end = to.edgeEnd
  if (start == null || end == null || end < start || to.ts < from.ts ||
    from.segment !== to.segment || cuts.some(i => i >= start && i <= end) ||
    end - start > 128 || !points[end]) return null
  const path = [location(from)]
  for (let i = start; i < end; i++) path.push(location(points[i]))
  path.push(location(to))
  return path
}
