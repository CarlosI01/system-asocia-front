/**
 * Constantes configurables de la plantilla oficial de Convocatorias.
 * Cambia aquí los textos fijos de la Nota de asistencia y del Orden del día.
 */

export const FIXED_ATTENDANCE_NOTE =
  'Por tratarse de puntos de extrema importancia se solicita puntual asistencia, la sesión se instalará transcurridos 30 minutos de la hora señalada, con los socios presentes.'

/** Texto provisional editable desde esta constante. */
export const FIXED_FIRST_AGENDA_POINT = 'Constatación del quórum reglamentario.'

/** Texto provisional editable desde esta constante. */
export const FIXED_PENULTIMATE_AGENDA_POINT = 'Lectura y Aprobación del acta.'

export const DEFAULT_CLOSING_AGENDA_POINT = 'Clausura.'

const LEGACY_PENULTIMATE_AGENDA_POINT = 'Varios / Asuntos generales.'

function normalizePoint(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

function comparablePoint(value: string): string {
  return normalizePoint(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es-EC')
}

/** Clave comparable sin puntuación final para detectar equivalencias. */
function comparablePointKey(value: string): string {
  return comparablePoint(value).replace(/[.\s]+$/g, '')
}

export function formatConvocationMeetingDate(value: string | null | undefined): string {
  const raw = (value ?? '').trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return ''
  const [year, month, day] = raw.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('es-EC', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

export function formatFixedPenultimateAgendaPoint(
  meetingDate?: string | null,
): string {
  const base = FIXED_PENULTIMATE_AGENDA_POINT.trim().replace(/\.+$/, '')
  const date = formatConvocationMeetingDate(meetingDate)
  return date ? `${base} del ${date}.` : `${base}.`
}

function isFixedPenultimatePoint(value: string): boolean {
  const key = comparablePointKey(value)
  const baseKey = comparablePointKey(FIXED_PENULTIMATE_AGENDA_POINT)
  const legacyKey = comparablePointKey(LEGACY_PENULTIMATE_AGENDA_POINT)
  return (
    key === baseKey ||
    key.startsWith(`${baseKey} del `) ||
    key.startsWith(`${baseKey} de `) ||
    key === legacyKey
  )
}

export function isClosingAgendaPoint(value: string): boolean {
  return /^\s*clausura/i.test(value)
}

export function splitConvocationAgenda(items: readonly string[] | null | undefined): {
  dynamic: string[]
  closing: string | null
} {
  const dynamic: string[] = []
  const seen = new Set<string>()
  let closing: string | null = null
  const firstKey = comparablePointKey(FIXED_FIRST_AGENDA_POINT)

  for (const raw of items ?? []) {
    const item = normalizePoint(raw)
    if (!item) continue

    const key = comparablePointKey(item)
    if (key === firstKey || isFixedPenultimatePoint(item)) continue
    if (isClosingAgendaPoint(item)) {
      closing = DEFAULT_CLOSING_AGENDA_POINT
      continue
    }
    if (seen.has(key)) continue
    seen.add(key)
    dynamic.push(item)
  }

  return { dynamic, closing }
}

/**
 * Garantiza el orden oficial:
 * [1] punto fijo inicial -> puntos dinámicos -> penúltimo fijo con fecha -> Clausura opcional.
 */
export function normalizeConvocationAgenda(
  items: readonly string[] | null | undefined,
  meetingDate?: string | null,
): string[] {
  const { dynamic, closing } = splitConvocationAgenda(items)
  return [
    FIXED_FIRST_AGENDA_POINT,
    ...dynamic,
    formatFixedPenultimateAgendaPoint(meetingDate),
    ...(closing ? [closing] : []),
  ]
}
