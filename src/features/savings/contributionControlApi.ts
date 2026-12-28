import { membersApi } from '@/features/members/api'
import { savingsApi, type ContributionReceipt } from '@/features/savings/api'
import { treasuryApi, type Movement } from '@/features/treasury/api'
import { MONTHS_LONG, formatDateLong, money, round2, toDateInput } from '@/lib/agroFormat'

/**
 * Control mensual de aportes al Fondo de la Caja.
 *
 * Se apoya únicamente en endpoints reales de ASOCIA:
 * - `/members` para el padrón activo y teléfonos.
 * - `/funds/savings/movements?sourceType=savings_deposit` para los depósitos
 *   del período (un solo listado paginado).
 * - `/savings/contributions/:id/receipt` para el número de comprobante.
 */

export type ContributionStatus = 'paid' | 'pending'

export type ControlRow = {
  memberId: string
  memberCode: string
  name: string
  phone: string | null
  status: ContributionStatus
  /** Total aportado en el período (suma de depósitos del socio). */
  totalAmount: number
  /** Fecha del último depósito del período. */
  lastDate: string | null
  /** Comprobante del último depósito del período. */
  receiptId: string | null
  receiptNumber: string | null
  depositsCount: number
}

export type ContributionControlData = {
  period: string
  rows: ControlRow[]
}

export type ContributionWhatsAppInput = {
  memberName: string
  period: string
  amount: number
  receiptNumber: string
  date: string
}

export type DepositEvent = {
  date: string
  receiptId: string | null
  entryNumber: string
}

