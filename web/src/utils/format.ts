export const DAY = 86400000
export const dayStart = (ts: number) => Math.floor((ts + 28800000) / DAY) * DAY - 28800000
export const date = (ts: number) =>
  Number.isFinite(ts) ? new Date(ts + 28800000).toISOString().slice(0, 10) : '—'
export const clock = (ts: number, seconds = false) =>
  Number.isFinite(ts) ? new Date(ts + 28800000).toISOString().slice(11, seconds ? 19 : 16) : '—'
export const stamp = (ts: number) => (Number.isFinite(ts) ? date(ts).slice(5) + ' ' + clock(ts) : '—')
export const num = (n: number, unit = '', digits = 0) =>
  Number.isFinite(n) ? n.toFixed(digits) + unit : '—'
export const duration = (m: number) =>
  !Number.isFinite(m) || m < 0
    ? '—'
    : Math.round(m) < 60
      ? Math.round(m) + ' 分钟'
      : Math.floor(Math.round(m) / 60) +
        ' 小时' +
        (Math.round(m) % 60 ? ' ' + (Math.round(m) % 60) + ' 分' : '')
export const minutes = (s: { startTs: number; endTs: number }) => (s.endTs - s.startTs) / 60000
export const timeSpan = (s: { startTs: number; endTs: number }) =>
  clock(s.startTs) +
  ' – ' +
  (date(s.endTs) === date(s.startTs) ? '' : date(s.endTs).slice(5) + ' ') +
  clock(s.endTs)
export const place = (v: string, privacy: boolean, alt: string) => (privacy ? alt : v || '—')
export const pct = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 0)

export function calendarLabel(ts: number, reference = Date.now()) {
  const d = date(ts)
  if (d === '—') return d
  return (d.slice(0,4) === date(reference).slice(0,4) ? '' : d.slice(0,4) + '年') +
    Number(d.slice(5,7)) + '月' + Number(d.slice(8)) + '日'
}
export function endDayLabel(start: number, end: number) {
  const delta = (dayStart(end) - dayStart(start)) / DAY
  return delta === 0 ? '' : delta === 1 ? '次日' : calendarLabel(end, start)
}

export const chargeName = (type?: 'AC' | 'DC' | null) =>
  type === 'AC' ? '交流' : type === 'DC' ? '直流' : ''
