import { useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Banknote, BookOpen, CalendarDays, Landmark, Plus, Wallet } from 'lucide-react'
import { Alert, Badge, Button, Card, CardHeader, DataTable, Field, FormGrid, Input, Modal, PageHeader, Pagination, Select, StatCard, Tabs, Textarea, type Column } from '@/components/ui'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States'
import { useAuthStore } from '@/stores/useAuthStore'
import { useMembers } from '@/features/members/hooks'
import { useCreateMovement, useFundMovements, useFunds, useLedger, useTreasurySummary } from '@/features/treasury/hooks'
import { fundCodes, movementSchema, movementTypes, paymentMethods } from '@/features/treasury/schemas'
import type { FundListItem, Movement } from '@/features/treasury/api'
import { currentPeriod, dateOnly, money, number, statusLabel, todayIso } from '@/lib/format'
import { getErrorMessage, useZodForm } from '@/lib/forms'

const tabs = [
  { key: 'funds', label: 'Fondos', icon: <Banknote size={14} /> },
  { key: 'summary', label: 'Resumen', icon: <CalendarDays size={14} /> },
  { key: 'movements', label: 'Movimientos', icon: <ArrowUpRight size={14} /> },
  { key: 'ledger', label: 'Libro mayor', icon: <BookOpen size={14} /> },
]

const fundKindLabels: Record<string, string> = {
  fine: 'Multas',
  insurance: 'Seguro',
  loan: 'Crédito',
  savings: 'Ahorro',
  voluntary: 'Ahorro Anual',
  operating: 'Operación',
}

function fundKindLabel(value: string): string {
  return fundKindLabels[value] ?? statusLabel(value)
}

