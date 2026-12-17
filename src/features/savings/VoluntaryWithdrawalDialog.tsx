import { useEffect, useMemo, useState } from 'react'
import {
  ArrowUpFromLine,
  CheckCircle2,
  Info,
  LockKeyhole,
  Search,
  ShieldAlert,
  Wallet,
} from 'lucide-react'
import {
  Alert,
  Badge,
  Button,
  Field,
  FormGrid,
  Input,
  Modal,
  Select,
  StatusBadge,
  Textarea,
} from '@/components/ui'
import { useMembers } from '@/features/members/hooks'
import {
  useCreateVoluntaryWithdrawal,
  useVoluntaryFund,
} from '@/features/savings/hooks'
import type {
  ContributionReceipt,
  VoluntaryFundRow,
  VoluntaryWithdrawalMeta,
  VoluntaryWithdrawalType,
} from '@/features/savings/api'
import { dateTime, money, todayIso } from '@/lib/format'
import { getErrorMessage } from '@/lib/forms'

type DeliveryMethod = 'cash' | 'bank_transfer'

type MemberRef = {
  id: string
  memberCode?: string
  name?: string
}

type Props = {
  open: boolean
  onClose: () => void
  /** Socio preseleccionado cuando el modal se abre desde la fila de la tabla. */
  member?: MemberRef | null
  onCreated?: (receipt: ContributionReceipt, meta: VoluntaryWithdrawalMeta | null) => void
}

type PickerOption = {
  id: string
  memberCode: string
  name: string
  status?: string
  balance: string
  available: string
  blocked: string
  hasFund: boolean
}

type CreatedWithdrawal = {
  receipt: ContributionReceipt
  meta: VoluntaryWithdrawalMeta | null
  memberName: string
  memberCode: string
  amount: string
  method: DeliveryMethod
  note: string
  closing: boolean
  previousBalance: string
  previousAvailable: string
  newBalance: string
  newAvailable: string
}

const DELIVERY_METHODS: Array<{ value: DeliveryMethod; label: string }> = [
  { value: 'cash', label: 'Efectivo en ventanilla' },
  { value: 'bank_transfer', label: 'Transferencia bancaria' },
]

/** A partir de este monto la observación/motivo es obligatoria en la interfaz. */
const NOTE_REQUIRED_FROM_CENTS = 100_000 // $1,000.00

function toCents(value: string | number | null | undefined): number {
  const parsed = Number(value ?? 0)
  return Number.isFinite(parsed) ? Math.max(Math.round(parsed * 100), 0) : 0
}

function fromCents(cents: number): string {
  return (Math.max(Math.trunc(cents), 0) / 100).toFixed(2)
}

/** Devuelve centavos, `null` si está vacío o `NaN` si el formato es inválido. */
function parseAmount(value: string): number | null {
  const clean = value.trim().replace(',', '.')
  if (!clean) return null
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return Number.NaN
  return Math.round(Number(clean) * 100)
}