export function currentPeriodValue(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function periodRange(period: string): { from: string; to: string } {
  const [yearStr, monthStr] = period.split('-')
  const year = Number(yearStr)
  const month = Number(monthStr)
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return {
    from: `${period}-01`,
    to: `${period}-${String(lastDay).padStart(2, '0')}`,
  }
}

export function periodTitle(period: string): string {
  const [year, month] = period.split('-').map(Number)
  const label = `${MONTHS_LONG[(month || 1) - 1] ?? ''} ${year ?? ''}`.trim()
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function periodMessageLabel(period: string): string {
  const [year, month] = period.split('-').map(Number)
  return `${MONTHS_LONG[(month || 1) - 1] ?? ''} ${year ?? ''}`.trim()
}

/** Fecha sugerida dentro del período: hoy si es el mes actual, cierre si es pasado. */
export function defaultContributionDate(period: string): string {
  const today = new Date()
  const current = currentPeriodValue(today)
  if (period === current) return toDateInput(today)
  const { from, to } = periodRange(period)
  return period < current ? to : from
}

export function buildContributionWhatsAppMessage(input: ContributionWhatsAppInput): string {
  const mesAnio = periodMessageLabel(input.period)
  return `Hola ${input.memberName}, la Caja de Ahorro Innovación del Agro confirma tu aporte del período ${mesAnio} en el Fondo de la Caja por ${money(input.amount)}. Comprobante: ${input.receiptNumber}. Fecha: ${formatDateLong(input.date)}. ¡Gracias por tu puntualidad!`
}

type ActiveMember = {
  id: string
  memberCode: string
  name: string
  phone: string | null
}

async function fetchActiveMembers(): Promise<ActiveMember[]> {
  const items: ActiveMember[] = []
  let page = 1
  let totalPages = 1

  do {
    const response = await membersApi.list({
      page,
      limit: 100,
      status: 'active',
      sort: 'memberCode:asc',
    })
    for (const member of response.data ?? []) {
      items.push({
        id: member.id,
        memberCode: member.memberCode,
        name: member.name,
        phone: member.primaryPhone,
      })
    }
    totalPages = response.meta?.totalPages ?? 1
    page += 1
  } while (page <= totalPages && page <= 20)

  return items
}

async function fetchPeriodDeposits(period: string): Promise<Movement[]> {
  const { from, to } = periodRange(period)

  async function fetchBySourceType(sourceType: string): Promise<Movement[]> {
    const items: Movement[] = []
    let page = 1
    let totalPages = 1

    do {
      const response = await treasuryApi.movements('savings', {
        page,
        limit: 100,
        from,
        to,
        sourceType,
      })
      items.push(...(response.data ?? []))
      totalPages = response.meta?.totalPages ?? 1
      page += 1
    } while (page <= totalPages && page <= 20)

    return items
  }

  // El Ahorro Mensual puede registrarse en el Fondo de la Caja
  // (`savings_deposit`) o en Certificados de Aportación
  // (`savings_contribution`). Ambos movimientos liquidan el período.
  const [deposits, contributions] = await Promise.all([
    fetchBySourceType('savings_deposit'),
    fetchBySourceType('savings_contribution'),
  ])

  const unique = new Map<string, Movement>()
  for (const item of [...deposits, ...contributions]) unique.set(item.id, item)
  return [...unique.values()]
}

type GroupedDeposits = {
  totalAmount: number
  events: DepositEvent[]
}

function groupDepositsByMember(movements: Movement[]): Map<string, GroupedDeposits> {
  const grouped = new Map<string, GroupedDeposits>()

  for (const entry of movements) {
    // La línea de crédito al socio es la que acredita el Fondo de la Caja.
    const memberCreditLine = entry.lines.find(
      (line) => line.member && Number(line.credit) > 0,
    )
    const member = memberCreditLine?.member
    if (!member || !memberCreditLine) continue

    const amount = round2(Number(memberCreditLine.credit) || 0)
    if (amount <= 0) continue

    const current = grouped.get(member.id) ?? { totalAmount: 0, events: [] }
    current.totalAmount = round2(current.totalAmount + amount)
    current.events.push({
      date: entry.bookedOn,
      receiptId: entry.sourceId,
      entryNumber: entry.entryNumber,
    })
    grouped.set(member.id, current)
  }

  return grouped
}

function latestEvent(events: DepositEvent[]): DepositEvent {
  return events.reduce((latest, event) => (event.date > latest.date ? event : latest), events[0])
}

export async function fetchContributionControl(period: string): Promise<ContributionControlData> {
  const [members, movements] = await Promise.all([
    fetchActiveMembers(),
    fetchPeriodDeposits(period),
  ])
  const grouped = groupDepositsByMember(movements)

  const paidMemberIds = members
    .filter((member) => grouped.has(member.id))
    .map((member) => member.id)

  const receipts = new Map<string, ContributionReceipt>()
  await Promise.all(
    paidMemberIds.map(async (memberId) => {
      const group = grouped.get(memberId)
      if (!group) return
      const receiptId = latestEvent(group.events).receiptId
      if (!receiptId) return
      try {
        const response = await savingsApi.receipt(receiptId)
        if (response.data) receipts.set(memberId, response.data)
      } catch {
        // El comprobante es informativo; si falla su lectura no se cae el control.
      }
    }),
  )

  const rows: ControlRow[] = members.map((member) => {
    const group = grouped.get(member.id)
    if (!group) {
      return {
        memberId: member.id,
        memberCode: member.memberCode,
        name: member.name,
        phone: member.phone,
        status: 'pending',
        totalAmount: 0,
        lastDate: null,
        receiptId: null,
        receiptNumber: null,
        depositsCount: 0,
      }
    }

    const latest = latestEvent(group.events)
    const receipt = receipts.get(member.id)
    return {
      memberId: member.id,
      memberCode: member.memberCode,
      name: member.name,
      phone: member.phone,
      status: 'paid',
      totalAmount: group.totalAmount,
      lastDate: latest.date,
      receiptId: latest.receiptId,
      receiptNumber: receipt?.receiptNumber ?? null,
      depositsCount: group.events.length,
    }
  })

  return { period, rows }
}
