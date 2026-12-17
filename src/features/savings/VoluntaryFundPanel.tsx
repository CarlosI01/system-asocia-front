import { useState } from 'react'
import { ArrowDownToLine, ArrowUpFromLine, LockKeyhole, Wallet } from 'lucide-react'
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  Field,
  FormGrid,
  Input,
  Modal,
  Select,
  StatCard,
  Textarea,
  type Column,
} from '@/components/ui'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States'
import { ReceiptDetailModal } from '@/features/receipts/ReceiptDetailModal'
import { VoluntaryWithdrawalDialog } from '@/features/savings/VoluntaryWithdrawalDialog'
import { useConfiguration } from '@/features/configuration/hooks'
import { useMemberSavings, useSavingsStatement, useVoluntaryFund, useCreateVoluntaryMovement } from '@/features/savings/hooks'
import type { StatementItem, VoluntaryFundRow } from '@/features/savings/api'
import { paymentMethods, voluntaryFundMovementSchema } from '@/features/savings/schemas'
import { dateOnly, dateTime, money, number, statusLabel, todayIso } from '@/lib/format'
import { getErrorMessage, useZodForm } from '@/lib/forms'

type MemberOption = { id: string; memberCode: string; name: string }

type Props = {
  canSeeAll: boolean
  canCollect: boolean
  memberId: string
  ownMemberId?: string
  members: MemberOption[]
}

export function VoluntaryFundPanel({
  canSeeAll,
  canCollect,
  memberId,
  ownMemberId,
  members,
}: Props) {
  const configuration = useConfiguration()
  const fund = useVoluntaryFund(canSeeAll)
  const account = useMemberSavings(memberId || null)
  const statement = useSavingsStatement(memberId || null, {
    accountType: 'voluntary_credit_fund',
    page: 1,
    limit: 20,
  })
  const [movement, setMovement] = useState<'deposit' | 'withdrawal' | null>(null)
  const [receiptDetailId, setReceiptDetailId] = useState<string | null>(null)

  const columns: Array<Column<StatementItem>> = [
    { key: 'date', header: 'Fecha valor', cell: (row) => row.valueDate ? dateOnly(row.valueDate) : dateTime(row.recognizedAt) },
    { key: 'type', header: 'Movimiento', cell: (row) => statusLabel(row.movementType) },
    { key: 'amount', header: 'Monto', cell: (row) => <span className={Number(row.signedAmount) >= 0 ? 'text-[var(--primary)] tabular-nums' : 'text-[var(--destructive)] tabular-nums'}>{money(row.signedAmount)}</span>, className: 'text-right', headerClassName: 'text-right' },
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

  const voluntary = account.data?.balances
  const fundColumns: Array<Column<VoluntaryFundRow>> = [
    { key: 'member', header: 'Socio', className: 'min-w-[170px]', headerClassName: 'min-w-[170px]', cell: (row) => <div><p className="font-medium">{row.memberName}</p><p className="text-[10.5px] text-[var(--muted-foreground)]">{row.memberCode}</p></div> },
    { key: 'contributed', header: 'Aportado', cell: (row) => <span className="tabular-nums">{money(row.contributed)}</span>, className: 'text-right', headerClassName: 'text-right' },
    { key: 'withdrawn', header: 'Retirado', cell: (row) => <span className="tabular-nums">{money(row.withdrawn)}</span>, className: 'text-right', headerClassName: 'text-right' },
    { key: 'profits', header: 'Rendimientos', cell: (row) => <span className="font-semibold text-[var(--primary)] tabular-nums">{money(row.profits)}</span>, className: 'text-right', headerClassName: 'text-right' },
    { key: 'balance', header: 'Saldo', cell: (row) => <span className="tabular-nums">{money(row.balance)}</span>, className: 'text-right', headerClassName: 'text-right' },
    { key: 'blocked', header: 'Bloqueado', cell: (row) => <span className="text-[var(--destructive)] tabular-nums">{money(row.blocked)}</span>, className: 'text-right', headerClassName: 'text-right' },
    { key: 'available', header: 'Disponible', cell: (row) => <span className="font-semibold tabular-nums">{money(row.available)}</span>, className: 'text-right', headerClassName: 'text-right' },
    { key: 'first', header: 'Permanencia', cell: (row) => row.firstDepositOn ? <div><p>{dateOnly(row.firstDepositOn)}</p><p className="text-[10.5px] text-[var(--muted-foreground)]">{number(row.daysInFund)} días</p></div> : '—' },
    { key: 'last', header: 'Último movimiento', cell: (row) => row.lastMovementOn ? dateOnly(row.lastMovementOn) : '—' },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">Ahorro Anual</h2>
          <p className="text-xs text-[var(--muted-foreground)]">Capitalización voluntaria, rendimientos y saldo bloqueado por garantías vigentes.</p>
        </div>
        {canCollect ? (
          <div className="flex flex-wrap gap-2">
            <Button icon={<ArrowDownToLine size={15} />} onClick={() => setMovement('deposit')}>Depositar</Button>
            <Button variant="secondary" icon={<ArrowUpFromLine size={15} />} onClick={() => setMovement('withdrawal')}>Retirar</Button>
          </div>
        ) : null}
      </div>

      {!memberId && canSeeAll ? (
        <EmptyState title="Selecciona un socio" description="Elige un socio para consultar su Ahorro Anual, movimientos y comprobantes." />
      ) : account.isPending ? <LoadingState /> : account.isError ? (
        <ErrorState message={getErrorMessage(account.error)} onRetry={() => account.refetch()} />
      ) : voluntary ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Saldo voluntario" value={money(voluntary.voluntaryCreditFund)} icon={<Wallet size={15} />} />
            <StatCard label="Bloqueado" value={money(voluntary.blocked)} tone="amber" hint="Garantía de créditos activos" icon={<LockKeyhole size={15} />} />
            <StatCard label="Disponible" value={money(voluntary.available.voluntaryCreditFund)} tone="green" icon={<Wallet size={15} />} />
            <StatCard
              label="Mínimo configurado"
              value={money(configuration.data?.montoMinimoFondoVoluntario ?? '0.00')}
              tone="violet"
              hint="Depósito voluntario"
              icon={<Wallet size={15} />}
            />
          </div>

          <Card>
            <CardHeader title="Movimientos del Ahorro Anual" description="Cada depósito y rendimiento conserva su fecha valor y comprobante." icon={<Wallet size={16} />} />
            {statement.isError ? <ErrorState message={getErrorMessage(statement.error)} onRetry={() => statement.refetch()} /> : (
              <DataTable columns={columns} rows={statement.data?.data ?? []} rowKey={(row) => row.id} loading={statement.isPending} emptyTitle="Sin movimientos voluntarios" />
            )}
          </Card>
        </>
      ) : null}

      {canSeeAll ? (
        <Card>
          <CardHeader
            title="Saldos de todos los socios"
            description={fund.data?.summary ? `Total ${money(fund.data.summary.balance)} · Bloqueado ${money(fund.data.summary.blocked)} · Disponible ${money(fund.data.summary.available)}` : 'Ahorro Anual consolidado.'}
            icon={<Wallet size={16} />}
            actions={<Badge tone="blue">{number(fund.data?.summary.members ?? 0)} socios</Badge>}
          />
          {fund.isError ? <ErrorState message={getErrorMessage(fund.error)} onRetry={() => fund.refetch()} /> : (
            <DataTable columns={fundColumns} rows={fund.data?.data ?? []} rowKey={(row) => row.memberId} loading={fund.isPending} tableClassName="min-w-[1080px]" emptyTitle="Sin fondos voluntarios registrados" />
          )}
        </Card>
      ) : null}

      {movement === 'deposit' ? (
        <VoluntaryMovementDialog
          direction="deposit"
          onClose={() => setMovement(null)}
          members={members}
          canSeeAll={canSeeAll}
          memberId={memberId || ownMemberId || ''}
        />
      ) : null}

      {movement === 'withdrawal' ? (
        <VoluntaryWithdrawalDialog
          open
          onClose={() => setMovement(null)}
          member={(() => {
            const selectedId = memberId || ownMemberId || ''
            if (!selectedId) return null
            const option = members.find((candidate) => candidate.id === selectedId)
            if (option) return option
            const current = account.data?.member
            return current && current.id === selectedId
              ? { id: current.id, memberCode: current.memberCode, name: current.name }
              : { id: selectedId }
          })()}
          onCreated={(receipt) => {
            setMovement(null)
            setReceiptDetailId(receipt.id)
          }}
        />
      ) : null}

      <ReceiptDetailModal receiptId={receiptDetailId} onClose={() => setReceiptDetailId(null)} />
    </div>
  )
}