function NetSummary({
  row,
  memberStatus,
}: {
  row: VoluntaryFundRow
  memberStatus: string
}) {
  const balanceCents = toCents(row.balance)
  const blockedCents = Math.min(toCents(row.blocked), balanceCents)
  const availableCents = Math.max(Math.min(toCents(row.available), balanceCents - blockedCents), 0)
  const blockedOwnCents = Math.min(toCents(row.blockedOwn), blockedCents)
  const blockedGuarantorCents =
    row.blockedGuarantor !== undefined
      ? Math.min(toCents(row.blockedGuarantor), blockedCents - blockedOwnCents)
      : Math.max(blockedCents - blockedOwnCents, 0)
  const netCapitalCents = Math.max(toCents(row.contributed) - toCents(row.withdrawn), 0)

  return (
    <div className="rounded-xl border border-[#cfe6da] bg-[#f8fbf9] p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.12em] text-[var(--primary)]">
            Resumen del Ahorro Anual
          </p>
          <p className="mt-1 text-xs text-[var(--muted-foreground)]">
            Disponible = (capital aportado {money(fromCents(netCapitalCents))} + rendimientos{' '}
            {money(row.profits)}) − retiros {money(row.withdrawn)} − bloqueo en garantías{' '}
            {money(fromCents(blockedCents))}.
          </p>
        </div>
        <StatusBadge value={memberStatus} />
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-[var(--border)] bg-white p-3">
          <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--muted-foreground)]">
            <Wallet size={13} /> Saldo total
          </p>
          <p className="mt-1.5 text-lg font-semibold tabular-nums">{money(fromCents(balanceCents))}</p>
          <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">
            Aportes {money(row.contributed)} · Retiros {money(row.withdrawn)}
          </p>
        </div>

        <div className="rounded-lg border border-[var(--border)] bg-white p-3">
          <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--muted-foreground)]">
            <LockKeyhole size={13} /> Bloqueado en garantías
          </p>
          <p className="mt-1.5 text-lg font-semibold text-[var(--destructive)] tabular-nums">
            {money(fromCents(blockedCents))}
          </p>
          <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">
            Crédito propio: <strong className="text-[var(--foreground)]">{money(fromCents(blockedOwnCents))}</strong>
            {' · '}
            Como garante: <strong className="text-[var(--foreground)]">{money(fromCents(blockedGuarantorCents))}</strong>
          </p>
          {blockedCents > 0 ? (
            <p className="mt-1 text-[11px] font-medium text-[var(--destructive)]">
              Este monto no puede retirarse bajo ninguna circunstancia.
            </p>
          ) : null}
        </div>

        <div className="rounded-lg border border-[#b9dcc9] bg-[#eef8f2] p-3">
          <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--primary)]">
            <ShieldAlert size={13} /> Saldo máximo disponible
          </p>
          <p className="mt-1.5 text-lg font-semibold text-[var(--primary)] tabular-nums">
            {money(fromCents(availableCents))}
          </p>
          <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">
            Monto máximo que se puede retirar.
          </p>
        </div>
      </div>
    </div>
  )
}