export default function TreasuryPage() {
  const canCollect = useAuthStore((state) => state.can('savings.collect') && state.can('treasury.read'))
  const [tab, setTab] = useState('funds')
  const [period, setPeriod] = useState(currentPeriod())
  const [fund, setFund] = useState('savings')
  const [movementOpen, setMovementOpen] = useState(false)
  const [movementPage, setMovementPage] = useState(1)
  const [ledgerPage, setLedgerPage] = useState(1)
  const [ledgerFund, setLedgerFund] = useState('')
  const [ledgerSource, setLedgerSource] = useState('')

  const funds = useFunds()
  const summary = useTreasurySummary(period)
  const movements = useFundMovements(fund, { page: movementPage, limit: 20 })
  const ledger = useLedger({
    page: ledgerPage,
    limit: 20,
    fund: ledgerFund || undefined,
    sourceType: ledgerSource || undefined,
    sort: 'bookedOn:desc',
  })

  const movementColumns: Array<Column<Movement>> = [
    { key: 'date', header: 'Fecha', cell: (row) => dateOnly(row.bookedOn) },
    { key: 'entry', header: 'Asiento', cell: (row) => <span className="font-mono text-[11px]">{row.entryNumber}</span> },
    { key: 'description', header: 'Descripción', cell: (row) => row.description },
    { key: 'source', header: 'Origen', cell: (row) => statusLabel(row.sourceType) },
    { key: 'effect', header: 'Efecto caja', cell: (row) => <span className={Number(row.cashEffect) >= 0 ? 'font-medium text-[var(--primary)] tabular-nums' : 'font-medium text-[var(--destructive)] tabular-nums'}>{money(row.cashEffect)}</span>, className: 'text-right', headerClassName: 'text-right' },
    { key: 'lines', header: 'Líneas', cell: (row) => number(row.lines.length) },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Tesorería"
        title="Fondos y libro mayor"
        description="Saldos reales por fondo, movimientos transaccionales, cierre por período y asientos contables."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-white px-2.5 py-1.5 text-xs text-[var(--muted-foreground)]">
              <CalendarDays size={15} />
              <input type="month" value={period} onChange={(event) => setPeriod(event.target.value || currentPeriod())} className="bg-transparent text-xs text-[var(--foreground)] outline-none" aria-label="Período" />
            </label>
            {canCollect ? (
              <Button icon={<Plus size={15} />} onClick={() => setMovementOpen(true)}>
                Nuevo movimiento
              </Button>
            ) : null}
          </div>
        }
      />
      <Tabs items={tabs} value={tab} onChange={setTab} className="mb-4" />

      {tab === 'funds' ? (
        funds.isError ? <ErrorState message={getErrorMessage(funds.error)} onRetry={() => funds.refetch()} /> : funds.isPending ? <LoadingState /> : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              <StatCard label="Caja total" value={money(funds.data?.totals.cashBalance)} icon={<Landmark size={15} />} />
              <StatCard label="Ahorro de socios" value={money(funds.data?.totals.memberSavings)} tone="blue" icon={<Wallet size={15} />} />
              <StatCard label="Fondos" value={number(funds.data?.totals.funds)} tone="violet" icon={<Banknote size={15} />} />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              {(funds.data?.data ?? []).map((item: FundListItem) => (
                <Card key={item.id}>
                  <CardHeader title={item.name} description={`${item.code} · ${fundKindLabel(item.fundKind)} · ${item.restricted ? 'Restringido' : 'Libre'}`} icon={<Banknote size={16} />} actions={<Badge tone={item.active ? 'green' : 'gray'}>{item.active ? 'Activo' : 'Inactivo'}</Badge>} />
                  <div className="grid grid-cols-2 gap-3 p-4 text-xs">
                    <div className="rounded-lg bg-[var(--muted)] p-3">
                      <p className="text-[var(--muted-foreground)]">Caja</p>
                      <p className="mt-1 text-base font-semibold">{money(item.cashBalance)}</p>
                    </div>
                    <div className="rounded-lg bg-[var(--muted)] p-3">
                      <p className="text-[var(--muted-foreground)]">Saldo contable</p>
                      <p className="mt-1 text-base font-semibold">{money(item.ledgerNet)}</p>
                    </div>
                    <div className="rounded-lg bg-[var(--muted)] p-3">
                      <p className="text-[var(--muted-foreground)]">Movimientos</p>
                      <p className="mt-1 font-semibold">{number(item.movementCount)}</p>
                    </div>
                    <div className="rounded-lg bg-[var(--muted)] p-3">
                      <p className="text-[var(--muted-foreground)]">Caja principal</p>
                      <p className="mt-1 font-semibold">{item.cashAccount?.name ?? 'No configurada'}</p>
                    </div>
                  </div>
                  <div className="border-t border-[var(--border)] px-4 py-3">
                    <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">Cuentas</p>
                    <div className="flex flex-wrap gap-1">
                      {item.accounts.map((account) => (
                        <span key={account.id} className="rounded bg-[var(--muted)] px-1.5 py-0.5 text-[10px] text-[var(--muted-foreground)]">
                          {account.code} · {money(account.balance)}
                        </span>
                      ))}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        )
      ) : null}

      {tab === 'summary' ? (
        summary.isError ? <ErrorState message={getErrorMessage(summary.error)} onRetry={() => summary.refetch()} /> : summary.isPending ? <LoadingState /> : summary.data ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <StatCard label="Saldo inicial" value={money(summary.data.totals.openingBalance)} icon={<Banknote size={15} />} />
              <StatCard label="Ingresos" value={money(summary.data.totals.inflows)} tone="green" icon={<ArrowDownLeft size={15} />} />
              <StatCard label="Egresos" value={money(summary.data.totals.outflows)} tone="red" icon={<ArrowUpRight size={15} />} />
              <StatCard label="Neto" value={money(summary.data.totals.net)} tone="blue" icon={<Wallet size={15} />} />
              <StatCard label="Cierre" value={money(summary.data.totals.closingBalance)} tone="violet" icon={<Landmark size={15} />} />
            </div>
            <Card>
              <CardHeader title="Cierre por fondo" description={`${summary.data.from} a ${summary.data.to}`} icon={<CalendarDays size={16} />} />
              <div className="divide-y divide-[var(--border)]">
                {summary.data.data.map((item) => (
                  <div key={item.fundId} className="grid grid-cols-2 gap-2 px-4 py-3 text-xs sm:grid-cols-6">
                    <div className="sm:col-span-2">
                      <p className="font-semibold">{item.name}</p>
                      <p className="text-[var(--muted-foreground)]">{item.code} · {number(item.movements)} movimientos</p>
                    </div>
                    <div><p className="text-[var(--muted-foreground)]">Inicial</p><p className="font-medium tabular-nums sm:text-right">{money(item.openingBalance)}</p></div>
                    <div><p className="text-[var(--muted-foreground)]">Ingresos</p><p className="font-medium text-[var(--primary)] tabular-nums sm:text-right">{money(item.inflows)}</p></div>
                    <div><p className="text-[var(--muted-foreground)]">Egresos</p><p className="font-medium text-[var(--destructive)] tabular-nums sm:text-right">{money(item.outflows)}</p></div>
                    <div><p className="text-[var(--muted-foreground)]">Cierre</p><p className="font-semibold tabular-nums sm:text-right">{money(item.closingBalance)}</p></div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        ) : null
      ) : null}

      {tab === 'movements' ? (
        <div className="space-y-3">
          <div className="toolbar-surface">
            <Select className="w-auto min-w-44" value={fund} onChange={(event) => { setFund(event.target.value); setMovementPage(1) }}>
              {fundCodes.map((code) => <option key={code} value={code}>{statusLabel(code)}</option>)}
            </Select>
            {movements.data?.summary ? (
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted-foreground)]">
                <Badge tone="green">Ingresos {money(movements.data.summary.inflows)}</Badge>
                <Badge tone="red">Egresos {money(movements.data.summary.outflows)}</Badge>
                <Badge tone="blue">Neto {money(movements.data.summary.net)}</Badge>
              </div>
            ) : null}
          </div>
          <Card>
            {movements.isError ? <ErrorState message={getErrorMessage(movements.error)} onRetry={() => movements.refetch()} /> : (
              <>
                <DataTable columns={movementColumns} rows={movements.data?.data ?? []} rowKey={(row) => row.id} loading={movements.isPending} emptyTitle="Sin movimientos en este fondo" />
                <Pagination meta={movements.data?.meta} onChange={setMovementPage} />
              </>
            )}
          </Card>
        </div>
      ) : null}

      {tab === 'ledger' ? (
        <div className="space-y-3">
          <div className="toolbar-surface">
            <Select className="w-auto min-w-40" value={ledgerFund} onChange={(event) => { setLedgerFund(event.target.value); setLedgerPage(1) }}>
              <option value="">Todos los fondos</option>
              {fundCodes.map((code) => <option key={code} value={code}>{statusLabel(code)}</option>)}
            </Select>
            <Select className="w-auto min-w-48" value={ledgerSource} onChange={(event) => { setLedgerSource(event.target.value); setLedgerPage(1) }}>
              <option value="">Todo origen</option>
              {['contribution', 'treasury_movement', 'loan_payment', 'loan_disbursement', 'insurance_claim', 'fine_payment'].map((source) => (
                <option key={source} value={source}>{statusLabel(source)}</option>
              ))}
            </Select>
          </div>
          <Card>
            {ledger.isError ? <ErrorState message={getErrorMessage(ledger.error)} onRetry={() => ledger.refetch()} /> : (
              <>
                <DataTable
                  columns={[
                    { key: 'date', header: 'Fecha', cell: (row) => dateOnly(row.bookedOn) },
                    { key: 'entry', header: 'Asiento', cell: (row) => <span className="font-mono text-[11px]">{row.entryNumber}</span> },
                    { key: 'description', header: 'Descripción', cell: (row) => row.description },
                    { key: 'fund', header: 'Fondo', cell: (row) => row.fund?.name ?? '—' },
                    { key: 'source', header: 'Origen', cell: (row) => statusLabel(row.sourceType) },
                    { key: 'lines', header: 'Líneas', cell: (row) => <span className="text-[11px] text-[var(--muted-foreground)]">{row.lines.map((line) => `${line.accountCode} D${line.debit} C${line.credit}`).join(' · ')}</span> },
                  ]}
                  rows={ledger.data?.data ?? []}
                  rowKey={(row) => row.id}
                  loading={ledger.isPending}
                  emptyTitle="Sin asientos contables"
                />
                <Pagination meta={ledger.data?.meta} onChange={setLedgerPage} />
              </>
            )}
          </Card>
        </div>
      ) : null}

      {movementOpen ? <MovementDialog open={movementOpen} onClose={() => setMovementOpen(false)} /> : null}
    </div>
  )
}

function MovementDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const canCollect = useAuthStore((state) => state.can('savings.collect') && state.can('treasury.read'))
  const members = useMembers({ page: 1, limit: 100, sort: 'memberCode:asc' }, canCollect)
  const mutation = useCreateMovement()
  const form = useZodForm(movementSchema, {
    fund: 'savings',
    type: 'deposit',
    amount: '10.00',
    description: '',
    memberId: '',
    occurredAt: todayIso(),
    method: 'cash',
    externalReference: '',
    note: '',
  })

  const memberMovement = form.values.fund === 'savings' && (form.values.type === 'deposit' || form.values.type === 'withdrawal')

  function submit() {
    const parsed = form.validate()
    if (!parsed) return
    mutation.mutate(
      {
        input: {
          fund: parsed.fund,
          type: parsed.type,
          amount: parsed.amount,
          description: parsed.description,
          memberId: parsed.memberId || undefined,
          occurredAt: parsed.occurredAt || undefined,
          method: parsed.method,
          externalReference: parsed.externalReference || undefined,
          note: parsed.note || undefined,
        },
      },
      { onSuccess: onClose },
    )
  }

  return (
    <Modal open={open} onClose={onClose} title="Registrar movimiento de tesorería" description="Se valida el período abierto, la caja disponible y el saldo del fondo. Los movimientos por socio afectan el ahorro ordinario; los retiros solo se permiten en el cierre anual." footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button loading={mutation.isPending} onClick={submit}>Registrar</Button></>}>
      <div className="space-y-4">
        {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
        <FormGrid>
          <Field label="Fondo" required error={form.errors.fund}>
            <Select value={form.values.fund} onChange={(event) => form.setValue('fund', event.target.value)}>
              {fundCodes.map((code) => <option key={code} value={code}>{statusLabel(code)}</option>)}
            </Select>
          </Field>
          <Field label="Tipo" required error={form.errors.type}>
            <Select value={form.values.type} onChange={(event) => form.setValue('type', event.target.value)}>
              {movementTypes.map((type) => <option key={type} value={type}>{statusLabel(type)}</option>)}
            </Select>
          </Field>
          <Field label="Monto" required error={form.errors.amount}>
            <Input value={form.values.amount} onChange={(event) => form.setValue('amount', event.target.value)} />
          </Field>
          <Field label="Fecha" error={form.errors.occurredAt}>
            <Input type="date" value={form.values.occurredAt} onChange={(event) => form.setValue('occurredAt', event.target.value)} />
          </Field>
          <Field label="Método" error={form.errors.method}>
            <Select value={form.values.method} onChange={(event) => form.setValue('method', event.target.value)}>
              {paymentMethods.map((method) => <option key={method} value={method}>{statusLabel(method)}</option>)}
            </Select>
          </Field>
          {memberMovement ? (
            <Field label="Socio (opcional)" error={form.errors.memberId} hint="Afecta el ahorro ordinario. El retiro se valida contra el saldo no bloqueado y el mes de cierre anual.">
              <Select value={form.values.memberId} onChange={(event) => form.setValue('memberId', event.target.value)}>
                <option value="">Movimiento general del fondo</option>
                {(members.data?.data ?? []).map((member) => <option key={member.id} value={member.id}>{member.memberCode} · {member.name}</option>)}
              </Select>
            </Field>
          ) : null}
        </FormGrid>
        <Field label="Descripción" required error={form.errors.description}>
          <Textarea rows={2} value={form.values.description} onChange={(event) => form.setValue('description', event.target.value)} />
        </Field>
        <Field label="Referencia externa" error={form.errors.externalReference}>
          <Input value={form.values.externalReference} onChange={(event) => form.setValue('externalReference', event.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
