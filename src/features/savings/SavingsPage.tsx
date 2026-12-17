import { useEffect, useRef, useState } from 'react'
import { CalendarDays, CheckCircle2, FileText, HandCoins, Plus, RotateCcw, Search, Wallet, X } from 'lucide-react'
import { VoluntaryFundPanel } from '@/features/savings/VoluntaryFundPanel'
import { ReceiptDetailModal } from '@/features/receipts/ReceiptDetailModal'
import { Alert, Badge, Button, Card, CardHeader, DataTable, Field, FormGrid, Input, Modal, PageHeader, Pagination, Select, StatCard, Tabs, Textarea, type Column } from '@/components/ui'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States'
import { useAuthStore } from '@/stores/useAuthStore'
import { useMembers } from '@/features/members/hooks'
import { useMyMember } from '@/features/members/hooks'
import {
  useCreateContribution,
  useMemberSavings,
  useReverseContribution,
  useSavingsObligations,
  useSavingsStatement,
} from '@/features/savings/hooks'
import type { MemberSavings, SavingsObligation, StatementItem } from '@/features/savings/api'
import { useConfiguration } from '@/features/configuration/hooks'
import { contributionSchema, paymentMethods, reverseContributionSchema } from '@/features/savings/schemas'
import { obligationStatusLabel, obligationStatusTone, resolveObligationStatus } from '@/features/savings/status'
import { currentPeriod, dateOnly, dateTime, money, number, statusLabel, todayIso } from '@/lib/format'
import { getErrorMessage, useZodForm } from '@/lib/forms'

const tabs = [
  { key: 'obligations', label: 'Obligaciones', icon: <CalendarDays size={14} /> },
  { key: 'account', label: 'Cuentas del socio', icon: <Wallet size={14} /> },
  { key: 'voluntary', label: 'Ahorro Anual', icon: <HandCoins size={14} /> },
  { key: 'statement', label: 'Extracto', icon: <FileText size={14} /> },
]

