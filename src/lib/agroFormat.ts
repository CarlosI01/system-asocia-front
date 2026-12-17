export const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
export const MONTHS_LONG = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]
export const WEEKDAYS_LONG = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']

function formatter(minimumFractionDigits: number, maximumFractionDigits: number) {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits,
    maximumFractionDigits,
  })
}

const money2 = formatter(2, 2)
const money0 = formatter(0, 0)

/** Formato monetario consistente para toda la aplicación: $8,310.50 */
export function money(value: number, decimals = true): string {
  const safe = Number.isFinite(value) ? value : 0
  const sign = safe < 0 ? '−' : ''
  const abs = Math.abs(safe)
  return `${sign}$${decimals ? money2.format(abs) : money0.format(abs)}`
}

/** Monto con signo explícito para movimientos: +$180.00 / −$95.00 */
export function signedMoney(value: number): string {
  const sign = value > 0 ? '+' : value < 0 ? '−' : ''
  return `${sign}$${money2.format(Math.abs(value))}`
}

export function compactMoney(value: number): string {
  if (Math.abs(value) >= 1000) return `$${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`
  return `$${Math.round(value)}`
}

export function numberFormat(value: number, decimals = 0): string {
  return formatter(decimals, decimals).format(value)
}

export function percent(value: number, decimals = 0): string {
  return `${numberFormat(value, decimals)}%`
}

function parseDate(value: string | Date): Date {
  if (value instanceof Date) return value
  // Las fechas sin hora (YYYY-MM-DD) se interpretan al mediodía local para evitar desfases.
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(`${value}T12:00:00`)
  return new Date(value)
}

export function formatDate(value: string | Date): string {
  const d = parseDate(value)
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`
}

export function formatDateLong(value: string | Date): string {
  const d = parseDate(value)
  return `${d.getDate()} de ${MONTHS_LONG[d.getMonth()]} de ${d.getFullYear()}`
}

export function formatDateNumeric(value: string | Date): string {
  const d = parseDate(value)
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
}

export function formatTodayLong(date = new Date()): string {
  return `${WEEKDAYS_LONG[date.getDay()]}, ${date.getDate()} de ${MONTHS_LONG[date.getMonth()]}`
}

export function monthKey(value: string | Date): string {
  const d = parseDate(value)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function monthLabel(key: string, short = true): string {
  const [year, month] = key.split('-').map(Number)
  const label = (short ? MONTHS_SHORT : MONTHS_LONG)[(month || 1) - 1]
  return `${label} ${String(year).slice(2)}`
}

export function monthLabelLong(key: string): string {
  const [year, month] = key.split('-').map(Number)
  return `${MONTHS_LONG[(month || 1) - 1].replace(/^./, (c) => c.toUpperCase())} ${year}`
}

export function initials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return 'IA'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function toDateInput(value: string | Date): string {
  const d = parseDate(value)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

/** Valor futuro con aportes mensuales y capitalización mensual. */
export function futureValue(initial: number, monthly: number, annualRate: number, years: number): number {
  const n = Math.round(years * 12)
  const r = annualRate / 100 / 12
  if (r === 0) return round2(initial + monthly * n)
  const factor = Math.pow(1 + r, n)
  return round2(initial * factor + monthly * ((factor - 1) / r))
}

/** Próxima fecha mensual para un día de pago (1–28). */
export function nextMonthlyDate(day: number, from = new Date()): Date {
  const safeDay = Math.min(28, Math.max(1, Math.round(day) || 1))
  const y = from.getFullYear()
  const m = from.getMonth()
  const candidate = new Date(y, m, safeDay, 9, 0, 0, 0)
  const today = new Date(y, m, from.getDate(), 0, 0, 0, 0)
  if (candidate.getTime() >= today.getTime()) return candidate
  return new Date(y, m + 1, safeDay, 9, 0, 0, 0)
}

export function parseAmount(value: string): number {
  let cleaned = value.replace(/[^0-9.,]/g, '')
  if (!cleaned) return 0
  if (cleaned.includes(',') && cleaned.includes('.')) {
    // Formato 1,234.56
    cleaned = cleaned.replace(/,/g, '')
  } else if ((cleaned.match(/,/g) ?? []).length > 0) {
    const commaCount = (cleaned.match(/,/g) ?? []).length
    if (commaCount > 1 || /,\d{3}$/.test(cleaned)) cleaned = cleaned.replace(/,/g, '')
    else cleaned = cleaned.replace(',', '.')
  }
  const parts = cleaned.split('.')
  const normalized = parts.length > 2 ? `${parts.slice(0, -1).join('')}.${parts[parts.length - 1]}` : cleaned
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : 0
}
