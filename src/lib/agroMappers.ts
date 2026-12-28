import type { StatementItem, SavingsAccountType } from '@/features/savings/api'
import { monthKey, monthLabel, round2 } from '@/lib/agroFormat'

/* ------------------------------------------------------------------ */
/* Tipos de vista construidos a partir de la API real                  */
/* ------------------------------------------------------------------ */

export type AccountKind = 'ordinario' | 'voluntario' | 'certificado'
export type AccentTone = 'green' | 'orange' | 'gold' | 'brown'

export type AccountView = {
  id: AccountKind
  accountType: SavingsAccountType
  name: string
  shortName: string
  balance: number
  available: number
  blocked: number
  number: string
  openedOn: string
  accent: AccentTone
  description: string
  canDeposit: boolean
  canWithdraw: boolean
  withdrawNote?: string
}

export type MovementType = 'deposito' | 'retiro' | 'rendimiento'

export type MovementView = {
  id: string
  date: string
  recognizedAt: string
  concept: string
  type: MovementType
  /** Valor absoluto del movimiento. */
  amount: number
  /** Valor con signo: positivo para ingresos, negativo para retiros. */
  signedAmount: number
  accountId?: AccountKind
  accountName: string
  accountType: string
  reference?: string
  grossAmount?: number
  adminFee?: number
  raw: StatementItem
}

export type MonthlyHistoryPoint = {
  key: string
  label: string
  balance: number
}

export type MonthlyFlow = {
  key: string
  label: string
  deposits: number
  interest: number
  withdrawals: number
  income: number
  net: number
}

/**
 * Alcance temporal del Panel de Administración:
 * solo el Fondo de la Caja (Ahorro Ordinario) está activo en la interfaz.
 * El backend y los registros de las demás cuentas se conservan intactos.
 */
export const ACTIVE_ACCOUNT_KIND = 'ordinario' as const
export const ACTIVE_ACCOUNT_TYPE = 'ordinary_savings' as const
export const ACTIVE_ACCOUNT_NAME = 'Fondo de la Caja'
export const VISIBLE_ACCOUNT_KINDS: readonly AccountKind[] = [ACTIVE_ACCOUNT_KIND]
export const VISIBLE_ACCOUNT_TYPES: readonly SavingsAccountType[] = [ACTIVE_ACCOUNT_TYPE]

export function isVisibleAccountKind(
  kind: AccountKind | null | undefined,
): kind is typeof ACTIVE_ACCOUNT_KIND {
  return kind === ACTIVE_ACCOUNT_KIND
}

export function isVisibleAccountType(
  type: string | null | undefined,
): type is typeof ACTIVE_ACCOUNT_TYPE {
  return type === ACTIVE_ACCOUNT_TYPE
}

export const ACCOUNT_ORDER: AccountKind[] = [...VISIBLE_ACCOUNT_KINDS]

export const MOVEMENT_LABEL: Record<MovementType, string> = {
  deposito: 'Depósito',
  retiro: 'Retiro',
  rendimiento: 'Rendimiento',
}

export const MOVEMENT_CLASS: Record<MovementType, string> = {
  deposito: 'type-deposit',
  retiro: 'type-withdraw',
  rendimiento: 'type-interest',
}

/* ------------------------------------------------------------------ */
/* Cuentas                                                             */
/* ------------------------------------------------------------------ */

export function accountKindFromBackend(type: string): AccountKind {
  if (type === 'ordinary_savings') return 'ordinario'
  if (type === 'voluntary_credit_fund') return 'voluntario'
  return 'certificado'
}

export function lastFour(value: string): string {
  const clean = value.replace(/[^a-zA-Z0-9]/g, '')
  return clean.slice(-4).toUpperCase().padStart(4, '0')
}

/* ------------------------------------------------------------------ */
/* Movimientos                                                         */
/* ------------------------------------------------------------------ */

function resolveMovementType(rawType: string, signedAmount: number): MovementType {
  const type = rawType.toLowerCase()
  if (type.includes('profit') || type.includes('interest') || type.includes('rendimiento') || type.includes('yield')) {
    return 'rendimiento'
  }
  if (signedAmount < 0 || type.includes('withdraw') || type.includes('debit')) return 'retiro'
  return 'deposito'
}