export default function SavingsPage() {
  const canSeeAll = useAuthStore(
    (state) => state.can('savings.collect') || state.can('treasury.read') || state.can('members.manage'),
  )
  const canCollect = useAuthStore((state) => state.can('savings.collect'))
  const me = useMyMember(!canSeeAll)
  const members = useMembers({ page: 1, limit: 100, sort: 'memberCode:asc' }, canSeeAll)
  const [tab, setTab] = useState('obligations')
  const [period, setPeriod] = useState(currentPeriod())
  const [status, setStatus] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [memberId, setMemberId] = useState('')
  const [contributionOpen, setContributionOpen] = useState(false)
  const [reverseOpen, setReverseOpen] = useState(false)
  const [receiptId, setReceiptId] = useState('')
  const [receiptDetailId, setReceiptDetailId] = useState<string | null>(null)
  const [lastReceipt, setLastReceipt] = useState<{ id: string; number: string; amount: string; status?: string } | null>(null)

  useEffect(() => {
    const nextSearch = searchInput.trim()
    if (nextSearch === search) return

    const timeout = window.setTimeout(() => {
      setSearch(nextSearch)
      setPage(1)
    }, 300)

    return () => window.clearTimeout(timeout)
  }, [searchInput, search])

  const effectiveMemberId = canSeeAll ? memberId : me.data?.member.id ?? ''
  const obligations = useSavingsObligations({
    period,
    status: status || undefined,
    search: canSeeAll && search ? search : undefined,
    page,
    limit: 20,
  })
  const account = useMemberSavings(effectiveMemberId || null)
  const statement = useSavingsStatement(effectiveMemberId || null, { page: 1, limit: 20 })

  const obligationColumns: Array<Column<SavingsObligation>> = [
    {
      key: 'member',
      header: 'Socio',
      cell: (row) =>
        canSeeAll ? (
          <button
            type="button"
            className="group text-left"
            onClick={() => setMemberId(row.memberId)}
            title="Seleccionar socio para cuentas, extracto y Ahorro Anual"
          >
            <p className="font-medium transition-colors group-hover:text-[var(--primary)] group-hover:underline">{row.memberName}</p>
            <p className="text-[11px] text-[var(--muted-foreground)]">{row.memberCode}</p>
          </button>
        ) : (
          <div><p className="font-medium">{row.memberName}</p><p className="text-[11px] text-[var(--muted-foreground)]">{row.memberCode}</p></div>
        ),
    },
    { key: 'period', header: 'Período', cell: (row) => row.period },
    { key: 'due', header: 'Vence', cell: (row) => dateOnly(row.dueOn) },
    { key: 'expected', header: 'Esperado', cell: (row) => money(row.expectedAmount), className: 'text-right', headerClassName: 'text-right' },
    { key: 'paid', header: 'Pagado', cell: (row) => money(row.paidAmount), className: 'text-right', headerClassName: 'text-right' },
    { key: 'pending', header: 'Pendiente', cell: (row) => <span className="font-semibold">{money(row.pendingAmount)}</span>, className: 'text-right', headerClassName: 'text-right' },
    {
      key: 'status',
      header: 'Estado',
      cell: (row) => {
        const effectiveStatus = resolveObligationStatus(row)
        return (
          <Badge tone={obligationStatusTone(effectiveStatus)}>
            {obligationStatusLabel(effectiveStatus)}
          </Badge>
        )
      },
    },
    ...(canCollect
      ? [{
          key: 'action',
          header: '',
          cell: (row: SavingsObligation) => (
            <Button
              size="sm"
              variant="secondary"
              icon={<Plus size={13} />}
              onClick={() => {
                setMemberId(row.memberId)
                setContributionOpen(true)
              }}
            >
              Cobrar
            </Button>
          ),
          className: 'text-right',
          headerClassName: 'text-right',
        }]
      : []),
  ]

  const statementColumns: Array<Column<StatementItem>> = [
    { key: 'date', header: 'Fecha valor', cell: (row) => row.valueDate ? dateOnly(row.valueDate) : dateTime(row.recognizedAt) },
    { key: 'account', header: 'Cuenta', cell: (row) => statusLabel(row.accountType) },
    { key: 'type', header: 'Movimiento', cell: (row) => statusLabel(row.movementType) },
    { key: 'amount', header: 'Monto', cell: (row) => <span className={Number(row.signedAmount) >= 0 ? 'font-medium text-[var(--primary)]' : 'font-medium text-[var(--destructive)]'}>{money(row.signedAmount)}</span>, className: 'text-right', headerClassName: 'text-right' },
    { key: 'balance', header: 'Saldo', cell: (row) => <span className="tabular-nums">{money(row.runningBalance)}</span>, className: 'text-right', headerClassName: 'text-right' },
    {
      key: 'receipt',
      header: 'Comprobante',
      cell: (row) =>
        row.receipt ? (
          <button
            type="button"
            className="font-mono text-[11px] font-semibold text-[var(--primary)]"
            onClick={() => setReceiptDetailId(row.receipt!.id)}
          >
            {row.receipt.receiptNumber}
          </button>
        ) : (
          '—'
        ),
    },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Aportaciones y ahorro"
        title="Aportaciones"
        description="Obligaciones del período, saldo por socio, extracto y registro idempotente de contribuciones."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-white px-2.5 py-1.5 text-xs text-[var(--muted-foreground)]">
              <CalendarDays size={15} />
              <input type="month" value={period} onChange={(event) => { setPeriod(event.target.value || currentPeriod()); setPage(1) }} className="bg-transparent text-xs text-[var(--foreground)] outline-none" aria-label="Período" />
            </label>
            {canCollect ? (
              <Button icon={<Plus size={15} />} onClick={() => setContributionOpen(true)}>
                Registrar aportación
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="toolbar-surface mb-4">
        <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--muted-foreground)]">Filtros</span>
        {canSeeAll ? (
          <div className="relative w-full min-w-0 sm:w-80">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]" aria-hidden="true" />
            <Input
              className="pl-9 pr-9"
              type="text"
              inputMode="search"
              autoComplete="off"
              placeholder="Buscar por nombre, código (ej. AS-005) o cédula..."
              aria-label="Buscar socio por nombre, código o cédula"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
            {searchInput ? (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-md text-[var(--muted-foreground)] transition hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
                aria-label="Limpiar búsqueda"
              >
                <X size={15} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        ) : (
          <Badge tone="blue">Mi cuenta · {me.data?.member.memberCode ?? '-'}</Badge>
        )}
        <Select className="w-auto min-w-40" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }} aria-label="Estado">
          <option value="">Todos</option>
          <option value="paid">Pagado</option>
          <option value="pending">Pendiente</option>
          <option value="overdue">Vencido</option>
        </Select>
      </div>

      <Tabs items={tabs} value={tab} onChange={setTab} className="mb-4" />

      {tab === 'obligations' ? (
        <>
          {obligations.data?.summary ? (
            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard label="Esperado" value={money(obligations.data.summary.expected)} icon={<Wallet size={15} />} />
              <StatCard label="Cobrado" value={money(obligations.data.summary.paid)} tone="green" icon={<Wallet size={15} />} />
              <StatCard label="Pendiente" value={money(obligations.data.summary.pending)} tone="amber" icon={<Wallet size={15} />} />
              <StatCard label="Obligaciones" value={number(obligations.data.summary.total)} hint={`${number(obligations.data.summary.overdueCount)} vencidas`} tone="violet" icon={<CalendarDays size={15} />} />
            </div>
          ) : null}
          <Card>
            {obligations.isError ? <ErrorState message={getErrorMessage(obligations.error)} onRetry={() => obligations.refetch()} /> : (
              <>
                <DataTable
                  columns={obligationColumns}
                  rows={obligations.data?.data ?? []}
                  rowKey={(row) => row.id}
                  loading={obligations.isPending}
                  emptyTitle={search ? 'Sin resultados para la búsqueda' : 'Sin obligaciones en el período'}
                  emptyDescription={
                    search
                      ? 'Ajusta el término de búsqueda o el filtro de estado.'
                      : 'Registra una aportación para generar la obligación del socio.'
                  }
                />
                <Pagination meta={obligations.data?.meta} onChange={setPage} />
              </>
            )}
          </Card>
        </>
      ) : null}

      {tab === 'account' ? (
        !effectiveMemberId ? (
          <EmptyState title="Selecciona un socio" description="Haz clic en un socio de la tabla de obligaciones para consultar su saldo y sus obligaciones." />
        ) : account.isPending ? <LoadingState /> : account.isError ? <ErrorState message={getErrorMessage(account.error)} onRetry={() => account.refetch()} /> : account.data ? (
          <AccountView data={account.data} />
        ) : null
      ) : null}

      {tab === 'voluntary' ? (
        <VoluntaryFundPanel
          canSeeAll={canSeeAll}
          canCollect={canCollect}
          memberId={effectiveMemberId}
          ownMemberId={me.data?.member.id}
          members={members.data?.data ?? []}
        />
      ) : null}

      {tab === 'statement' ? (
        !effectiveMemberId ? (
          <EmptyState title="Selecciona un socio" description="Haz clic en un socio de la tabla de obligaciones para consultar su extracto de movimientos y saldo acumulado." />
        ) : (
          <Card>
            {statement.isError ? <ErrorState message={getErrorMessage(statement.error)} onRetry={() => statement.refetch()} /> : (
              <>
                <CardHeader title="Extracto de ahorro" description={statement.data?.summary ? `Saldo inicial ${money(statement.data.summary.openingBalance)} · Saldo final ${money(statement.data.summary.closingBalance)}` : undefined} icon={<FileText size={16} />} />
                <DataTable columns={statementColumns} rows={statement.data?.data ?? []} rowKey={(row) => row.id} loading={statement.isPending} emptyTitle="Sin movimientos" />
              </>
            )}
          </Card>
        )
      ) : null}

      {lastReceipt ? (
        <div className="mt-4">
          <Alert
            tone={lastReceipt.status === 'pending_verification' ? 'warning' : 'success'}
            title={`Aportación ${lastReceipt.status === 'pending_verification' ? 'pendiente de confirmación' : 'confirmada'} · ${lastReceipt.number}`}
          >
            Comprobante {lastReceipt.id} por {money(lastReceipt.amount)}. Usa este ID para un reverso si es necesario.
            <button type="button" className="ml-2 font-semibold underline" onClick={() => setReceiptDetailId(lastReceipt.id)}>
              Ver comprobante
            </button>
            {canCollect ? (
              <button type="button" className="ml-2 font-semibold underline" onClick={() => { setReceiptId(lastReceipt.id); setReverseOpen(true) }}>
                Revertir
              </button>
            ) : null}
          </Alert>
        </div>
      ) : null}

      {contributionOpen ? (
        <ContributionDialog
          open={contributionOpen}
          onClose={() => setContributionOpen(false)}
          members={members.data?.data ?? []}
          canSeeAll={canSeeAll}
          ownMemberId={me.data?.member.id}
          initialMemberId={effectiveMemberId}
          initialPeriod={period}
          onCreated={(receipt) => {
            setLastReceipt({
              id: receipt.id,
              number: receipt.receiptNumber,
              amount: receipt.amount,
              status: receipt.status,
            })
            setContributionOpen(false)
          }}
        />
      ) : null}

      {reverseOpen ? (
        <ReverseDialog
          open={reverseOpen}
          onClose={() => setReverseOpen(false)}
          initialReceiptId={receiptId}
          onDone={() => {
            setReverseOpen(false)
            setLastReceipt(null)
          }}
        />
      ) : null}

      <ReceiptDetailModal receiptId={receiptDetailId} onClose={() => setReceiptDetailId(null)} />
    </div>
  )
}

