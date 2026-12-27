import { DAY, date, dayStart, minutes } from '../utils/format'
import type { Charge, Drive, DriveReport, Habits, Period } from './types'
import { completed, totals } from './stats'

// UTC is only a Gregorian calendar calculator here. No vehicle timestamps enter it.
const calendarKey = (ms: number) => new Date(ms).toISOString().slice(0,10)
export const shiftDate = (key: string, days: number) =>
  calendarKey(Date.parse(key + 'T00:00:00Z') + days * DAY)
export function periodKey(day: string, period: Period) {
  return period === 'year' ? day.slice(0, 7) : day
}
export function periodBounds(anchor: string, period: Period) {
  const d = new Date(anchor + 'T00:00:00Z')
  const y = d.getUTCFullYear(), m = d.getUTCMonth()
  const monday = d.getTime() - ((d.getUTCDay() + 6) % 7) * DAY
  const start = period === 'week' ? monday : Date.UTC(y, period === 'year' ? 0 : m, 1)
  const end = period === 'week' ? start + DAY * 7 : Date.UTC(y, period === 'year' ? 12 : m + 1, 1)
  return { start: calendarKey(start), endExclusive: calendarKey(end), length: (end - start) / DAY }
}
export function summarize(rows: Drive[]) {
  const { count, distanceKm, whKm } = totals(rows)
  return {
    count, whKm,
    distanceKm: rows.every(x => Number.isFinite(x.distanceKm)) ? distanceKm ?? 0 : null,
    energyUsedKwh: rows.every(x => Number.isFinite(x.energyUsedKwh))
      ? rows.reduce((sum, x) => sum + x.energyUsedKwh, 0) : null,
    durationMin: rows.reduce((sum, x) => sum + minutes(x), 0),
  }
}
// Reference calculations for synthetic data only. Unknown coverage must never imply zero.
export function driveReport(rows: Drive[], now: number, period: Period, anchor: string,
  coveredFrom: number): DriveReport {
  const { start, endExclusive, length } = periodBounds(anchor, period)
  const list = completed(rows, now).filter(x => date(x.startTs) >= start && date(x.startTs) < endExclusive)
  const first = Date.parse(start + 'T00:00:00+08:00')
  const buckets = Array.from({ length: period === 'year' ? 12 : length }, (_, i) => {
    const key = period === 'year' ? start.slice(0, 5) + String(i + 1).padStart(2, '0') : shiftDate(start, i)
    const ts = Date.parse((key.length === 7 ? key + '-01' : key) + 'T00:00:00+08:00')
    return { key, complete: ts >= coveredFrom && ts <= now,
      ...summarize(list.filter(x => date(x.startTs).startsWith(key))) }
  })
  return { ...(period === 'week' ? {drives: list.sort((a,b) => b.startTs - a.startTs)} : {}),
    start, endExclusive, through: now, complete: first >= coveredFrom && first <= now,
    summary: summarize(list), buckets }
}
export function habits(rows: Charge[], now: number, coveredFrom: number): Habits {
  const from = dayStart(now) - 29 * DAY
  const list = completed(rows, now).filter(x => x.startTs >= from)
  const average = (key: 'startBattery' | 'endBattery') =>
    list.length && list.every(x => Number.isFinite(x[key]))
      ? list.reduce((n,x) => n + x[key], 0) / list.length : null
  return {
    complete: coveredFrom <= from, count: list.length,
    averageStart: average('startBattery'), averageEnd: average('endBattery'),
    ac: list.filter(x => x.chargeType === 'AC').length,
    dc: list.filter(x => x.chargeType === 'DC').length,
    night: list.filter(x => {
      const hour = (x.startTs - dayStart(x.startTs)) / 3600000
      return hour >= 22 || hour < 6
    }).length,
  }
}

export type ConsumptionRange = { days: 1 | 7 | 30 } | { days: 0; start: string; end: string }

function calendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const ms = Date.parse(value + 'T00:00:00Z')
  return Number.isFinite(ms) && calendarKey(ms) === value
}

// A clock correction may make a previously valid selection lie in the future.
export function consumptionWindow(today: string, range: ConsumptionRange) {
  const end = range.days === 0 && calendarDate(range.end) && range.end < today ? range.end : today
  const start = range.days === 0
    ? calendarDate(range.start) && range.start < end ? range.start : end
    : shiftDate(today, 1 - range.days)
  return { section: 'consumption' as const, start, endExclusive: shiftDate(end, 1) }
}

export function editWindow(today: string, range: ConsumptionRange, side: 'start' | 'end', value: string) {
  if (!calendarDate(value) || value > today) return null
  const current = consumptionWindow(today, range)
  const end = shiftDate(current.endExclusive, -1)
  return {
    days: 0 as const,
    start: side === 'start' || value < current.start ? value : current.start,
    end: side === 'end' || value > end ? value : end,
  }
}

export function drivesInWindow(rows: Drive[], now: number, start: string, endExclusive: string) {
  const from = Date.parse(start + 'T00:00:00+08:00')
  const until = Date.parse(endExclusive + 'T00:00:00+08:00')
  return completed(rows.filter(row => row.startTs >= from && row.startTs < until), now)
}