function defaultConcept(type: MovementType, rawType: string, accountName: string): string {
  const raw = rawType.toLowerCase()
  if (type === 'rendimiento') return 'Rendimiento acreditado'
  if (type === 'retiro') return `Retiro de ${accountName}`
  if (raw.includes('voluntary')) return 'Depósito al Fondo Voluntario'
  if (raw.includes('contrib')) return `Aportación a ${accountName}`
  return `Depósito en ${accountName}`
}

export function buildMovementViews(items: StatementItem[], accounts: AccountView[]): MovementView[] {
  const byType = new Map(accounts.map((account) => [account.accountType, account]))
  return items.map((item) => {
    const account = byType.get(item.accountType as SavingsAccountType)
    const accountName = account?.name ?? 'Cuenta de ahorro'
    const signedAmount = round2(Number(item.signedAmount) || 0)
    const amount = round2(Math.abs(Number(item.amount) || signedAmount))
    const type = resolveMovementType(item.movementType, signedAmount)
    const note = item.note?.trim()
    return {
      id: item.id,
      date: item.valueDate,
      recognizedAt: item.recognizedAt,
      concept: note || defaultConcept(type, item.movementType, accountName),
      type,
      amount,
      signedAmount,
      accountId: account?.id,
      accountName,
      accountType: item.accountType,
      reference: item.receipt?.receiptNumber ?? item.journalEntry?.entryNumber,
      grossAmount: item.receipt?.grossAmount
        ? Number(item.receipt.grossAmount) || undefined
        : undefined,
      adminFee: item.receipt?.adminFee ? Number(item.receipt.adminFee) || 0 : 0,
      raw: item,
    }
  })
}

export function movementSignedLabel(item: MovementView): string {
  return item.signedAmount === 0 ? '0.00' : String(Math.abs(item.signedAmount).toFixed(2))
}

/** Suma de rendimientos (profit_distribution / interés) de todos los movimientos. */
export function sumInterest(movements: Array<Pick<MovementView, 'type' | 'amount'>>): number {
  return round2(movements.filter((item) => item.type === 'rendimiento').reduce((sum, item) => sum + item.amount, 0))
}

/** Saldo acumulado al cierre de cada uno de los últimos N meses. */
export function buildMonthlyHistory(items: StatementItem[], months = 12): MonthlyHistoryPoint[] {
  if (items.length === 0) return []
  const now = new Date()
  const buckets: MonthlyHistoryPoint[] = []
  for (let offset = months - 1; offset >= 0; offset -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1)
    const key = monthKey(d)
    buckets.push({ key, label: monthLabel(key), balance: 0 })
  }

  const ascending = [...items].sort((a, b) => {
    const dateCompare = a.valueDate.localeCompare(b.valueDate)
    return dateCompare !== 0 ? dateCompare : a.recognizedAt.localeCompare(b.recognizedAt)
  })

  let index = 0
  let running = 0
  for (const bucket of buckets) {
    while (index < ascending.length && monthKey(ascending[index].valueDate) <= bucket.key) {
      running += Number(ascending[index].signedAmount) || 0
      index += 1
    }
    bucket.balance = round2(Math.max(0, running))
  }
  return buckets
}

/** Flujo mensual (depósitos + rendimientos − retiros) para los últimos N meses. */
export function buildMonthlyFlows(items: StatementItem[], months: number): MonthlyFlow[] {
  const now = new Date()
  const buckets: MonthlyFlow[] = []
  for (let offset = months - 1; offset >= 0; offset -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1)
    const key = monthKey(d)
    buckets.push({ key, label: monthLabel(key), deposits: 0, interest: 0, withdrawals: 0, income: 0, net: 0 })
  }
  const byKey = new Map(buckets.map((bucket) => [bucket.key, bucket]))
  for (const item of items) {
    const bucket = byKey.get(monthKey(item.valueDate))
    if (!bucket) continue
    const signed = Number(item.signedAmount) || 0
    const amount = Math.abs(Number(item.amount) || signed)
    const type = resolveMovementType(item.movementType, signed)
    if (type === 'deposito') bucket.deposits = round2(bucket.deposits + amount)
    else if (type === 'rendimiento') bucket.interest = round2(bucket.interest + amount)
    else bucket.withdrawals = round2(bucket.withdrawals + amount)
  }
  for (const bucket of buckets) {
    bucket.income = round2(bucket.deposits + bucket.interest)
    bucket.net = round2(bucket.income - bucket.withdrawals)
  }
  return buckets
}
