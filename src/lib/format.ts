const DEFAULT_CURRENCY = 'USD'

const statusLabels: Record<string, string> = {
  admin: 'Administrador',
  treasurer: 'Tesorero',
  credit_committee: 'Comité de crédito',
  credit_officer: 'Oficial de crédito',
  auditor_contador: 'Auditor contable',
  member: 'Socio',
  assembly: 'Asamblea',
  board: 'Junta directiva',
  committee: 'Comité',
  directive: 'Directiva',
  governance: 'Gobernanza',
  contributions: 'Aportaciones',
  savings: 'Ahorro',
  loan: 'Crédito',
  loans: 'Créditos',
  insurance: 'Seguro',
  fine: 'Multa',
  fines: 'Multas',
  meetings: 'Convocatorias',
  active: 'Activo',
  inactive: 'Inactivo',
  warning: 'En advertencia',
  suspended: 'Suspendido',
  withdrawn: 'Inactivo',
  deceased: 'Fallecido',
  pending: 'Pendiente / En revisión',
  inactivo_liquidado: 'Inactivo liquidado',
  pendiente_comite: 'Pendiente de Comité',
  aprobado_comite: 'Aprobado por Comité',
  aprobado_presidencia: 'Aprobado por Presidencia',
  desembolsado: 'Desembolsado',
  recibida_comite: 'En revisión de Comité',
  en_revision_comite: 'En revisión de Comité',
  pendiente_firma: 'Pendiente de firma',
  en_revision_gerencia: 'En revisión de Gerencia',
  por_desembolsar: 'Por desembolsar',
  aprobada_gerencia: 'Por desembolsar',
  rechazado: 'Rechazado',
  rechazada_comite: 'Rechazado',
  rechazada_gerencia: 'Rechazado',
  CAPITAL_MAS_INTERES: 'Capital + interés sobre saldo',
  SOLO_INTERES: 'Interés mensual (capital al final)',
  present_substitute: 'Asistió con sustituto',
  unjustified_absent: 'Falta injustificada',
  pending_approval: 'Por aprobar',
  in_progress: 'En proceso',
  completed: 'Completado',
  cancelled: 'Cancelado',
  paid: 'Pagado',
  partial: 'Parcial',
  overdue: 'Vencido',
  waived: 'Exonerado',
  draft: 'Borrador',
  submitted: 'Presentado',
  documents_required: 'Documentación requerida',
  evaluating: 'En evaluación',
  recommended: 'Recomendado',
  approved: 'Aprobado',
  rejected: 'Rechazado',
  disbursement_pending: 'Pendiente de desembolso',
  closed: 'Cerrado',
  pending_disbursement: 'Pendiente de desembolso',
  settled: 'Liquidado',
  written_off: 'Castigado',
  verifying: 'En verificación',
  expired: 'Vencido',
  lapsed: 'Caducado',
  proposed: 'Propuesto',
  published: 'Publicada',
  verifying_documents: 'Verificando documentos',
  confirm: 'Confirmo',
  'cannot-attend': 'No podré asistir',
  could_not_attend: 'No podrá asistir',
  unread: 'No leída',
  read: 'Leída',
  success: 'Exitoso',
  failure: 'Fallido',
  denied: 'Denegado',
  low: 'Baja',
  normal: 'Normal',
  high: 'Alta',
  urgent: 'Urgente',
  present: 'Presente',
  absent: 'Ausente',
  late: 'Tarde',
  justified: 'Justificada',
  aprobada: 'Aprobada',
  rechazada: 'Rechazada',
  registered: 'Registrado',
  favorable: 'Favorable',
  unfavorable: 'Desfavorable',
  approve: 'Aprobar',
  reject: 'Rechazar',
  active_policy: 'Póliza activa',
  transferred: 'Transferido',
  reversal: 'Reverso',
  loan_payment: 'Pago de crédito',
  contribution: 'Aportación',
  fine_payment: 'Pago de multa',
  insurance_claim: 'Liquidación de seguro',
  monthly: 'Mensual',
  annual: 'Anual',
  nominal: 'Nominal',
  effective: 'Efectiva',
  french: 'Cuota francesa',
  constant_principal: 'Capital constante',
  simple_interest: 'Interés simple',
  outstanding_balance: 'Saldo pendiente',
  in_person: 'Presencial',
  virtual: 'Virtual',
  hybrid: 'Híbrida',
  cash: 'Efectivo',
  bank_transfer: 'Transferencia',
  bank_deposit: 'Depósito bancario',
  card: 'Tarjeta',
  check: 'Cheque',
  other: 'Otro',
  deposit: 'Depósito',
  withdrawal: 'Retiro',
  income: 'Ingreso',
  expense: 'Egreso',
  one_time: 'Pago único',
  enrollment: 'Al afiliarse',
  credit_formalization: 'Al formalizar crédito',
  fixed: 'Monto fijo',
  percentage: 'Porcentaje',
  life: 'Vida',
  internal: 'Interno',
  external: 'Externo',
}