function AccountView({ data }: { data: MemberSavings }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Certificados" value={money(data.balances.contributionCertificate)} icon={<Wallet size={15} />} hint="Cuota obligatoria / capital social" />
        <StatCard label="Ahorro ordinario" value={money(data.balances.ordinarySavings)} tone="blue" icon={<Wallet size={15} />} hint="Retirable en el cierre anual" />
        <StatCard label="Ahorro Anual" value={money(data.balances.voluntaryCreditFund)} tone="violet" icon={<HandCoins size={15} />} hint="Aportación anual con permanencia mínima" />
        <StatCard label="Total disponible" value={money(data.balances.available.total)} tone="green" hint={`Bloqueado ${money(data.balances.blocked)}`} icon={<Wallet size={15} />} />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total acumulado" value={money(data.balance)} icon={<Wallet size={15} />} />
        <StatCard label="Aportado" value={money(data.totals.contributions)} tone="blue" icon={<Wallet size={15} />} />
        <StatCard label="Retirado" value={money(data.totals.withdrawals)} tone="amber" icon={<RotateCcw size={15} />} />
        <StatCard label="Pendiente" value={money(data.dues.pendingAmount)} tone="red" hint={`${number(data.dues.pendingCount)} obligaciones`} icon={<CalendarDays size={15} />} />
      </div>
      <Card>
        <CardHeader title={data.member.name} description={`${data.member.memberCode} · ${statusLabel(data.member.status)} · Ingreso ${dateOnly(data.member.joinedOn)}`} icon={<Wallet size={16} />} />
        <div className="grid gap-3 p-4 text-xs sm:grid-cols-3">
          <div className="rounded-lg bg-[var(--muted)] p-3">
            <p className="text-[var(--muted-foreground)]">Plan activo</p>
            <p className="mt-1 font-semibold">{data.plan ? `${data.plan.code} · ${money(data.plan.amount)}` : 'Sin plan'}</p>
          </div>
          <div className="rounded-lg bg-[var(--muted)] p-3">
            <p className="text-[var(--muted-foreground)]">Cuentas</p>
            <p className="mt-1 font-semibold">{number(data.accounts.length)}</p>
          </div>
          <div className="rounded-lg bg-[var(--muted)] p-3">
            <p className="text-[var(--muted-foreground)]">Obligaciones pagadas</p>
            <p className="mt-1 font-semibold">{number(data.dues.paidCount)} de {number(data.dues.total)}</p>
          </div>
        </div>
      </Card>
    </div>
  )
}