function VoluntaryMovementDialog({
  direction,
  onClose,
  members,
  canSeeAll,
  memberId,
}: {
  direction: 'deposit' | 'withdrawal'
  onClose: () => void
  members: MemberOption[]
  canSeeAll: boolean
  memberId: string
}) {
  const mutation = useCreateVoluntaryMovement()
  const form = useZodForm(voluntaryFundMovementSchema, {
    memberId,
    amount: '',
    method: 'cash',
    occurredAt: todayIso(),
    externalReference: '',
    note: '',
  })

  function submit() {
    const parsed = form.validate()
    if (!parsed) return
    mutation.mutate(
      {
        direction,
        input: {
          memberId: parsed.memberId,
          amount: parsed.amount,
          method: parsed.method,
          occurredAt: parsed.occurredAt || undefined,
          externalReference: parsed.externalReference || undefined,
          note: parsed.note || undefined,
        },
      },
      { onSuccess: onClose },
    )
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={direction === 'deposit' ? 'Depositar al Ahorro Anual' : 'Retirar del Ahorro Anual'}
      description={direction === 'deposit'
        ? 'El depósito se acredita al Ahorro Anual para crédito y genera un comprobante secuencial.'
        : 'El retiro verifica liquidez de caja y que el monto no esté bloqueado por garantías vigentes.'}
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button loading={mutation.isPending} onClick={submit}>{direction === 'deposit' ? 'Depositar' : 'Retirar'}</Button></>}
    >
      <div className="space-y-4">
        {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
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
          <Field label="Monto" required error={form.errors.amount}>
            <Input type="number" min="0.01" step="0.01" inputMode="decimal" value={form.values.amount} onChange={(event) => form.setValue('amount', event.target.value)} />
          </Field>
          <Field label="Medio de pago" error={form.errors.method}>
            <Select value={form.values.method} onChange={(event) => form.setValue('method', event.target.value)}>
              {paymentMethods.map((method) => <option key={method} value={method}>{statusLabel(method)}</option>)}
            </Select>
          </Field>
          <Field label="Fecha exacta" error={form.errors.occurredAt}>
            <Input type="date" value={form.values.occurredAt} onChange={(event) => form.setValue('occurredAt', event.target.value)} />
          </Field>
          <Field label="Referencia externa" error={form.errors.externalReference}>
            <Input value={form.values.externalReference} onChange={(event) => form.setValue('externalReference', event.target.value)} />
          </Field>
        </FormGrid>
        <Field label="Nota" error={form.errors.note}>
          <Textarea rows={2} value={form.values.note} onChange={(event) => form.setValue('note', event.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
