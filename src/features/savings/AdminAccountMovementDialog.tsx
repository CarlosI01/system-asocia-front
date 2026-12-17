import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownToLine, ArrowUpFromLine, CheckCircle2, Info, MessageCircle, Search } from 'lucide-react'
import {
  Alert,
  Badge,
  Button,
  Field,
  FormGrid,
  Input,
  Modal,
  Select,
  Textarea,
} from '@/components/ui'
import { useConfiguration } from '@/features/configuration/hooks'
import { useMemberDetail, useMembers } from '@/features/members/hooks'
import {
  useCreateAccountMovement,
  useMemberSavings,
  useVoluntaryFund,
} from '@/features/savings/hooks'
import type {
  AccountMovementDirection,
  ContributionReceipt,
  SavingsAccountType,
  VoluntaryFundRow,
} from '@/features/savings/api'
import {
  accountMovementMethods,
  accountMovementSchema,
  permanenceCommitmentLabels,
  permanenceCommitments,
  savingsAccountLabels,
  savingsAccountTypes,
} from '@/features/savings/schemas'
import { ACTIVE_ACCOUNT_TYPE, isVisibleAccountType } from '@/lib/agroMappers'
import { currentPeriod, dateOnly, money, number, todayIso } from '@/lib/format'
import { getErrorMessage, useZodForm } from '@/lib/forms'
import {
  buildReceiptWhatsAppMessage,
  normalizeEcuadorPhone,
  sendWhatsAppMessage,
} from '@/lib/whatsapp'

const methodLabels: Record<(typeof accountMovementMethods)[number], string> = {
  cash: 'EFECTIVO',
  bank_transfer: 'TRANSFERENCIA',
}

type MemberRef = {
  id: string
  memberCode: string
  name: string
  phone?: string | null
}

type CreatedMovement = {
  receipt: ContributionReceipt
  memberId: string
  memberName: string
  memberCode: string
  phone: string | null
  accountType: SavingsAccountType
  accountLabel: string
  direction: AccountMovementDirection
  balance?: string | null
  medioPago: string
  valueDate: string
  externalReference?: string
}

type Props = {
  open: boolean
  onClose: () => void
  /** Socio fijo (ficha del socio). Si se omite, el modal muestra un buscador. */
  member?: MemberRef
  initialAccountType?: SavingsAccountType
  initialDirection?: AccountMovementDirection
  /** Fija la cuenta y evita cambiarla, por ejemplo al abrir desde Ahorro Anual. */
  lockAccountType?: boolean
  /** Fija la dirección del movimiento (p. ej. solo aportes desde Ahorro Anual). */
  lockDirection?: boolean
  onCreated?: (receipt: ContributionReceipt) => void
}

function ruleHint(
  accountType: SavingsAccountType,
  direction: AccountMovementDirection,
): string {
  if (accountType === 'contribution_certificate') {
    return 'Los Certificados de Aportación son capital social obligatorio: solo admiten depósitos y actualizan la obligación del período.'
  }

  if (accountType === 'ordinary_savings') {
    return direction === 'withdrawal'
      ? 'El retiro del Fondo de la Caja solo está disponible en el mes de cierre anual y sobre el saldo no bloqueado.'
      : 'El depósito se acredita al Fondo de la Caja del socio y conserva la fecha valor indicada.'
  }

  return direction === 'withdrawal'
    ? 'El retiro valida la permanencia mínima del Ahorro Anual, la liquidez de caja y que el monto no esté comprometido como garantía. Se descuenta automáticamente el Gasto Administrativo configurado y se registra como ingreso de la Caja.'
    : 'La aportación anual valida el mínimo configurado, conserva la fecha valor y se acredita al Ahorro Anual del socio.'
}

function initialVisibleAccountType(type: SavingsAccountType): SavingsAccountType {
  return isVisibleAccountType(type) ? type : ACTIVE_ACCOUNT_TYPE
}

