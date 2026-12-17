import { useState } from 'react'
import {
  ArrowUpFromLine,
  CalendarDays,
  Eye,
  HandCoins,
  LockKeyhole,
  Plus,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  Modal,
  PageHeader,
  StatCard,
  Tabs,
  type Column,
} from '@/components/ui'
import { ErrorState, LoadingState } from '@/components/ui/States'
import { ReceiptDetailModal } from '@/features/receipts/ReceiptDetailModal'
import { ProfitDistributionPanel } from '@/features/profit-distributions/ProfitDistributionPage'
import { AdminAccountMovementDialog } from '@/features/savings/AdminAccountMovementDialog'
import { VoluntaryWithdrawalDialog } from '@/features/savings/VoluntaryWithdrawalDialog'
import {
  useMemberSavings,
  useSavingsStatement,
  useVoluntaryFund,
} from '@/features/savings/hooks'
import type {
  StatementItem,
  VoluntaryFundRow,
} from '@/features/savings/api'
import { useAuthStore } from '@/stores/useAuthStore'
import { dateOnly, dateTime, money, number, statusLabel } from '@/lib/format'
import { getErrorMessage } from '@/lib/forms'

const tabs = [
  { key: 'summary', label: 'Resumen del fondo', icon: <HandCoins size={14} /> },
  { key: 'profits', label: 'Rendimientos', icon: <TrendingUp size={14} /> },
]

/** Capital aportado neto = depósitos al fondo menos retiros. */
function netCapital(contributed: string | undefined, withdrawn: string | undefined): string {
  const value = Number(contributed ?? 0) - Number(withdrawn ?? 0)
  return Number.isFinite(value) ? value.toFixed(2) : '0.00'
}

/** Motivo por el que el retiro directo de la fila está deshabilitado. */
function withdrawalBlockReason(row: VoluntaryFundRow): string | null {
  const available = Number(row.available ?? 0)
  const blocked = Number(row.blocked ?? 0)
  const status = row.memberStatus ?? ''

  if (!Number.isFinite(available) || available <= 0) {
    if (blocked > 0) {
      return `Sin saldo disponible: ${money(row.blocked)} está bloqueado en garantías y no puede retirarse.`
    }
    return 'El socio no tiene saldo disponible para retiro ($0.00).'
  }

  if (status && status !== 'active' && status !== 'withdrawn') {
    return `Socio en estado ${statusLabel(status)}: no habilitado para retiros.`
  }

  if (status === 'withdrawn' && blocked > 0) {
    return 'Socio retirado con saldo bloqueado en garantías: no se puede liquidar mientras exista bloqueo.'
  }

  if (row.withdrawalLocked) {
    return `Ahorro Anual con permanencia mínima: el retiro se habilita desde ${row.withdrawalEligibleOn ? dateOnly(row.withdrawalEligibleOn) : 'la fecha configurada'} (${number(row.daysUntilWithdrawal ?? 0)} día(s) restantes).`
  }

  return null
}