function ContributionDialog({
  open,
  onClose,
  members,
  canSeeAll,
  ownMemberId,
  initialMemberId,
  initialPeriod,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  members: Array<{ id: string; memberCode: string; name: string }>
  canSeeAll: boolean
  ownMemberId?: string
  initialMemberId: string
  initialPeriod: string
  onCreated: (receipt: { id: string; receiptNumber: string; amount: string; status?: string }) => void
}) {
  const mutation = useCreateContribution()
  const configuration = useConfiguration()
  const appliedConfiguration = useRef<string | null>(null)
  const form = useZodForm(contributionSchema, {
    memberId: initialMemberId || ownMemberId || '',
    period: initialPeriod,
    amount: '25.00',
    method: 'cash',
    paidAt: todayIso(),
    externalReference: '',
    note: '',
    confirmed: true,
  })

  useEffect(() => {
    const config = configuration.data
    if (!config || appliedConfiguration.current === config.updatedAt) return

    appliedConfiguration.current = config.updatedAt
    form.setValue('amount', config.montoAportacionMensual)
  }, [configuration.data])

  const fixedAmount = Boolean(configuration.data && !configuration.data.permiteExcepcionMonto)

  function submit() {
    const parsed = form.validate()
    if (!parsed) return
    mutation.mutate(
      {
        input: {
          memberId: parsed.memberId,
          period: parsed.period,
          amount: parsed.amount,
          method: parsed.method,
          paidAt: parsed.paidAt || undefined,
          externalReference: parsed.externalReference || undefined,
          note: parsed.note || undefined,
          confirmed: parsed.confirmed,
        },
      },
      {
        onSuccess: (response) => {
          onCreated(response.data)
          form.reset()
        },
      },
    )
  }

  return (
    <Modal open={open} onClose={onClose} title="Registrar aportación al certificado" description="La cuota obligatoria se acredita a Certificados de aportación y se valida contra el pendiente real del socio." footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button loading={mutation.isPending} onClick={submit}>Registrar</Button></>}>
      <div className="space-y-4">
        {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
        {!canSeeAll && ownMemberId ? <input type="hidden" value={ownMemberId} /> : null}
        <FormGrid>
          <Field label="Socio" required error={form.errors.memberId}>
            {canSeeAll ? (
              <Select value={form.values.memberId} onChange={(event) => form.setValue('memberId', event.target.value)}>
                <option value="">Selecciona…</option>
                {members.map((member) => (
                  <option key={member.id} value={member.id}>{member.memberCode} · {member.name}</option>
                ))}
              </Select>
            ) : (
              <Input value={form.values.memberId} readOnly />
            )}
          </Field>
          <Field label="Período" required error={form.errors.period}>
            <Input type="month" value={form.values.period} onChange={(event) => form.setValue('period', event.target.value)} />
          </Field>
          <Field
            label="Monto"
            required
            error={form.errors.amount}
            hint={
              configuration.isPending
                ? 'Cargando cuota configurada…'
                : fixedAmount
                  ? `Cuota fija configurada: ${configuration.data?.montoAportacionMensual}. No admite cambios.`
                  : `Cuota sugerida: ${configuration.data?.montoAportacionMensual ?? '25.00'}. La configuración permite excepciones.`
            }
          >
            <Input
              type="number"
              min="0.01"
              step="0.01"
              inputMode="decimal"
              readOnly={fixedAmount}
              className={fixedAmount ? 'bg-[var(--muted)]' : undefined}
              value={form.values.amount}
              onChange={(event) => form.setValue('amount', event.target.value)}
            />
          </Field>
          <Field label="Método" error={form.errors.method}>
            <Select value={form.values.method} onChange={(event) => form.setValue('method', event.target.value)}>
              {paymentMethods.map((method) => <option key={method} value={method}>{statusLabel(method)}</option>)}
            </Select>
          </Field>
          <Field label="Fecha de pago" error={form.errors.paidAt}>
            <Input type="date" value={form.values.paidAt} onChange={(event) => form.setValue('paidAt', event.target.value)} />
          </Field>
          <Field label="Referencia externa" error={form.errors.externalReference}>
            <Input value={form.values.externalReference} onChange={(event) => form.setValue('externalReference', event.target.value)} />
          </Field>
        </FormGrid>
        <Field label="Nota" error={form.errors.note}>
          <Textarea rows={2} value={form.values.note} onChange={(event) => form.setValue('note', event.target.value)} />
        </Field>

        <div className="rounded-xl border border-[var(--border)] bg-white p-3">
          <label className="flex items-start gap-3 text-xs">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4"
              checked={form.values.confirmed}
              onChange={(event) => form.setValue('confirmed', event.target.checked)}
            />
            <span>
              <span className="flex items-center gap-1.5 font-semibold text-[var(--foreground)]">
                <CheckCircle2 size={15} className="text-[var(--primary)]" />
                Confirmar que el pago fue realizado
              </span>
              <span className="mt-1 block text-[11px] leading-relaxed text-[var(--muted-foreground)]">
                Si no lo confirmas, el comprobante quedará en estado <strong>pendiente</strong> hasta que tesorería lo confirme.
              </span>
            </span>
          </label>
          <div className="mt-2">
            <Badge tone={form.values.confirmed ? 'green' : 'amber'}>
              {form.values.confirmed ? 'Pago confirmado' : 'Pago pendiente de confirmación'}
            </Badge>
          </div>
        </div>
      </div>
    </Modal>
  )
}

