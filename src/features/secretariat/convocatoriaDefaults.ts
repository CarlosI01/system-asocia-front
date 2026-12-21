/**
 * Constantes configurables de la plantilla oficial de Convocatorias.
 * Cambia aquí los textos fijos de la Nota de asistencia y del Orden del día.
 */

export const FIXED_ATTENDANCE_NOTE =
  'Por tratarse de puntos de extrema importancia se solicita puntual asistencia, la sesión se instalará transcurridos 30 minutos de la hora señalada, con los socios presentes.'

/** Texto provisional editable desde esta constante. */
export const FIXED_FIRST_AGENDA_POINT = 'Constatación del quórum reglamentario.'

/** Texto provisional editable desde esta constante. */
export const FIXED_PENULTIMATE_AGENDA_POINT = 'Varios / Asuntos generales.'

export const DEFAULT_CLOSING_AGENDA_POINT = 'Clausura.'

function normalizePoint(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

function comparablePoint(value: string): string {
  return normalizePoint(value).toLocaleLowerCase('es-EC')
}

export function isClosingAgendaPoint(value: string): boolean {
  return /^\s*clausura/i.test(value)
}

export function splitConvocationAgenda(items: readonly string[] | null | undefined): {
  dynamic: string[]
  closing: string | null
} {
  const dynamic: string[] = []
  let closing: string | null = null
  const firstKey = comparablePoint(FIXED_FIRST_AGENDA_POINT)
  const penultimateKey = comparablePoint(FIXED_PENULTIMATE_AGENDA_POINT)

  for (const raw of items ?? []) {
    const item = normalizePoint(raw)
    if (!item) continue

    const key = comparablePoint(item)
    if (key === firstKey || key === penultimateKey) continue
    if (isClosingAgendaPoint(item)) {
      closing = DEFAULT_CLOSING_AGENDA_POINT
      continue
    }
    dynamic.push(item)
  }

  return { dynamic, closing }
}

/**
 * Garantiza el orden oficial:
 * [1] punto fijo inicial -> puntos dinámicos -> penúltimo fijo -> Clausura opcional.
 */
export function normalizeConvocationAgenda(items: readonly string[] | null | undefined): string[] {
  const { dynamic, closing } = splitConvocationAgenda(items)
  return [
    FIXED_FIRST_AGENDA_POINT,
    ...dynamic,
    FIXED_PENULTIMATE_AGENDA_POINT,
    ...(closing ? [closing] : []),
  ]
}
