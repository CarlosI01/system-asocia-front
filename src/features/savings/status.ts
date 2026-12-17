import { statusLabel, statusTone, type Tone } from '@/lib/format'
import type { SavingsObligation } from '@/features/savings/api'

export type ObligationPaymentStatus = 'paid' | 'pending' | 'overdue' | string

function todayInGuayaquil(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Guayaquil',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())

  const year = parts.find((part) => part.type === 'year')?.value ?? ''
  const month = parts.find((part) => part.type === 'month')?.value ?? ''
  const day = parts.find((part) => part.type === 'day')?.value ?? ''

  return `${year}-${month}-${day}`
}

/**
 * Estado de pago efectivo de una obligación de aportación:
 * - Pagado: existe un pago registrado que cubre el monto esperado.
 * - Pendiente: aún no se cubre y la fecha límite no ha vencido.
 * - Vencido: aún no se cubre y la fecha límite ya pasó.
 */
export function resolveObligationStatus(
  obligation: Pick<SavingsObligation, 'status' | 'expectedAmount' | 'paidAmount' | 'dueOn'>,
  referenceDate: string = todayInGuayaquil(),
): ObligationPaymentStatus {
  if (obligation.status === 'waived' || obligation.status === 'cancelled') {
    return obligation.status
  }

  const expected = Number(obligation.expectedAmount)
  const paid = Number(obligation.paidAmount)

  if (Number.isFinite(expected) && Number.isFinite(paid) && paid > 0 && paid >= expected) {
    return 'paid'
  }

  const dueOn = String(obligation.dueOn ?? '').slice(0, 10)
  return dueOn && referenceDate <= dueOn ? 'pending' : 'overdue'
}

export function obligationStatusLabel(status: ObligationPaymentStatus): string {
  switch (status) {
    case 'paid':
      return 'Pagado'
    case 'pending':
    case 'partial':
      return 'Pendiente'
    case 'overdue':
      return 'Vencido'
    default:
      return statusLabel(status)
  }
}

export function obligationStatusTone(status: ObligationPaymentStatus): Tone {
  switch (status) {
    case 'paid':
      return 'green'
    case 'pending':
    case 'partial':
      return 'amber'
    case 'overdue':
      return 'red'
    default:
      return statusTone(status)
  }
}