function ReverseDialog({
  open,
  onClose,
  initialReceiptId,
  onDone,
}: {
  open: boolean
  onClose: () => void
  initialReceiptId: string
  onDone: () => void
}) {
  const mutation = useReverseContribution()
  const form = useZodForm(reverseContributionSchema, {
    receiptId: initialReceiptId,
    reason: '',
    reversedAt: todayIso(),
  })

  function submit() {
    const parsed = form.validate()
    if (!parsed) return
    mutation.mutate(
      { receiptId: parsed.receiptId, input: { reason: parsed.reason, reversedAt: parsed.reversedAt || undefined } },
      { onSuccess: onDone },
    )
  }

  return (
    <Modal open={open} onClose={onClose} title="Revertir aportación" description="Se crea un asiento inverso; nunca se borra el comprobante original." footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button variant="danger" loading={mutation.isPending} onClick={submit}>Revertir</Button></>}>
      <div className="space-y-4">
        {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
        <Field label="ID del comprobante" required error={form.errors.receiptId}>
          <Input value={form.values.receiptId} onChange={(event) => form.setValue('receiptId', event.target.value)} />
        </Field>
        <Field label="Motivo" required error={form.errors.reason}>
          <Textarea rows={3} value={form.values.reason} onChange={(event) => form.setValue('reason', event.target.value)} />
        </Field>
        <Field label="Fecha del reverso" error={form.errors.reversedAt}>
          <Input type="date" value={form.values.reversedAt} onChange={(event) => form.setValue('reversedAt', event.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