export function AdminAccountMovementDialog({
  open,
  onClose,
  member,
  initialAccountType = 'ordinary_savings',
  initialDirection = 'deposit',
  lockAccountType = false,
  lockDirection = false,
  onCreated,
}: Props) {
  const mutation = useCreateAccountMovement()
  const configuration = useConfiguration()
  const needsMemberPicker = !member
  const members = useMembers(
    { page: 1, limit: 100, sort: 'memberCode:asc' },
    open && needsMemberPicker,
  )
  // Se consulta también cuando el socio viene fijo desde la ficha, para mostrar
  // capital, rendimientos y disponible antes de un retiro del Ahorro Anual.
  const fund = useVoluntaryFund(open)
  const fixedMemberDetail = useMemberDetail(member?.id ?? null, Boolean(member && !member.phone))
  const appliedAmountKey = useRef<string | null>(null)
  const lastSuggestedAmount = useRef<string>('')
  const [memberQuery, setMemberQuery] = useState('')
  const [created, setCreated] = useState<CreatedMovement | null>(null)
  const visibleAccountTypes = savingsAccountTypes.filter((accountType) =>
    isVisibleAccountType(accountType),
  )
  const safeInitialAccountType = initialVisibleAccountType(initialAccountType)
  const form = useZodForm(accountMovementSchema, {
    memberId: member?.id ?? '',
    accountType: safeInitialAccountType,
    direction:
      safeInitialAccountType === 'contribution_certificate' &&
      initialDirection === 'withdrawal'
        ? 'deposit'
        : initialDirection,
    amount: '',
    method: 'cash',
    valueDate: todayIso(),
    period: currentPeriod(),
    externalReference: '',
    commitment: 'free',
    note: '',
  })

  const selectedMemberId = form.values.memberId || member?.id || ''
  const memberSavings = useMemberSavings(selectedMemberId || null)

  const fundByMember = useMemo(() => {
    const map = new Map<string, VoluntaryFundRow>()
    for (const row of fund.data?.data ?? []) map.set(row.memberId, row)
    return map
  }, [fund.data])

  const selectableMembers = useMemo(
    () =>
      (members.data?.data ?? []).filter(
        (row) => row.status !== 'withdrawn' && row.status !== 'deceased',
      ),
    [members.data],
  )

  const filteredMembers = useMemo(() => {
    const term = memberQuery.trim().toLowerCase()
    if (!term) return selectableMembers
    return selectableMembers.filter((row) =>
      `${row.memberCode} ${row.name}`.toLowerCase().includes(term),
    )
  }, [memberQuery, selectableMembers])

  const selectedMember: MemberRef | null =
    member ??
    (() => {
      const row = selectableMembers.find((candidate) => candidate.id === form.values.memberId)
      return row
        ? {
            id: row.id,
            memberCode: row.memberCode,
            name: row.name,
            phone: row.primaryPhone,
          }
        : null
    })()
  const selectedFund = selectedMember ? fundByMember.get(selectedMember.id) : undefined
  const memberPhone =
    selectedMember?.phone ??
    fixedMemberDetail.data?.contacts.find(
      (contact) => contact.kind === 'phone' || contact.kind === 'mobile',
    )?.value ??
    null
  const voluntaryBalance =
    selectedFund?.balance ?? memberSavings.data?.balances.voluntaryCreditFund
  const voluntaryAvailable =
    selectedFund?.available ?? memberSavings.data?.balances.available.voluntaryCreditFund
  const voluntaryProfits = selectedFund?.profits ?? '0.00'
  const voluntaryBlocked = selectedFund?.blocked

  const certificate = form.values.accountType === 'contribution_certificate'
  const voluntary = form.values.accountType === 'voluntary_credit_fund'
  const voluntaryDeposit = voluntary && form.values.direction === 'deposit'
  const voluntaryWithdrawal = voluntary && form.values.direction === 'withdrawal'
  const transfer = form.values.method === 'bank_transfer'

  const availableNumber = Math.max(Number(voluntaryAvailable ?? 0), 0)
  const profitsNumber = Math.max(Number(voluntaryProfits ?? 0), 0)
  const quickProfitsAmount = Math.min(profitsNumber, availableNumber)
  const quickAvailableAmount = availableNumber

  useEffect(() => {
    const config = configuration.data
    if (!config) return

    const key = `${form.values.accountType}:${form.values.direction}:${config.updatedAt}`
    if (appliedAmountKey.current === key) return
    appliedAmountKey.current = key

    // El retiro no se precarga con el mínimo de aportación.
    if (form.values.direction === 'withdrawal') return

    const suggested =
      form.values.accountType === 'contribution_certificate'
        ? config.montoAportacionMensual
        : form.values.accountType === 'voluntary_credit_fund'
          ? config.montoMinimoFondoVoluntario
          : ''

    if (!suggested) return
    // No sobrescribe un monto que el administrador ya escribió.
    if (form.values.amount && form.values.amount !== lastSuggestedAmount.current) return

    form.setValue('amount', suggested)
    lastSuggestedAmount.current = suggested
    // Solo se sincroniza el monto sugerido al cambiar de cuenta, dirección o configuración.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configuration.data, form.values.accountType, form.values.direction])

  useEffect(() => {
    if (!open) setCreated(null)
  }, [open])

  function balanceForAccount(accountType: SavingsAccountType): string | undefined {
    const balances = memberSavings.data?.balances
    if (!balances) return undefined

    if (accountType === 'contribution_certificate') return balances.contributionCertificate
    if (accountType === 'ordinary_savings') return balances.ordinarySavings
    return balances.voluntaryCreditFund
  }

  useEffect(() => {
    if (!created) return
    const nextBalance = balanceForAccount(created.accountType)
    if (!nextBalance) return

    setCreated((current) =>
      current && current.balance !== nextBalance ? { ...current, balance: nextBalance } : current,
    )
    // La caché de saldos se invalida al registrar el movimiento y el saldo
    // mostrado se actualiza en cuanto llega la respuesta del backend.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [created, memberSavings.data])

  function changeAccountType(value: SavingsAccountType) {
    form.setValue('accountType', value)
    if (value === 'contribution_certificate' && form.values.direction === 'withdrawal') {
      form.setValue('direction', 'deposit')
    }
  }

  function applyQuickAmount(amount: number, note: string) {
    form.setValue('amount', amount.toFixed(2))
    form.setValue('note', note)
  }

  function submit() {
    const parsed = form.validate()
    if (!parsed) return

    const noteParts: string[] = []
    if (parsed.note?.trim()) noteParts.push(parsed.note.trim())

    if (parsed.accountType === 'voluntary_credit_fund' && parsed.direction === 'deposit') {
      const commitment = parsed.commitment || 'free'
      noteParts.push(
        `Compromiso de permanencia: ${permanenceCommitmentLabels[commitment]}`,
      )
    }

    const composedNote = noteParts.filter(Boolean).join(' · ').slice(0, 1000)

    mutation.mutate(
      {
        input: {
          memberId: parsed.memberId,
          accountType: parsed.accountType,
          direction: parsed.direction,
          amount: parsed.amount,
          method: parsed.method,
          valueDate: parsed.valueDate,
          period:
            parsed.accountType === 'contribution_certificate'
              ? parsed.period || parsed.valueDate.slice(0, 7)
              : undefined,
          externalReference: parsed.externalReference?.trim() || undefined,
          note: composedNote || undefined,
        },
      },
      {
        onSuccess: (response) => {
          setCreated({
            receipt: response.data,
            memberId: parsed.memberId,
            memberName: selectedMember?.name ?? 'Socio',
            memberCode: selectedMember?.memberCode ?? '',
            phone: memberPhone,
            accountType: parsed.accountType,
            accountLabel: savingsAccountLabels[parsed.accountType],
            direction: parsed.direction,
            balance: balanceForAccount(parsed.accountType),
            medioPago: methodLabels[parsed.method],
            valueDate: parsed.valueDate,
            externalReference: parsed.externalReference?.trim() || undefined,
          })
        },
      },
    )
  }

  function sendCreatedReceipt() {
    if (!created) return
    const receipt = created.receipt
    sendWhatsAppMessage({
      phone: created.phone,
      memberName: created.memberName,
      message: buildReceiptWhatsAppMessage({
        memberName: created.memberName,
        memberCode: created.memberCode,
        receiptNumber: receipt.receiptNumber,
        accountLabel: created.accountLabel,
        amount: money(receipt.amount),
        medioPago: receipt.medioPago ?? created.medioPago,
        valueDate: receipt.receivedOn ? dateOnly(receipt.receivedOn) : dateOnly(created.valueDate),
        balance: created.balance ? money(created.balance) : undefined,
        operation:
          created.direction === 'deposit'
            ? `Depósito · ${created.accountLabel}`
            : `Retiro · ${created.accountLabel}`,
        capital: money(receipt.capital ?? receipt.amount),
        interest: money(receipt.interest),
        penalty: money(receipt.penalty),
        reference: created.externalReference ?? receipt.externalReference ?? null,
        status: 'VALIDADO',
      }),
    })
  }

  const title = created
    ? 'Movimiento registrado'
    : voluntary
      ? form.values.direction === 'deposit'
        ? 'Aporte al Ahorro Anual'
        : 'Retiro del Ahorro Anual'
      : 'Movimiento de cuenta del socio'

  const description = created
    ? `Comprobante ${created.receipt.receiptNumber}. Puedes enviarlo al socio por WhatsApp o abrir el detalle completo.`
    : voluntary
      ? form.values.direction === 'deposit'
        ? 'Registra el aporte con respaldo financiero: socio, monto, medio de pago, fecha valor, permanencia y comprobante SEPS.'
        : 'El retiro se valida contra el saldo disponible del Ahorro Anual, la permanencia mínima, las garantías vigentes y el Gasto Administrativo configurado.'
      : 'Registra depósitos y retiros del Fondo de la Caja. El comprobante se genera como COM-YYYY-NNNNNN.'

  return (
    <Modal
      open={open}
      onClose={() => {
        setCreated(null)
        onClose()
      }}
      title={title}
      description={description}
      size="lg"
      footer={
        created ? (
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setCreated(null)
                onClose()
              }}
            >
              Cerrar
            </Button>
            <Button
              variant="secondary"
              icon={<MessageCircle size={15} />}
              onClick={sendCreatedReceipt}
            >
              Enviar comprobante por WhatsApp
            </Button>
            <Button
              icon={<CheckCircle2 size={15} />}
              onClick={() => {
                onCreated?.(created.receipt)
                setCreated(null)
                onClose()
              }}
            >
              Ver comprobante
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button
              loading={mutation.isPending}
              icon={
                form.values.direction === 'deposit' ? (
                  <ArrowDownToLine size={15} />
                ) : (
                  <ArrowUpFromLine size={15} />
                )
              }
              onClick={submit}
            >
              {form.values.direction === 'deposit'
                ? voluntary
                  ? 'Registrar aporte'
                  : 'Registrar depósito'
                : 'Registrar retiro'}
            </Button>
          </>
        )
      }
    >
      {created ? (
        <div className="space-y-4">
          <Alert tone="success" title="Comprobante emitido">
            El movimiento se registró correctamente y generó el comprobante{' '}
            <strong>{created.receipt.receiptNumber}</strong>.
          </Alert>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--muted)] p-4">
            <p className="text-sm font-semibold">
              {created.memberCode ? `${created.memberCode} · ` : ''}
              {created.memberName}
            </p>
            <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-[var(--muted-foreground)]">Cuenta</dt>
                <dd className="mt-1 font-medium">{created.accountLabel}</dd>
              </div>
              <div>
                <dt className="text-[var(--muted-foreground)]">Monto</dt>
                <dd className="mt-1 font-semibold">{money(created.receipt.amount)}</dd>
              </div>
              <div>
                <dt className="text-[var(--muted-foreground)]">Medio de pago</dt>
                <dd className="mt-1 font-medium">{created.receipt.medioPago ?? created.medioPago}</dd>
              </div>
              <div>
                <dt className="text-[var(--muted-foreground)]">Fecha valor</dt>
                <dd className="mt-1 font-medium">
                  {created.receipt.receivedOn ? dateOnly(created.receipt.receivedOn) : dateOnly(created.valueDate)}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-[var(--muted-foreground)]">Saldo actualizado</dt>
                <dd className="mt-1 font-semibold">
                  {created.balance ? money(created.balance) : 'No disponible'}
                </dd>
              </div>
            </dl>
          </div>

          {normalizeEcuadorPhone(created.phone) ? (
            <Alert tone="info" title="Envío por WhatsApp">
              El comprobante se enviará al número registrado del socio con el detalle del movimiento.
            </Alert>
          ) : (
            <Alert tone="warning" title="Sin teléfono válido">
              El socio no tiene un teléfono registrado o el formato no es válido. Actualiza su
              contacto en la ficha del socio para usar el envío por WhatsApp.
            </Alert>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}

          {member ? (
          <div className="rounded-lg border border-[var(--border)] bg-[var(--muted)] px-3 py-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">
                {member.memberCode} · {member.name}
              </p>
              {voluntary ? (
                <p className="text-[11px] text-[var(--muted-foreground)]">
                  Saldo actual <strong className="text-[var(--foreground)]">{money(voluntaryBalance)}</strong>
                  {' · '}
                  Disponible <strong className="text-[var(--foreground)]">{money(voluntaryAvailable)}</strong>
                </p>
              ) : null}
            </div>
            <p className="mt-0.5 text-[var(--muted-foreground)]">
              Fecha valor y medio de pago se conservan en el comprobante y el asiento contable.
            </p>
          </div>
        ) : (
          <Field
            label="Socio"
            required
            error={form.errors.memberId}
            hint="Busca por código o nombre. Se muestran el saldo actual y el disponible en el Ahorro Anual."
          >
            {selectedMember ? (
              <div className="rounded-lg border border-[var(--border)] bg-[var(--muted)] px-3 py-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">
                      {selectedMember.memberCode} · {selectedMember.name}
                    </p>
                    <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">
                      Ahorro Anual: saldo{' '}
                      <strong className="text-[var(--foreground)]">{money(voluntaryBalance)}</strong>
                      {' · '}
                      disponible{' '}
                      <strong className="text-[var(--foreground)]">{money(voluntaryAvailable)}</strong>
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      form.setValue('memberId', '')
                      setMemberQuery('')
                    }}
                  >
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
                  />
                </div>
                <div className="max-h-56 overflow-y-auto rounded-lg border border-[var(--border)] bg-white">
                  {members.isPending ? (
                    <p className="px-3 py-4 text-center text-xs text-[var(--muted-foreground)]">
                      Cargando socios…
                    </p>
                  ) : filteredMembers.length === 0 ? (
                    <p className="px-3 py-4 text-center text-xs text-[var(--muted-foreground)]">
                      No encontramos socios con ese criterio.
                    </p>
                  ) : (
                    filteredMembers.map((candidate) => {
                      const candidateFund = fundByMember.get(candidate.id)
                      return (
                        <button
                          key={candidate.id}
                          type="button"
                          className="flex w-full items-center justify-between gap-3 border-b border-[var(--border)] px-3 py-2 text-left transition last:border-b-0 hover:bg-[var(--muted)]"
                          onClick={() => {
                            form.setValue('memberId', candidate.id)
                            setMemberQuery('')
                          }}
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium">
                              {candidate.memberCode} · {candidate.name}
                            </span>
                            <span className="block text-[11px] text-[var(--muted-foreground)]">
                              Seleccionar socio
                            </span>
                          </span>
                          <span className="shrink-0 text-right text-[11px]">
                            <span className="block">
                              Saldo <strong>{money(candidateFund?.balance ?? '0')}</strong>
                            </span>
                            <span className="block text-[var(--muted-foreground)]">
                              Disp. {money(candidateFund?.available ?? '0')}
                            </span>
                          </span>
                        </button>
                      )
                    })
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
        )}

        {voluntaryWithdrawal ? (
          <div className="rounded-xl border border-[#cfe6da] bg-[#f8fbf9] p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.12em] text-[var(--primary)]">
                  Resumen para retiro del Ahorro Anual
                </p>
                {selectedMember ? (
                  <>
                    <p className="mt-1 text-sm font-semibold">
                      Disponible para retiro{' '}
                      <span className="text-[var(--primary)]">{money(voluntaryAvailable)}</span>
                    </p>
                    <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                      Rendimientos acreditados{' '}
                      <strong className="text-[var(--primary)]">{money(voluntaryProfits)}</strong>
                      {' · '}Saldo total <strong>{money(voluntaryBalance)}</strong>
                      {' · '}Bloqueado en garantías{' '}
                      <strong className="text-[var(--destructive)]">{money(voluntaryBlocked)}</strong>
                    </p>
                  </>
                ) : (
                  <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                    Selecciona un socio para conocer su disponible y sus rendimientos antes de retirar.
                  </p>
                )}
                <p className="mt-2 text-[11px] text-[var(--muted-foreground)]">
                  Gasto Administrativo automático:{' '}
                  <strong className="text-[var(--foreground)]">{money(fund.data?.policy?.adminExpense ?? '1.00')}</strong>
                  {' · '}Permanencia mínima:{' '}
                  <strong className="text-[var(--foreground)]">{number(fund.data?.policy?.minimumWithdrawalDays ?? 365)} días</strong>
                  {' · '}Neto estimado:{' '}
                  <strong className="text-[var(--foreground)]">{money(Math.max(Number(form.values.amount || 0) - Number(fund.data?.policy?.adminExpense ?? 1), 0))}</strong>
                </p>
                {selectedFund?.withdrawalLocked ? (
                  <p className="mt-1 text-[11px] font-medium text-[var(--destructive)]">
                    Retiro bloqueado por permanencia mínima hasta {selectedFund.withdrawalEligibleOn ? dateOnly(selectedFund.withdrawalEligibleOn) : 'la fecha configurada'} ({number(selectedFund.daysUntilWithdrawal ?? 0)} día(s) restantes).
                  </p>
                ) : null}
              </div>
              <Badge tone="blue">Ahorro Anual</Badge>
            </div>

            {selectedMember ? (
              <>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={quickProfitsAmount <= 0}
                    onClick={() =>
                      applyQuickAmount(quickProfitsAmount, 'Retiro de rendimientos')
                    }
                  >
                    Retirar solo rendimientos ({money(quickProfitsAmount)})
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={quickAvailableAmount <= 0}
                    onClick={() =>
                      applyQuickAmount(
                        quickAvailableAmount,
                        Number(voluntaryBlocked ?? 0) > 0
                          ? 'Retiro parcial del disponible'
                          : 'Liquidación de Ahorro Anual',
                      )
                    }
                  >
                    Retirar todo el disponible ({money(quickAvailableAmount)})
                  </Button>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-[var(--muted-foreground)]">
                  Los botones autocompletan el monto y el motivo. Si el retiro es por transferencia,
                  el número de referencia bancaria sigue siendo obligatorio.
                </p>
              </>
            ) : null}
          </div>
        ) : null}

        <FormGrid>
          {lockAccountType ? (
            <Field label="Cuenta">
              <div className="flex h-10 items-center rounded-lg border border-[var(--border)] bg-[var(--muted)] px-3 text-sm">
                {savingsAccountLabels[form.values.accountType]}
              </div>
            </Field>
          ) : (
            <Field label="Cuenta" required error={form.errors.accountType}>
              <Select
                value={form.values.accountType}
                onChange={(event) =>
                  changeAccountType(event.target.value as SavingsAccountType)
                }
              >
                {visibleAccountTypes.map((accountType) => (
                  <option key={accountType} value={accountType}>
                    {savingsAccountLabels[accountType]}
                  </option>
                ))}
              </Select>
            </Field>
          )}

          {lockDirection ? (
            <Field label="Dirección">
              <div className="flex h-10 items-center rounded-lg border border-[var(--border)] bg-[var(--muted)] px-3 text-sm">
                {form.values.direction === 'deposit' ? 'Depósito / Aporte' : 'Retiro'}
              </div>
            </Field>
          ) : (
            <Field label="Dirección" required error={form.errors.direction}>
              <Select
                value={form.values.direction}
                onChange={(event) =>
                  form.setValue('direction', event.target.value as AccountMovementDirection)
                }
              >
                <option value="deposit">Depósito</option>
                <option value="withdrawal" disabled={certificate}>
                  Retiro{certificate ? ' (no permitido en certificados)' : ''}
                </option>
              </Select>
            </Field>
          )}

          <Field
            label="Monto ($)"
            required
            error={form.errors.amount}
            hint={
              certificate
                ? `Cuota configurada: ${money(configuration.data?.montoAportacionMensual)}.`
                : voluntary
                  ? form.values.direction === 'deposit'
                    ? `Monto mínimo configurado por la Caja: ${money(configuration.data?.montoMinimoFondoVoluntario)}.`
                    : 'El retiro se valida contra el saldo disponible no bloqueado.'
                  : 'El retiro se valida contra el saldo no bloqueado.'
            }
          >
            <Input
              type="number"
              min="0.01"
              step="0.01"
              inputMode="decimal"
              value={form.values.amount}
              onChange={(event) => form.setValue('amount', event.target.value)}
            />
          </Field>

          <Field label="Medio de pago" required error={form.errors.method}>
            <Select
              value={form.values.method}
              onChange={(event) =>
                form.setValue(
                  'method',
                  event.target.value as (typeof accountMovementMethods)[number],
                )
              }
            >
              {accountMovementMethods.map((method) => (
                <option key={method} value={method}>
                  {methodLabels[method]}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label="Fecha valor"
            required
            error={form.errors.valueDate}
            hint={
              voluntary
                ? 'Desde esta fecha se calculan los días de permanencia para el reparto de rendimientos.'
                : undefined
            }
          >
            <Input
              type="date"
              value={form.values.valueDate}
              onChange={(event) => {
                form.setValue('valueDate', event.target.value)
                if (!form.values.period) {
                  form.setValue('period', event.target.value.slice(0, 7))
                }
              }}
            />
          </Field>

          {voluntaryDeposit ? (
            <Field
              label="Compromiso de permanencia"
              error={form.errors.commitment}
              hint="Se guarda en la nota del movimiento como respaldo del reparto."
            >
              <Select
                value={form.values.commitment || 'free'}
                onChange={(event) =>
                  form.setValue(
                    'commitment',
                    event.target.value as (typeof permanenceCommitments)[number],
                  )
                }
              >
                {permanenceCommitments.map((commitment) => (
                  <option key={commitment} value={commitment}>
                    {permanenceCommitmentLabels[commitment]}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}

          {certificate ? (
            <Field label="Período de la obligación" required error={form.errors.period}>
              <Input
                type="month"
                value={form.values.period}
                onChange={(event) => form.setValue('period', event.target.value)}
              />
            </Field>
          ) : null}
        </FormGrid>

        <Field
          label={
            transfer
              ? 'Número de referencia / comprobante bancario'
              : 'Referencia externa'
          }
          required={transfer}
          error={form.errors.externalReference}
          hint={
            transfer
              ? 'Obligatorio para transferencias. Se guarda en el comprobante y en el asiento contable.'
              : 'Opcional para pagos en efectivo.'
          }
        >
          <Input
            value={form.values.externalReference}
            onChange={(event) => form.setValue('externalReference', event.target.value)}
            placeholder={transfer ? 'Ej. 0012345678' : 'Opcional'}
          />
        </Field>

        <Field
          label={
            voluntaryWithdrawal
              ? 'Motivo del retiro'
              : voluntaryDeposit
                ? 'Observación / Motivo del aporte'
                : 'Nota'
          }
          error={form.errors.note}
          hint={
            voluntaryWithdrawal
              ? 'Se guarda en el movimiento y en el comprobante. Ej. Retiro de rendimientos, retiro parcial, liquidación de Ahorro Anual.'
              : voluntaryDeposit
                ? 'Ej. Capitalización voluntaria en reunión.'
                : undefined
          }
        >
          <Textarea
            rows={2}
            maxLength={900}
            value={form.values.note}
            onChange={(event) => form.setValue('note', event.target.value)}
            placeholder={
              voluntaryWithdrawal
                ? 'Retiro de rendimientos'
                : voluntaryDeposit
                  ? 'Capitalización voluntaria en reunión'
                  : undefined
            }
          />
        </Field>

          <Alert tone="info" title="Regla de la cuenta">
            <span className="flex items-start gap-1.5">
              <Info size={14} className="mt-0.5 shrink-0" />
              {ruleHint(form.values.accountType, form.values.direction)}
            </span>
          </Alert>
        </div>
      )}
    </Modal>
  )
}