export function VoluntaryWithdrawalDialog({ open, onClose, member, onCreated }: Props) {
  const fund = useVoluntaryFund(open)
  const members = useMembers(
    { page: 1, limit: 100, sort: 'memberCode:asc' },
    open,
  )
  const mutation = useCreateVoluntaryWithdrawal()

  const [selectedMemberId, setSelectedMemberId] = useState('')
  const [pickerOpen, setPickerOpen] = useState(!member)
  const [memberQuery, setMemberQuery] = useState('')
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<DeliveryMethod>('cash')
  const [valueDate, setValueDate] = useState(todayIso())
  const [externalReference, setExternalReference] = useState('')
  const [note, setNote] = useState('')
  const [closing, setClosing] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [confirming, setConfirming] = useState(false)
  const [created, setCreated] = useState<CreatedWithdrawal | null>(null)

  useEffect(() => {
    if (!open) return
    setSelectedMemberId(member?.id ?? '')
    setPickerOpen(!member)
    setMemberQuery('')
    setAmount('')
    setMethod('cash')
    setValueDate(todayIso())
    setExternalReference('')
    setNote('')
    setClosing(false)
    setErrors({})
    setConfirming(false)
    setCreated(null)
    mutation.reset()
    // Solo se reinicia al abrir el modal o cambiar el socio preseleccionado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, member?.id])

  const fundByMember = useMemo(() => {
    const map = new Map<string, VoluntaryFundRow>()
    for (const row of fund.data?.data ?? []) map.set(row.memberId, row)
    return map
  }, [fund.data])

  const pickerOptions = useMemo<PickerOption[]>(() => {
    const map = new Map<string, PickerOption>()

    for (const row of fund.data?.data ?? []) {
      map.set(row.memberId, {
        id: row.memberId,
        memberCode: row.memberCode,
        name: row.memberName,
        status: row.memberStatus,
        balance: row.balance,
        available: row.available,
        blocked: row.blocked,
        hasFund: true,
      })
    }

    for (const candidate of members.data?.data ?? []) {
      if (map.has(candidate.id)) continue
      map.set(candidate.id, {
        id: candidate.id,
        memberCode: candidate.memberCode,
        name: candidate.name,
        status: candidate.status,
        balance: '0.00',
        available: '0.00',
        blocked: '0.00',
        hasFund: false,
      })
    }

    return Array.from(map.values()).sort((a, b) => a.memberCode.localeCompare(b.memberCode))
  }, [fund.data, members.data])

  const filteredOptions = useMemo(() => {
    const term = memberQuery.trim().toLowerCase()
    if (!term) return pickerOptions
    return pickerOptions.filter((option) =>
      `${option.memberCode} ${option.name}`.toLowerCase().includes(term),
    )
  }, [memberQuery, pickerOptions])

  const selectedOption = pickerOptions.find((option) => option.id === selectedMemberId)
  const selectedRow = fundByMember.get(selectedMemberId)
  const selectedName =
    selectedRow?.memberName ??
    selectedOption?.name ??
    (member && member.id === selectedMemberId ? member.name : undefined) ??
    'Socio'
  const selectedCode =
    selectedRow?.memberCode ??
    selectedOption?.memberCode ??
    (member && member.id === selectedMemberId ? member.memberCode : undefined) ??
    ''
  const memberStatus = selectedRow?.memberStatus ?? selectedOption?.status ?? ''

  const balanceCents = toCents(selectedRow?.balance)
  const blockedCents = Math.min(toCents(selectedRow?.blocked), balanceCents)
  const availableCents = selectedRow
    ? Math.max(Math.min(toCents(selectedRow.available), balanceCents - blockedCents), 0)
    : 0

  const isActive = memberStatus === 'active'
  const isWithdrawn = memberStatus === 'withdrawn'
  const canClosing = (isActive || isWithdrawn) && availableCents > 0 && blockedCents === 0
  const canOperate = Boolean(selectedRow) && (isActive || isWithdrawn)

  const parsedCents = parseAmount(amount)
  const validAmountCents =
    parsedCents !== null && Number.isFinite(parsedCents) ? parsedCents : null

  const liveAmountError = useMemo(() => {
    if (!amount.trim() || !selectedRow) return undefined
    if (validAmountCents === null || validAmountCents <= 0) {
      return 'El monto debe ser mayor a $0.00 y tener hasta 2 decimales.'
    }
    if (validAmountCents > availableCents) {
      return `El monto supera el saldo máximo disponible de ${money(fromCents(availableCents))}.${
        blockedCents > 0
          ? ` ${money(fromCents(blockedCents))} bloqueados en garantías no pueden retirarse.`
          : ''
      }`
    }
    return undefined
  }, [amount, availableCents, blockedCents, selectedRow, validAmountCents])

  const noteRequired = closing || (validAmountCents ?? 0) >= NOTE_REQUIRED_FROM_CENTS
  const newAvailableCents = Math.max(availableCents - (validAmountCents ?? 0), 0)
  const newBalanceCents = Math.max(balanceCents - (validAmountCents ?? 0), 0)

  const formBlocked =
    !selectedRow ||
    !canOperate ||
    availableCents <= 0 ||
    validAmountCents === null ||
    validAmountCents <= 0 ||
    validAmountCents > availableCents ||
    (closing ? !canClosing || validAmountCents !== availableCents : !isActive)

  function clearError(key: string) {
    setErrors((current) => {
      if (!current[key]) return current
      const next = { ...current }
      delete next[key]
      return next
    })
  }

  function selectMember(id: string) {
    setSelectedMemberId(id)
    setPickerOpen(false)
    setMemberQuery('')
    setAmount('')
    setMethod('cash')
    setValueDate(todayIso())
    setExternalReference('')
    setNote('')
    setClosing(false)
    setErrors({})
    setConfirming(false)
    mutation.reset()
  }

  function toggleClosing(next: boolean) {
    setClosing(next)
    setConfirming(false)
    setErrors({})
    clearError('amount')
    clearError('note')
    if (next) {
      setAmount(fromCents(availableCents))
    } else if (validAmountCents === availableCents) {
      setAmount('')
    }
  }

  function validate(): { amountCents: number } | null {
    const next: Record<string, string> = {}

    if (!selectedMemberId) {
      next.memberId = 'Selecciona un socio.'
    } else if (!selectedRow) {
      next.memberId = 'El socio seleccionado no tiene cuenta del Ahorro Anual.'
    }

    const amountCents = parseAmount(amount)

    if (selectedRow) {
      if (closing) {
        if (!canClosing) {
          next.withdrawalType =
            blockedCents > 0
              ? `No se puede liquidar: ${money(fromCents(blockedCents))} están bloqueados en garantías.`
              : 'El retiro de cierre solo aplica a socios activos o retirados por renuncia.'
        }
        if (availableCents <= 0) {
          next.amount = next.amount ?? 'El socio no tiene saldo disponible para retirar.'
        } else if (amountCents !== availableCents) {
          next.amount =
            next.amount ?? `La liquidación total debe ser por ${money(fromCents(availableCents))}.`
        }
      } else if (!isActive) {
        next.withdrawalType =
          'Solo los socios en estado Activo pueden realizar retiros parciales. Si es liquidación total por renuncia, marca el retiro de cierre/liquidación.'
      }
    }

    if (amountCents === null) {
      next.amount = next.amount ?? 'Ingresa el monto a retirar.'
    } else if (Number.isNaN(amountCents) || amountCents <= 0) {
      next.amount = next.amount ?? 'El monto debe ser mayor a $0.00 y tener hasta 2 decimales.'
    } else if (selectedRow && amountCents > availableCents) {
      next.amount =
        next.amount ??
        `El monto supera el saldo máximo disponible de ${money(fromCents(availableCents))}.${
          blockedCents > 0
            ? ` ${money(fromCents(blockedCents))} bloqueados en garantías no pueden retirarse.`
            : ''
        }`
    }

    if (method === 'bank_transfer' && !externalReference.trim()) {
      next.externalReference =
        'Ingresa el número de comprobante o referencia bancaria para transferencias.'
    }

    if (noteRequired && note.trim().length < 3) {
      next.note = closing
        ? 'Indica el motivo del retiro de cierre o liquidación por renuncia.'
        : 'Para retiros desde $1,000.00 indica el motivo u observación.'
    }

    setErrors(next)

    if (Object.keys(next).length > 0 || amountCents === null || Number.isNaN(amountCents)) {
      return null
    }

    return { amountCents }
  }

  function review() {
    if (!validate()) return
    setConfirming(true)
  }

  function confirmWithdrawal() {
    if (!selectedRow) return
    const parsed = validate()
    if (!parsed) {
      setConfirming(false)
      return
    }

    const amountMoney = fromCents(parsed.amountCents)
    const withdrawalType: VoluntaryWithdrawalType = closing ? 'closing' : 'partial'

    mutation.mutate(
      {
        input: {
          memberId: selectedMemberId,
          amount: amountMoney,
          method,
          withdrawalType,
          occurredAt: valueDate || undefined,
          externalReference: externalReference.trim() || undefined,
          note: note.trim() || undefined,
        },
      },
      {
        onSuccess: (response) => {
          const meta = response.withdrawal
          setCreated({
            receipt: response.data,
            meta,
            memberName: selectedName,
            memberCode: selectedCode,
            amount: amountMoney,
            method,
            note: note.trim(),
            closing,
            previousBalance: meta?.previousBalance ?? fromCents(balanceCents),
            previousAvailable: meta?.previousAvailable ?? fromCents(availableCents),
            newBalance: meta?.newBalance ?? fromCents(newBalanceCents),
            newAvailable: meta?.newAvailable ?? fromCents(newAvailableCents),
          })
          setConfirming(false)
        },
      },
    )
  }

  const title = created
    ? 'Retiro registrado'
    : confirming
      ? 'Confirmar retiro del Ahorro Anual'
      : 'Registrar retiro del Ahorro Anual'

  const description = created
    ? 'El movimiento quedó registrado en el Ahorro Anual y la tabla se actualizó con los nuevos saldos.'
    : confirming
      ? 'Revisa el impacto del retiro antes de confirmar. La operación se registrará en una transacción atómica.'
      : 'Selecciona el socio, verifica su saldo disponible y registra el egreso con su comprobante.'

  const footer = created ? (
    <>
      <Button variant="secondary" onClick={onClose}>
        Cerrar
      </Button>
      <Button
        icon={<CheckCircle2 size={15} />}
        onClick={() => {
          onCreated?.(created.receipt, created.meta)
          onClose()
        }}
      >
        Ver comprobante
      </Button>
    </>
  ) : confirming ? (
    <>
      <Button
        variant="secondary"
        disabled={mutation.isPending}
        onClick={() => setConfirming(false)}
      >
        Volver
      </Button>
      <Button
        loading={mutation.isPending}
        icon={<ArrowUpFromLine size={15} />}
        onClick={confirmWithdrawal}
      >
        Confirmar retiro
      </Button>
    </>
  ) : (
    <>
      <Button variant="secondary" onClick={onClose}>
        Cancelar
      </Button>
      <Button
        icon={<ArrowUpFromLine size={15} />}
        disabled={formBlocked}
        onClick={review}
      >
        Revisar retiro
      </Button>
    </>
  )

  return (
    <Modal
      open={open}
      onClose={() => {
        if (mutation.isPending) return
        onClose()
      }}
      title={title}
      description={description}
      size="lg"
      footer={footer}
    >
      {created ? (
        <div className="space-y-4">
          <Alert tone="success" title="Retiro registrado correctamente">
            Se registró el retiro de <strong>{money(created.amount)}</strong> y se generó el
            comprobante <strong>{created.receipt.receiptNumber}</strong>.
          </Alert>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--muted)] p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold">
                  {created.memberCode ? `${created.memberCode} · ` : ''}
                  {created.memberName}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">
                  {created.closing
                    ? 'Retiro de cierre / liquidación total por renuncia'
                    : 'Retiro parcial del Ahorro Anual'}
                </p>
              </div>
              <Badge tone={created.closing ? 'amber' : 'blue'}>
                {created.closing ? 'Cierre / liquidación' : 'Retiro parcial'}
              </Badge>
            </div>

            <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-[var(--muted-foreground)]">Monto retirado</dt>
                <dd className="mt-1 font-semibold">{money(created.amount)}</dd>
              </div>
              <div>
                <dt className="text-[var(--muted-foreground)]">Forma de entrega</dt>
                <dd className="mt-1 font-medium">
                  {DELIVERY_METHODS.find((option) => option.value === created.method)?.label}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--muted-foreground)]">Fecha y hora de autorización</dt>
                <dd className="mt-1 font-medium">
                  {dateTime(
                    created.meta?.authorizedAt ??
                      created.receipt.authorizedAt ??
                      created.receipt.createdAt,
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--muted-foreground)]">Usuario autorizador</dt>
                <dd className="mt-1 font-medium">
                  {created.meta?.authorizedBy.name ??
                    created.meta?.authorizedBy.username ??
                    created.receipt.authorizedBy?.name ??
                    created.receipt.authorizedBy?.username ??
                    'Usuario autenticado'}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--muted-foreground)]">Comprobante</dt>
                <dd className="mt-1 font-mono font-semibold">{created.receipt.receiptNumber}</dd>
              </div>
              <div>
                <dt className="text-[var(--muted-foreground)]">Referencia / comprobante bancario</dt>
                <dd className="mt-1 font-medium">
                  {created.receipt.externalReference || 'No aplica'}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-[var(--muted-foreground)]">Observación / motivo</dt>
                <dd className="mt-1 font-medium">{created.note || 'Sin observación'}</dd>
              </div>
            </dl>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#b9dcc9] bg-[#eef8f2] p-4">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--primary)]">
                Nuevo saldo disponible tras retiro
              </p>
              <p className="mt-1.5 text-xl font-semibold text-[var(--primary)] tabular-nums">
                {money(created.newAvailable)}
              </p>
              <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">
                Antes: {money(created.previousAvailable)}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-white p-4">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--muted-foreground)]">
                Nuevo saldo total
              </p>
              <p className="mt-1.5 text-xl font-semibold tabular-nums">
                {money(created.newBalance)}
              </p>
              <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">
                Antes: {money(created.previousBalance)}
              </p>
            </div>
          </div>
        </div>
      ) : confirming && selectedRow ? (
        <div className="space-y-4">
          {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}

          <div className="rounded-xl border border-[var(--border)] bg-[var(--muted)] p-4">
            <p className="text-sm font-semibold">
              {selectedCode ? `${selectedCode} · ` : ''}
              {selectedName}
            </p>
            <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-[var(--muted-foreground)]">Tipo de retiro</dt>
                <dd className="mt-1 font-medium">
                  {closing
                    ? 'Cierre / liquidación total por renuncia'
                    : 'Retiro parcial (socio activo)'}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--muted-foreground)]">Monto a retirar</dt>
                <dd className="mt-1 font-semibold">{money(amount)}</dd>
              </div>
              <div>
                <dt className="text-[var(--muted-foreground)]">Forma de entrega</dt>
                <dd className="mt-1 font-medium">
                  {DELIVERY_METHODS.find((option) => option.value === method)?.label}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--muted-foreground)]">Fecha valor</dt>
                <dd className="mt-1 font-medium">{valueDate}</dd>
              </div>
              <div>
                <dt className="text-[var(--muted-foreground)]">Referencia / comprobante</dt>
                <dd className="mt-1 font-medium">{externalReference.trim() || 'No aplica'}</dd>
              </div>
              <div>
                <dt className="text-[var(--muted-foreground)]">Bloqueado en garantías (no se toca)</dt>
                <dd className="mt-1 font-medium">{money(fromCents(blockedCents))}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-[var(--muted-foreground)]">Observación / motivo</dt>
                <dd className="mt-1 font-medium">{note.trim() || 'Sin observación'}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-[#b9dcc9] bg-[#eef8f2] p-4">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--primary)]">
              Impacto del retiro
            </p>
            <p className="mt-1.5 text-sm font-semibold text-[var(--primary)]">
              Nuevo saldo disponible tras retiro: {money(fromCents(newAvailableCents))}
            </p>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">
              Saldo total: {money(fromCents(balanceCents))} → {money(fromCents(newBalanceCents))}
              {' · '}
              Disponible: {money(fromCents(availableCents))} → {money(fromCents(newAvailableCents))}
            </p>
          </div>

          <Alert tone="info" title="Registro contable y auditoría">
            Se generará el asiento contable del egreso, el movimiento{' '}
            <strong>RETIRO</strong> del Ahorro Anual, la fecha y hora de autorización, el
            usuario que aprueba, la forma de entrega y el comprobante secuencial. La operación se
            ejecuta en una sola transacción: si alguna validación falla, no se descuenta nada.
          </Alert>
        </div>
      ) : (
        <div className="space-y-4">
          {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}

          <Field
            label="Socio"
            required
            error={errors.memberId}
            hint="Busca por código o nombre. Se muestran el saldo total y el disponible para retiro."
          >
            {selectedMemberId && !pickerOpen ? (
              <div className="rounded-lg border border-[var(--border)] bg-[var(--muted)] px-3 py-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">
                      {selectedCode ? `${selectedCode} · ` : ''}
                      {selectedName}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">
                      {selectedRow
                        ? `Saldo total ${money(selectedRow.balance)} · Disponible ${money(selectedRow.available)}`
                        : fund.isPending
                          ? 'Cargando saldo del socio…'
                          : 'Sin cuenta del Ahorro Anual'}
                    </p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => setPickerOpen(true)}>
                    Cambiar
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="relative">
                  <Search
                    size={14}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]"
                  />
                  <Input
                    className="pl-8"
                    value={memberQuery}
                    onChange={(event) => setMemberQuery(event.target.value)}
                    placeholder="Buscar socio por código o nombre…"
                    aria-label="Buscar socio"
                    autoFocus
                  />
                </div>
                <div className="max-h-56 overflow-y-auto rounded-lg border border-[var(--border)] bg-white">
                  {fund.isPending || members.isPending ? (
                    <p className="px-3 py-4 text-center text-xs text-[var(--muted-foreground)]">
                      Cargando socios…
                    </p>
                  ) : filteredOptions.length === 0 ? (
                    <p className="px-3 py-4 text-center text-xs text-[var(--muted-foreground)]">
                      No encontramos socios con ese criterio.
                    </p>
                  ) : (
                    filteredOptions.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        className="flex w-full items-center justify-between gap-3 border-b border-[var(--border)] px-3 py-2 text-left transition last:border-b-0 hover:bg-[var(--muted)]"
                        onClick={() => selectMember(option.id)}
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium">
                            {option.memberCode} · {option.name}
                          </span>
                          <span className="block text-[11px] text-[var(--muted-foreground)]">
                            {option.status === 'withdrawn'
                              ? 'Retirado · solo cierre/liquidación'
                              : option.hasFund
                                ? 'Seleccionar socio'
                                : 'Sin cuenta del Ahorro Anual'}
                          </span>
                        </span>
                        <span className="shrink-0 text-right text-[11px]">
                          <span className="block">
                            Saldo <strong>{money(option.balance)}</strong>
                          </span>
                          <span className="block text-[var(--muted-foreground)]">
                            Disp. {money(option.available)}
                          </span>
                        </span>
                      </button>
                    ))
                  )}
                </div>
                {fund.isFetching ? (
                  <p className="text-[11px] text-[var(--muted-foreground)]">
                    Actualizando saldos del Ahorro Anual…
                  </p>
                ) : null}
              </div>
            )}
          </Field>

          {selectedRow ? <NetSummary row={selectedRow} memberStatus={memberStatus} /> : null}

          {selectedMemberId && !selectedRow && !fund.isPending ? (
            <Alert tone="warning" title="Sin cuenta del Ahorro Anual">
              El socio seleccionado no registra una cuenta del Ahorro Anual, por lo que su
              disponible para retiro es $0.00 y no es posible registrar un retiro.
            </Alert>
          ) : null}

          {selectedRow && !canOperate ? (
            <Alert tone="warning" title="Estado del socio no habilitado">
              El socio está en estado <strong>{memberStatus || 'desconocido'}</strong>. Solo se
              permite retiro a socios <strong>Activos</strong> (parcial o cierre por renuncia) o
              en estado <strong>Retirado</strong> (cierre/liquidación por renuncia).
            </Alert>
          ) : null}

          {selectedRow && isWithdrawn ? (
            <Alert
              tone={canClosing ? 'info' : 'warning'}
              title="Socio en estado Retirado (renuncia)"
            >
              {canClosing ? (
                <>
                  Para procesar la liquidación total marca la opción{' '}
                  <strong>Retiro de cierre / liquidación total por renuncia</strong>. Se retirará
                  el 100% del disponible ({money(fromCents(availableCents))}) y se registrará como
                  retiro de cierre.
                </>
              ) : blockedCents > 0 ? (
                <>
                  No es posible liquidar el Ahorro Anual mientras existan{' '}
                  <strong>{money(fromCents(blockedCents))}</strong> bloqueados en garantías. El
                  saldo bloqueado no puede retirarse.
                </>
              ) : (
                'El socio no tiene saldo disponible para liquidar en el Ahorro Anual.'
              )}
            </Alert>
          ) : null}

          {selectedRow && isActive && blockedCents > 0 ? (
            <Alert tone="info" title="Saldo bloqueado en garantías">
              <span className="flex items-start gap-1.5">
                <Info size={14} className="mt-0.5 shrink-0" />
                <span>
                  {money(fromCents(blockedCents))} están comprometidos como garantía (crédito
                  propio {money(fromCents(toCents(selectedRow.blockedOwn)))} · como garante{' '}
                  {money(
                    fromCents(
                      Math.max(blockedCents - Math.min(toCents(selectedRow.blockedOwn), blockedCents), 0),
                    ),
                  )}
                  ). Solo puedes retirar hasta {money(fromCents(availableCents))}.
                </span>
              </span>
            </Alert>
          ) : null}

          {selectedRow && availableCents <= 0 && canOperate ? (
            <Alert tone="warning" title="Sin saldo disponible para retiro">
              El Disponible para retiro del socio es $0.00. No es posible registrar un retiro.
            </Alert>
          ) : null}

          {selectedRow && canOperate ? (
            <div className="rounded-lg border border-[var(--border)] px-3 py-2.5">
              <label
                className={`flex items-start gap-2.5 text-xs ${
                  canClosing ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'
                }`}
              >
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 accent-[var(--primary)]"
                  checked={closing}
                  disabled={!canClosing && !closing}
                  onChange={(event) => toggleClosing(event.target.checked)}
                />
                <span>
                  <span className="block font-semibold text-[var(--foreground)]">
                    Retiro de cierre / liquidación total por renuncia
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-relaxed text-[var(--muted-foreground)]">
                    {canClosing
                      ? 'Marca esta opción para dejar constancia de que el retiro liquida la totalidad del Ahorro Anual por renuncia del socio.'
                      : isActive || isWithdrawn
                        ? 'No disponible: el socio mantiene saldo bloqueado en garantías.'
                        : 'Disponible solo para socios activos o retirados por renuncia.'}
                  </span>
                </span>
              </label>
            </div>
          ) : null}

          {errors.withdrawalType ? (
            <Alert tone="error">{errors.withdrawalType}</Alert>
          ) : null}

          <FormGrid>
            <Field
              label="Monto a retirar ($)"
              required
              error={errors.amount ?? liveAmountError}
              hint={
                selectedRow
                  ? closing
                    ? 'Liquidación total: se retira automáticamente el 100% del disponible.'
                    : `Máximo disponible para retiro: ${money(fromCents(availableCents))}. Monto mayor a $0.00.`
                  : 'Selecciona un socio para conocer su disponible.'
              }
            >
              <div className="space-y-2">
                <Input
                  type="number"
                  min="0.01"
                  step="0.01"
                  inputMode="decimal"
                  value={amount}
                  readOnly={closing}
                  disabled={!selectedRow || !canOperate}
                  onChange={(event) => {
                    setAmount(event.target.value)
                    setConfirming(false)
                    clearError('amount')
                  }}
                  placeholder="0.00"
                  aria-invalid={Boolean(errors.amount ?? liveAmountError)}
                />
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={
                    !selectedRow ||
                    !canOperate ||
                    availableCents <= 0 ||
                    (isWithdrawn && !canClosing)
                  }
                  onClick={() => {
                    setAmount(fromCents(availableCents))
                    setConfirming(false)
                    clearError('amount')
                    clearError('note')
                    if (isWithdrawn && canClosing) setClosing(true)
                  }}
                >
                  Retirar todo el disponible ({money(fromCents(availableCents))})
                </Button>
              </div>
            </Field>

            <Field label="Forma de entrega" required error={errors.method}>
              <Select
                value={method}
                disabled={!selectedRow || !canOperate}
                onChange={(event) => {
                  setMethod(event.target.value as DeliveryMethod)
                  setConfirming(false)
                  clearError('externalReference')
                }}
              >
                {DELIVERY_METHODS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Fecha valor" error={errors.occurredAt}>
              <Input
                type="date"
                value={valueDate}
                onChange={(event) => {
                  setValueDate(event.target.value)
                  setConfirming(false)
                }}
              />
            </Field>

            <Field
              label={
                method === 'bank_transfer'
                  ? 'Número de comprobante / referencia bancaria'
                  : 'Número de comprobante / referencia (opcional)'
              }
              required={method === 'bank_transfer'}
              error={errors.externalReference}
              hint={
                method === 'bank_transfer'
                  ? 'Obligatorio para transferencias. Se guarda en el comprobante y en el asiento contable.'
                  : 'El comprobante secuencial COM se genera automáticamente; puedes registrar una referencia adicional.'
              }
            >
              <Input
                value={externalReference}
                maxLength={120}
                onChange={(event) => {
                  setExternalReference(event.target.value)
                  setConfirming(false)
                  clearError('externalReference')
                }}
                placeholder={method === 'bank_transfer' ? 'Ej. 0012345678' : 'Opcional'}
              />
            </Field>
          </FormGrid>

          <Field
            label="Observación / Motivo del retiro"
            required={noteRequired}
            error={errors.note}
            hint={
              closing
                ? 'Obligatoria para el retiro de cierre/liquidación por renuncia.'
                : noteRequired
                  ? 'Obligatoria para retiros desde $1,000.00.'
                  : 'Opcional. Ej. Retiro parcial, retiro de rendimientos, necesidad personal.'
            }
          >
            <Textarea
              rows={2}
              maxLength={900}
              value={note}
              onChange={(event) => {
                setNote(event.target.value)
                setConfirming(false)
                clearError('note')
              }}
              placeholder={
                closing
                  ? 'Ej. Renuncia del socio y liquidación total del Ahorro Anual'
                  : 'Ej. Retiro parcial del disponible'
              }
            />
          </Field>

          <Alert tone="info" title="Controles que aplica el sistema">
            <span className="flex items-start gap-1.5">
              <Info size={14} className="mt-0.5 shrink-0" />
              <span>
                El monto debe ser mayor a $0.00 y no puede superar el Disponible para retiro. El
                saldo bloqueado por crédito propio o por ser garante de otro socio no se retira. Se
                valida la liquidez de la caja del fondo y se registra la operación en una
                transacción atómica.
              </span>
            </span>
          </Alert>
        </div>
      )}
    </Modal>
  )
}