export function statusLabel(value: string | null | undefined): string {
  if (!value) return '—'
  return statusLabels[value] ?? value.replaceAll('_', ' ').replace(/^\w/, (letter) => letter.toUpperCase())
}

export type Tone = 'green' | 'amber' | 'red' | 'blue' | 'violet' | 'gray'

export function statusTone(value: string | null | undefined): Tone {
  switch (value) {
    case 'active':
    case 'approved':
    case 'paid':
    case 'completed':
    case 'present':
    case 'success':
    case 'settled':
    case 'confirm':
    case 'aprobado_presidencia':
    case 'desembolsado':
    case 'aprobada':
      return 'green'
    case 'aprobado_comite':
    case 'present_substitute':
    case 'en_revision_gerencia':
    case 'por_desembolsar':
    case 'aprobada_gerencia':
      return 'blue'
    case 'pendiente_comite':
    case 'recibida_comite':
    case 'en_revision_comite':
    case 'pendiente_firma':
      return 'amber'
    case 'inactivo_liquidado':
    case 'withdrawn':
      return 'gray'
    case 'warning':
    case 'pending':
    case 'pending_approval':
    case 'pending_member':
    case 'partial':
    case 'submitted':
    case 'evaluating':
    case 'verifying':
    case 'documents_required':
    case 'in_progress':
    case 'late':
    case 'proposed':
    case 'urgent':
    case 'high':
      return 'amber'
    case 'overdue':
    case 'rejected':
    case 'rechazada':
    case 'rechazado':
    case 'rechazada_comite':
    case 'rechazada_gerencia':
    case 'unjustified_absent':
    case 'absent':
    case 'failure':
    case 'denied':
    case 'suspended':
    case 'deceased':
    case 'written_off':
    case 'expired':
    case 'lapsed':
    case 'cannot-attend':
    case 'could_not_attend':
      return 'red'
    case 'recommended':
    case 'disbursement_pending':
    case 'published':
    case 'virtual':
    case 'justified':
      return 'blue'
    case 'draft':
    case 'cancelled':
    case 'waived':
    case 'closed':
    case 'inactive':
      return 'gray'
    default:
      return 'violet'
  }
}

export function money(value: string | number | null | undefined, currency = DEFAULT_CURRENCY): string {
  if (value === null || value === undefined || value === '') return '—'
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return String(value)
  return new Intl.NumberFormat('es-EC', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numeric)
}

export function number(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—'
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return String(value)
  return new Intl.NumberFormat('es-EC').format(numeric)
}

export function percent(value: string | number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || value === '') return '—'
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return String(value)
  return `${numeric.toFixed(digits)}%`
}

/** Porcentaje dinámico sin ceros sobrantes (ej. 2%, 1.3333%). */
export function ratePercent(
  value: string | number | null | undefined,
  maxDigits = 4,
): string {
  if (value === null || value === undefined || value === '') return '—'
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return String(value)
  return `${new Intl.NumberFormat('es-EC', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDigits,
  }).format(numeric)}%`
}

/** Subtítulo compacto de modalidad + tasa congelada en el crédito. */
export function creditRateLabel(
  modality: string | null | undefined,
  rate: string | number | null | undefined,
): string {
  const rateLabel = ratePercent(rate)
  if (modality === 'SOLO_INTERES') {
    return `Interés mensual · ${rateLabel}`
  }
  return `Capital + interés · ${rateLabel} sobre saldo`
}

export function dateOnly(value: string | Date | null | undefined): string {
  if (!value) return '—'

  // Las fechas puras (YYYY-MM-DD) representan un día calendario, no un
  // instante UTC: se formatean sin desplazar la zona horaria.
  if (typeof value === 'string') {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
    if (match) {
      const calendarDate = new Date(
        Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12),
      )
      return new Intl.DateTimeFormat('es-EC', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(calendarDate)
    }
  }

  const parsed = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(parsed.getTime())) return String(value)
  return new Intl.DateTimeFormat('es-EC', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'America/Guayaquil',
  }).format(parsed)
}

export function dateTime(value: string | Date | null | undefined): string {
  if (!value) return '—'
  const parsed = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(parsed.getTime())) return String(value)
  return new Intl.DateTimeFormat('es-EC', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Guayaquil',
  }).format(parsed)
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

export function currentPeriod(): string {
  return new Date().toISOString().slice(0, 7)
}

/** Formatea un ISO para un input local `datetime-local` (zona local del navegador). */
export function dateTimeInput(value: string | null | undefined): string {
  if (!value) return ''
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return ''
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}T${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`
}

export function initials(name: string | null | undefined): string {
  if (!name) return 'AS'
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function humanize(value: string | null | undefined): string {
  if (!value) return '—'
  return value.replaceAll('.', ' · ').replaceAll('_', ' ')
}
