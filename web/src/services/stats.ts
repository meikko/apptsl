import { date, DAY, dayStart, minutes } from '../utils/format'
import type { Drive, Charge, Session } from './types'
export function completed<T extends Session>(rows: T[], now: number) {
  return [
    ...new Map(rows.filter((s) => s.endTs <= now && s.endTs > s.startTs).map((s) => [s.id, s])).values(),
  ]
}
export function totals(rows: Drive[]) {
  const valid = rows.filter((x) => x.distanceKm > 0 && Number.isFinite(x.energyUsedKwh))
  const km = valid.reduce((n, x) => n + x.distanceKm, 0)
  const distances = rows.map((x) => x.distanceKm).filter(Number.isFinite)
  const speeds = rows.map((x) => x.maxSpeedKmh).filter(Number.isFinite)
  return {
    count: rows.length,
    distanceKm: distances.length ? distances.reduce((a, b) => a + b, 0) : null,
    whKm: km ? (valid.reduce((n, x) => n + x.energyUsedKwh, 0) * 1000) / km : null,
    maxSpeedKmh: speeds.length ? Math.max(...speeds) : null,
  }
}
export function driveStats(rows: Drive[], now: number, days: number, covered = true) {
  const list = completed(rows, now).filter(s => s.startTs >= dayStart(now) - (days - 1) * DAY)
  const energyUsedKwh = covered && list.every(s => Number.isFinite(s.energyUsedKwh))
    ? list.reduce((sum, s) => sum + s.energyUsedKwh, 0) : null
  return { ...totals(list), energyUsedKwh }
}
export function monthly(rows: Charge[], now: number) {
  const all = completed(rows, now)
  const first = new Date(date(now).slice(0, 7) + '-01T00:00:00Z')
  return Array.from({ length: 6 }, (_, i) => {
    const month = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + i - 5, 1))
      .toISOString()
      .slice(0, 7)
    const list = all.filter((x) => date(x.startTs).startsWith(month))
    return {
      month,
      count: list.length,
      durationMin: list.reduce((n, x) => n + minutes(x), 0),
      energyAddedKwh: list.every((x) => Number.isFinite(x.energyAddedKwh))
        ? list.reduce((n, x) => n + x.energyAddedKwh, 0)
        : null,
    }
  })
}

// One shared, left-closed scale for the API contract and synthetic data.
const speedLabels = Array.from({ length: 9 }, (_, i) => i === 8 ? '≥160' : i * 20 + '–' + (i + 1) * 20)
export function speedBuckets(rows: Drive[]) {
  const bins = speedLabels.map(() => [] as Drive[])
  for (const row of rows) {
    const elapsed = minutes(row)
    if (!(elapsed > 0) || !Number.isFinite(row.distanceKm) || row.distanceKm < 0) continue
    const kmh = row.distanceKm * 60 / elapsed
    bins[Math.min(8, Math.floor(kmh / 20))].push(row)
  }
  return speedLabels.map((label, i) => ({ label, ...totals(bins[i]) }))
}
export function speedScale(rows: import('./types').Bucket[]) {
  const byLabel = new Map(rows.map(b => [b.label.replace(/\s*km\/h$/, '').replace('-', '–'), b]))
  return speedLabels.map(label => ({ count: 0, distanceKm: null, whKm: null, maxSpeedKmh: null, ...byLabel.get(label), label }))
}