export default function VoluntaryFundPage() {
  const canCollect = useAuthStore((state) => state.can('savings.collect'))
  const canDistribute = useAuthStore((state) => state.can('credit.profit_distribute'))
  const fund = useVoluntaryFund(true)
  const [tab, setTab] = useState('summary')
  const [detailMember, setDetailMember] = useState<VoluntaryFundRow | null>(null)
  const [movementMember, setMovementMember] = useState<VoluntaryFundRow | null>(null)
  const [depositOpen, setDepositOpen] = useState(false)
  const [withdrawOpen, setWithdrawOpen] = useState(false)
  const [withdrawMember, setWithdrawMember] = useState<VoluntaryFundRow | null>(null)
  const [receiptId, setReceiptId] = useState<string | null>(null)

  const summary = fund.data?.summary
  const policy = fund.data?.policy

  const columns: Array<Column<VoluntaryFundRow>> = [
    {
      key: 'member',
      header: 'Socio',
      className: 'min-w-[180px]',
      headerClassName: 'min-w-[180px]',
      cell: (row) => (
        <div>
          <p className="font-medium">{row.memberName}</p>
          <p className="text-[10.5px] text-[var(--muted-foreground)]">{row.memberCode}</p>
        </div>
      ),
    },
    {
      key: 'capital',
      header: 'Capital aportado neto',
      className: 'min-w-[140px] text-right',
      headerClassName: 'min-w-[140px] text-right',
      cell: (row) => (
        <div>
          <p className="font-semibold tabular-nums">{money(netCapital(row.contributed, row.withdrawn))}</p>
          <p className="text-[10.5px] text-[var(--muted-foreground)]">
            Aportes {money(row.contributed)} · Retiros {money(row.withdrawn)}
          </p>
        </div>
      ),
    },
    { key: 'profits', header: 'Rendimientos acreditados', className: 'min-w-[115px] text-right', headerClassName: 'min-w-[115px] text-right', cell: (row) => <span className="font-semibold text-[var(--primary)] tabular-nums">{money(row.profits)}</span> },
    { key: 'balance', header: 'Saldo total', className: 'min-w-[100px] text-right', headerClassName: 'min-w-[100px] text-right', cell: (row) => <span className="tabular-nums">{money(row.balance)}</span> },
    { key: 'blocked', header: 'Bloqueado en garantías', className: 'min-w-[120px] text-right', headerClassName: 'min-w-[120px] text-right', cell: (row) => <span className="text-[var(--destructive)] tabular-nums">{money(row.blocked)}</span> },
    { key: 'available', header: 'Disponible para retiro', className: 'min-w-[125px] text-right', headerClassName: 'min-w-[125px] text-right', cell: (row) => <span className="font-semibold tabular-nums">{money(row.available)}</span> },
    {
      key: 'first',
      header: 'Primer depósito / retiro',
      className: 'min-w-[150px]',
      headerClassName: 'min-w-[150px]',
      cell: (row) => (
        <div>
          <p>{row.firstDepositOn ? dateOnly(row.firstDepositOn) : '—'}</p>
          <p className="text-[10.5px] text-[var(--muted-foreground)]">
            {number(row.daysInFund)} días ·{' '}
            {row.withdrawalLocked
              ? `habilitado ${row.withdrawalEligibleOn ? dateOnly(row.withdrawalEligibleOn) : '—'}`
              : 'retiro habilitado'}
          </p>
        </div>
      ),
    },
    { key: 'last', header: 'Último movimiento', className: 'min-w-[115px]', headerClassName: 'min-w-[115px]', cell: (row) => row.lastMovementOn ? dateOnly(row.lastMovementOn) : '—' },
    {
      key: 'action',
      header: '',
      className: 'min-w-[250px] text-right',
      headerClassName: 'min-w-[250px] text-right',
      cell: (row) => {
        const blockReason = withdrawalBlockReason(row)
        return (
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="secondary" icon={<Eye size={13} />} onClick={() => setDetailMember(row)}>
              Ver
            </Button>
            {canCollect ? (
              <>
                <span
                  className="inline-flex"
                  title={blockReason ?? 'Registrar retiro del Ahorro Anual'}
                >
                  <Button
                    size="sm"
                    icon={<ArrowUpFromLine size={13} />}
                    disabled={Boolean(blockReason)}
                    aria-label={
                      blockReason
                        ? `Retiro no disponible para ${row.memberName}: ${blockReason}`
                        : `Registrar retiro para ${row.memberName}`
                    }
                    onClick={() => {
                      setWithdrawMember(row)
                      setWithdrawOpen(true)
                    }}
                  >
                    Retirar
                  </Button>
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<HandCoins size={13} />}
                  onClick={() => setMovementMember(row)}
                >
                  Aporte
                </Button>
              </>
            ) : null}
          </div>
        )
      },
    },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Cuentas SEPS"
        title="Ahorro Anual y Rendimientos"
        description="Aportaciones anuales por socio, permanencia mínima configurable, rendimientos e historial de lotes con sus comprobantes."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canCollect ? (
              <>
                <Button
                  icon={<Plus size={15} />}
                  onClick={() => setDepositOpen(true)}
                >
                  Registrar aporte al Ahorro Anual
                </Button>
                <Button
                  variant="secondary"
                  icon={<ArrowUpFromLine size={15} />}
                  onClick={() => {
                    setWithdrawMember(null)
                    setWithdrawOpen(true)
                  }}
                >
                  Registrar retiro
                </Button>
              </>
            ) : null}
            {!canCollect && !canDistribute ? (
              <Badge tone="gray">Solo lectura · auditoría</Badge>
            ) : canCollect ? (
              <Badge tone="blue">Operaciones habilitadas</Badge>
            ) : null}
          </div>
        }
      />

      <Tabs items={tabs} value={tab} onChange={setTab} className="mb-4" />

      {tab === 'summary' ? (
        <div className="space-y-4">
          {fund.isError ? (
            <ErrorState message={getErrorMessage(fund.error)} onRetry={() => fund.refetch()} />
          ) : fund.isPending ? (
            <LoadingState label="Cargando Ahorro Anual…" />
          ) : (
            <>
              <div className="rounded-xl border border-[#dbe6e0] bg-[#f8fbf9] p-4 text-[11.5px] leading-relaxed text-[var(--muted-foreground)]">
                <p className="text-[12.5px] font-semibold text-[var(--foreground)]">Cómo leer el Ahorro Anual</p>
                <p className="mt-1.5">
                  <strong className="text-[var(--foreground)]">Capital aportado neto</strong> = depósitos menos retiros.
                  {' '}<strong className="text-[var(--foreground)]">Saldo total</strong> = capital neto + rendimientos acreditados.
                  {' '}<strong className="text-[var(--foreground)]">Disponible para retiro</strong> = saldo total menos lo bloqueado como garantía de créditos activos.
                </p>
                <p className="mt-1.5">
                  <strong className="text-[var(--foreground)]">Permanencia mínima:</strong> {number(policy?.minimumWithdrawalDays ?? 365)} días desde el primer depósito del ciclo.
                  {' '}<strong className="text-[var(--foreground)]">Gasto Administrativo:</strong> {money(policy?.adminExpense ?? '1.00')} por retiro, registrado como ingreso de la Caja.
                  {' '}<strong className="text-[var(--foreground)]">Tasas vigentes:</strong> período {policy?.rateValidityYear ?? new Date().getFullYear()}.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard label="Total en caja" value={money(summary?.balance)} icon={<Wallet size={15} />} hint={`${number(summary?.members ?? 0)} socios`} />
                <StatCard
                  label="Capital aportado neto"
                  value={money(netCapital(summary?.contributed, summary?.withdrawn))}
                  tone="blue"
                  icon={<HandCoins size={15} />}
                  hint={`Aportes ${money(summary?.contributed)} · Retiros ${money(summary?.withdrawn)}`}
                />
                <StatCard label="Rendimientos acreditados" value={money(summary?.profits)} tone="green" icon={<TrendingUp size={15} />} />
                <StatCard label="Disponible para retiro" value={money(summary?.available)} tone="violet" icon={<Wallet size={15} />} hint="Saldo no bloqueado" />
              </div>

              <Card>
                <div className="grid grid-cols-2 divide-[var(--border)] sm:grid-cols-4 sm:divide-x">
                  <div className="p-4">
                    <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--muted-foreground)]">Bloqueado en garantías</p>
                    <p className="mt-1.5 text-[17px] font-semibold leading-none text-[var(--destructive)] tabular-nums">{money(summary?.blocked)}</p>
                    <p className="mt-1.5 text-[10.5px] text-[var(--muted-foreground)]">Créditos activos</p>
                  </div>
                  <div className="p-4">
                    <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--muted-foreground)]">Aportes brutos</p>
                    <p className="mt-1.5 text-[17px] font-semibold leading-none tabular-nums">{money(summary?.contributed)}</p>
                  </div>
                  <div className="p-4">
                    <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--muted-foreground)]">Retiros</p>
                    <p className="mt-1.5 text-[17px] font-semibold leading-none tabular-nums">{money(summary?.withdrawn)}</p>
                  </div>
                  <div className="p-4">
                    <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--muted-foreground)]">Socios</p>
                    <p className="mt-1.5 text-[17px] font-semibold leading-none tabular-nums">{number(summary?.members ?? 0)}</p>
                    <p className="mt-1.5 text-[10.5px] text-[var(--muted-foreground)]">Con Ahorro Anual</p>
                  </div>
                </div>
              </Card>

              <Card>
                <CardHeader
                  title="Detalle por socio"
                  description="Capital neto, rendimientos acreditados, saldo total, bloqueo, disponible para retiro, permanencia y último movimiento."
                  icon={<Users size={16} />}
                  actions={<Badge tone="blue">{number(fund.data?.data.length ?? 0)} socios</Badge>}
                />
                <DataTable
                  columns={columns}
                  rows={fund.data?.data ?? []}
                  rowKey={(row) => row.memberId}
                  loading={fund.isPending}
                  tableClassName="min-w-[1300px]"
                  emptyTitle="Sin cuentas de Ahorro Anual registradas"
                  emptyDescription="Las aportaciones anuales de los socios aparecerán aquí."
                />
              </Card>
            </>
          )}
        </div>
      ) : null}

      {tab === 'profits' ? <ProfitDistributionPanel /> : null}

      {detailMember ? (
        <MemberFundDetail
          member={detailMember}
          onClose={() => setDetailMember(null)}
          onReceipt={setReceiptId}
        />
      ) : null}

      {depositOpen ? (
        <AdminAccountMovementDialog
          open
          onClose={() => setDepositOpen(false)}
          initialAccountType="voluntary_credit_fund"
          initialDirection="deposit"
          lockAccountType
          lockDirection
          onCreated={(receipt) => setReceiptId(receipt.id)}
        />
      ) : null}

      {movementMember ? (
        <AdminAccountMovementDialog
          open
          onClose={() => setMovementMember(null)}
          member={{ id: movementMember.memberId, memberCode: movementMember.memberCode, name: movementMember.memberName }}
          initialAccountType="voluntary_credit_fund"
          initialDirection="deposit"
          lockDirection
          onCreated={(receipt) => setReceiptId(receipt.id)}
        />
      ) : null}

      {withdrawOpen ? (
        <VoluntaryWithdrawalDialog
          open
          onClose={() => {
            setWithdrawOpen(false)
            setWithdrawMember(null)
          }}
          member={
            withdrawMember
              ? {
                  id: withdrawMember.memberId,
                  memberCode: withdrawMember.memberCode,
                  name: withdrawMember.memberName,
                }
              : null
          }
          onCreated={(receipt) => setReceiptId(receipt.id)}
        />
      ) : null}

      <ReceiptDetailModal receiptId={receiptId} onClose={() => setReceiptId(null)} />
    </div>
  )
}

