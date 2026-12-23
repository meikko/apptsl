export function formatNullableNum(val: number | null | undefined, suffix = '', digits = 0): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—'
  return `${val.toFixed(digits)}${suffix}`
}

export function formatBatteryPct(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—'
  return `${Math.round(val)}%`
}

export function formatDurationMin(totalMin: number): string {
  if (!Number.isFinite(totalMin) || totalMin < 0) return '—'
  const h = Math.floor(totalMin / 60)
  const m = Math.round(totalMin % 60)
  if (h <= 0) return `${m} 分钟`
  if (m === 0) return `${h} 小时`
  return `${h} 小时 ${m} 分`
}

export function formatClock(ts: number): string {
  const d = new Date(ts)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  const ss = String(d.getSeconds()).padStart(2, '0')
  return `${hh}:${mm}:${ss}`
}

export function formatShortDateTime(iso: string | null | undefined): string {
  if (!iso) return '尚未获取'
  return iso.replace('T', ' ').slice(5, 16)
}

export function maskText(text: string, privacyMode: boolean, fallback = '已隐藏位置'): string {
  if (!privacyMode) return text
  if (text.includes('超充') || text.includes('服务区')) return text
  return fallback
}
