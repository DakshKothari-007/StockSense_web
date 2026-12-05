const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const inrWholeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

export function formatINR(value: number | string | null | undefined, showDecimals = true): string {
  const num = typeof value === 'string' ? Number(value) : value
  if (num == null || Number.isNaN(num)) return '₹0.00'
  return showDecimals ? inrFormatter.format(num) : inrWholeFormatter.format(Math.round(num))
}

export function formatDateTime(dateStr: string | null | undefined): string {
  if (!dateStr) return '—'
  const d = new Date(dateStr.replace(' ', 'T'))
  if (Number.isNaN(d.getTime())) return dateStr
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatHumanDate(dateStr: string | null | undefined, includeYear = true): string {
  if (!dateStr) return '—'
  const clean = dateStr.trim()
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(clean) ? `${clean}T00:00:00` : clean.replace(' ', 'T'))
  if (Number.isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    ...(includeYear ? { year: 'numeric' } : {}),
  })
}

export function formatDateRange(fromStr: string | null | undefined, toStr: string | null | undefined): string {
  if (!fromStr || !toStr) return '—'
  const fromD = new Date(/^\d{4}-\d{2}-\d{2}$/.test(fromStr) ? `${fromStr}T00:00:00` : fromStr)
  const toD = new Date(/^\d{4}-\d{2}-\d{2}$/.test(toStr) ? `${toStr}T00:00:00` : toStr)
  if (Number.isNaN(fromD.getTime()) || Number.isNaN(toD.getTime())) {
    return `${fromStr} to ${toStr}`
  }
  const sameYear = fromD.getFullYear() === toD.getFullYear()
  return `${formatHumanDate(fromStr, !sameYear)} to ${formatHumanDate(toStr, true)}`
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return count === 1 ? singular : plural
}