function MemberFundDetail({
  member,
  onClose,
  onReceipt,
}: {
  member: VoluntaryFundRow
  onClose: () => void
  onReceipt: (receiptId: string) => void
}) {
  const account = useMemberSavings(member.memberId)
  const statement = useSavingsStatement(member.memberId, {
    accountType: 'voluntary_credit_fund',
    page: 1,
    limit: 50,
  })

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
          <button type="button" className="font-mono text-[11px] font-semibold text-[var(--primary)]" onClick={() => onReceipt(row.receipt!.id)}>
            {row.receipt.receiptNumber}
          </button>
        ) : '—',
    },
  ]

  return (
    <Modal
      open
      onClose={onClose}
      title={`${member.memberCode} · ${member.memberName}`}
      description="Detalle del Ahorro Anual y sus comprobantes secuenciales."
      size="xl"
      footer={<Button variant="secondary" onClick={onClose}>Cerrar</Button>}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label="Capital aportado neto"
            value={money(netCapital(member.contributed, member.withdrawn))}
            tone="blue"
            icon={<HandCoins size={15} />}
            hint={`Aportes ${money(member.contributed)} · Retiros ${money(member.withdrawn)}`}
          />
          <StatCard label="Rendimientos acreditados" value={money(member.profits)} tone="green" icon={<TrendingUp size={15} />} />
          <StatCard label="Saldo bloqueado" value={money(member.blocked)} tone="red" icon={<LockKeyhole size={15} />} hint="Garantía de créditos" />
          <StatCard label="Disponible para retiro" value={money(member.available)} tone="violet" icon={<Wallet size={15} />} hint={`Saldo total ${money(member.balance)}`} />
        </div>

        <p className="text-[11px] leading-relaxed text-[var(--muted-foreground)]">
          Saldo total <strong className="text-[var(--foreground)]">{money(member.balance)}</strong> = capital neto{' '}
          {money(netCapital(member.contributed, member.withdrawn))} + rendimientos {money(member.profits)}.
          El disponible para retiro descuenta {money(member.blocked)} bloqueados como garantía.
        </p>

        <div className="grid gap-3 text-xs sm:grid-cols-4">
          <div className="rounded-lg bg-[var(--muted)] p-3">
            <p className="text-[var(--muted-foreground)]">Retirado</p>
            <p className="mt-1 font-semibold">{money(member.withdrawn)}</p>
          </div>
          <div className="rounded-lg bg-[var(--muted)] p-3">
            <p className="text-[var(--muted-foreground)]">Primer depósito</p>
            <p className="mt-1 font-semibold">{member.firstDepositOn ? dateOnly(member.firstDepositOn) : '—'}</p>
          </div>
          <div className="rounded-lg bg-[var(--muted)] p-3">
            <p className="text-[var(--muted-foreground)]">Días en el fondo</p>
            <p className="mt-1 font-semibold">{number(member.daysInFund)}</p>
          </div>
          <div className="rounded-lg bg-[var(--muted)] p-3">
            <p className="text-[var(--muted-foreground)]">Último movimiento</p>
            <p className="mt-1 font-semibold">{member.lastMovementOn ? dateOnly(member.lastMovementOn) : '—'}</p>
          </div>
        </div>

        {account.data ? (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge tone="blue">Cuenta {statusLabel(account.data.plan?.code ?? 'voluntaria')}</Badge>
            <Badge tone="green">Total disponible {money(account.data.balances.available.total)}</Badge>
            <span className="text-[var(--muted-foreground)]">Bloqueo por garantías: {money(account.data.balances.blocked)}</span>
          </div>
        ) : null}

        <Card>
          <CardHeader title="Movimientos y comprobantes" icon={<CalendarDays size={16} />} />
          {statement.isError ? (
            <ErrorState message={getErrorMessage(statement.error)} onRetry={() => statement.refetch()} />
          ) : (
            <DataTable
              columns={columns}
              rows={statement.data?.data ?? []}
              rowKey={(row) => row.id}
              loading={statement.isPending}
              emptyTitle="Sin movimientos voluntarios"
            />
          )}
        </Card>
      </div>
    </Modal>
  )
}
