import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  CheckCircle2,
  ChevronRight,
  FileText,
  HandCoins,
  PiggyBank,
  ReceiptText,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import {
  Button,
  Card as AgroCard,
  CardHeader as AgroCardHeader,
  EmptyState,
  PageHeader,
} from '@/components/agro/Ui'
import { Badge } from '@/components/ui/Badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card'
import { useMember } from '@/context/MemberContext'
import {
  compactMoney,
  formatDate,
  formatTodayLong,
  money,
  percent,
  signedMoney,
} from '@/lib/agroFormat'
import { useInicioSummary } from '@/features/dashboard/hooks'
import {
  MOVEMENT_CLASS,
  MOVEMENT_LABEL,
  buildMonthlyHistory,
  type MovementType,
  type MovementView,
} from '@/lib/agroMappers'
import { useAuthStore } from '@/stores/useAuthStore'
import { cn } from '@/lib/utils'

function BalanceTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value?: number }>; label?: string }) {
  if (!active || !payload || payload.length === 0) return null
  return (
    <div className="chart-tooltip">
      <span>{label}</span>
      <strong>{money(Number(payload[0]?.value ?? 0))}</strong>
      <small>Saldo ahorrado</small>
    </div>
  )
}

function movementIcon(type: MovementType) {
  if (type === 'deposito') return <ArrowDownToLine size={16} />
  if (type === 'retiro') return <ArrowUpFromLine size={16} />
  return <TrendingUp size={16} />
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const {
    accounts,
    movements,
    statementItems,
    savings,
    memberName,
    memberCode,
    isStaff,
    canManageSavings,
  } = useMember()
  const user = useAuthStore((state) => state.user)
  const inicioSummary = useInicioSummary()
  const accounting = inicioSummary.data

  const [range, setRange] = useState<'6M' | '12M'>('12M')

  const total = Number(savings?.balance ?? 0)
  const blocked = Number(savings?.balances.blocked ?? 0)
  const plan = savings?.plan
  const monthlyContribution = Number(plan?.amount ?? 0)
  const dueDay = plan?.dueDay ?? 1
  const firstName = (user?.name ?? '').split(' ')[0] || 'Hola'
  const todayLabel = formatTodayLong()
  const greetingLabel = todayLabel.charAt(0).toUpperCase() + todayLabel.slice(1)

  const accountsTotal = useMemo(() => accounts.reduce((sum, account) => sum + account.balance, 0), [accounts])
  const displayTotal = total > 0 || savings ? total : accountsTotal

  const evolutionData = useMemo(() => {
    const history = buildMonthlyHistory(statementItems, range === '6M' ? 6 : 12)
    return history.map((point) => ({ label: point.label, balance: point.balance }))
  }, [statementItems, range])

  const evolutionGrowth = useMemo(() => {
    if (evolutionData.length < 2) return { amount: 0, pct: null as number | null }
    const first = evolutionData[0].balance
    const last = evolutionData[evolutionData.length - 1].balance
    return { amount: last - first, pct: first > 0 ? ((last - first) / first) * 100 : null }
  }, [evolutionData])

  const accountingLoading = inicioSummary.isPending
  const accountingUnavailable = inicioSummary.isError && !accounting
  const formatAccountingValue = (value: string | undefined) =>
    accountingLoading ? '…' : accountingUnavailable || value === undefined ? '—' : money(Number(value))
  const formatAccountingCount = (value: number | undefined) =>
    accountingLoading ? '…' : accountingUnavailable || value === undefined ? '—' : String(value)
  const accountingFoot = accountingUnavailable
    ? 'No se pudo cargar el resumen contable.'
    : 'Actualizado desde la contabilidad real.'

  const recentMovements = useMemo(() => movements.slice(0, 6), [movements])
  const hasChartData = statementItems.length > 0 && evolutionData.some((point) => point.balance > 0)
  const savingsTotalValue = formatAccountingValue(accounting?.soloAhorroIntocable)
  const adminExpensesValue = formatAccountingValue(accounting?.gastosAdministrativos)
  const initialContributionsValue = formatAccountingValue(accounting?.breakdown.aportesIniciales)

  const subtitle = isStaff
    ? `Estás gestionando la cuenta de ${memberName}${memberCode ? ` (${memberCode})` : ''}. Esta es la radiografía real de su ahorro.`
    : 'Esta es la radiografía de tu cosecha financiera. Cada aporte de hoy construye tu mañana.'

  return (
    <div className="page-stack dashboard-page">
      <PageHeader
        eyebrow={greetingLabel}
        title={`Hola, ${firstName}`}
        subtitle={subtitle}
        actions={
          <Button variant="secondary" icon={<FileText size={16} />} onClick={() => navigate('/reportes')}>
            Ver reportes
          </Button>
        }
      />

      <section className="grid grid-cols-1 gap-4 md:grid-cols-3" aria-label="Indicadores principales">
        <Card className="flex min-h-[220px] flex-col border-t-4 border-t-[var(--green)]">
          <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
            <div className="min-w-0 space-y-1.5">
              <CardDescription className="text-[11px] font-bold uppercase tracking-[0.09em]">
                Total de Ahorro
              </CardDescription>
              <CardTitle className="break-words text-[clamp(30px,3vw,40px)] font-extrabold leading-none tracking-[-0.04em] tabular-nums">
                {savingsTotalValue}
              </CardTitle>
            </div>
            <span
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-border bg-muted text-[var(--green-dark)]"
              aria-hidden="true"
            >
              <PiggyBank size={21} />
            </span>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-4">
            <p className="text-xs font-medium leading-relaxed text-muted-foreground">
              Ahorro neto reembolsable e intocable de los socios.
            </p>
            <div className="mt-auto flex flex-wrap items-center gap-2">
              <Badge tone="green" className="gap-1.5">
                <CheckCircle2 size={12} />{' '}
                {formatAccountingCount(accounting?.breakdown.movimientosAhorroMensual)}
              </Badge>
              <span className="text-[11px] font-medium text-muted-foreground">
                movimientos de ahorro mensual
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="flex min-h-[220px] flex-col border-t-4 border-t-[var(--orange)]">
          <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
            <div className="min-w-0 space-y-1.5">
              <CardDescription className="text-[11px] font-bold uppercase tracking-[0.09em]">
                Gastos Administrativos
              </CardDescription>
              <CardTitle className="break-words text-[clamp(30px,3vw,40px)] font-extrabold leading-none tracking-[-0.04em] tabular-nums">
                {adminExpensesValue}
              </CardTitle>
            </div>
            <span
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-border bg-muted text-[var(--orange-dark)]"
              aria-hidden="true"
            >
              <ReceiptText size={21} />
            </span>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-4">
            <p className="text-xs font-medium leading-relaxed text-muted-foreground">
              Retenido de Ahorro Mensual ($1/mes).
            </p>
            <div className="mt-auto flex flex-wrap items-center gap-2">
              <Badge tone="amber">$1/mes retenido</Badge>
              <span className="text-[11px] font-semibold text-muted-foreground">{accountingFoot}</span>
            </div>
          </CardContent>
        </Card>

        <Card className="flex min-h-[220px] flex-col border-t-4 border-t-[var(--gold)]">
          <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
            <div className="min-w-0 space-y-1.5">
              <CardDescription className="text-[11px] font-bold uppercase tracking-[0.09em]">
                Fondo de Aportaciones
              </CardDescription>
              <CardTitle className="break-words text-[clamp(30px,3vw,40px)] font-extrabold leading-none tracking-[-0.04em] tabular-nums">
                {initialContributionsValue}
              </CardTitle>
            </div>
            <span
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-border bg-muted text-[var(--gold-dark)]"
              aria-hidden="true"
            >
              <HandCoins size={21} />
            </span>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-4">
            <p className="text-xs font-medium leading-relaxed text-muted-foreground">
              Total de aportaciones iniciales de los socios.
            </p>
            <div className="mt-auto flex flex-wrap items-center gap-2">
              <Badge tone="gray">Aporte inicial</Badge>
              <span className="text-[11px] font-semibold text-muted-foreground">{accountingFoot}</span>
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="dashboard-charts dashboard-charts-2" aria-label="Gráficos de ahorro">
        <AgroCard className="chart-card chart-evolution">
          <AgroCardHeader
            kicker="Flujo de ahorro"
            title="Evolución del saldo ahorrado"
            action={
              <div className="segmented" role="tablist" aria-label="Rango de tiempo">
                {(['6M', '12M'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    role="tab"
                    aria-selected={range === option}
                    className={cn('segmented-btn', range === option && 'is-active')}
                    onClick={() => setRange(option)}
                  >
                    {option === '6M' ? '6 meses' : '12 meses'}
                  </button>
                ))}
              </div>
            }
          />
          <div className="chart-summary">
            <div>
              <span>Saldo actual</span>
              <strong>{money(displayTotal)}</strong>
            </div>
            <span className="chart-delta">
              <TrendingUp size={15} /> +{money(evolutionGrowth.amount)}
              {evolutionGrowth.pct !== null ? ` (${percent(evolutionGrowth.pct, 1)})` : ''}
            </span>
          </div>
          <div className="chart-box chart-box-line">
            {hasChartData ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={evolutionData} margin={{ top: 14, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="balanceFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#4E6E1E" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#4E6E1E" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#ECEFE7" strokeDasharray="4 6" />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#6B7280', fontSize: 11, fontFamily: 'Manrope Variable' }}
                    tickMargin={10}
                    interval="preserveStartEnd"
                    minTickGap={18}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    width={52}
                    tick={{ fill: '#6B7280', fontSize: 11, fontFamily: 'Manrope Variable' }}
                    tickFormatter={(value: number) => compactMoney(value)}
                    domain={[0, 'auto']}
                  />
                  <Tooltip content={<BalanceTooltip />} cursor={{ stroke: '#4E6E1E', strokeOpacity: 0.25, strokeDasharray: '4 4' }} />
                  <Area
                    type="monotone"
                    dataKey="balance"
                    stroke="#4E6E1E"
                    strokeWidth={2.6}
                    fill="url(#balanceFill)"
                    activeDot={{ r: 5, fill: '#4E6E1E', stroke: '#FFFFFF', strokeWidth: 3 }}
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="chart-empty">
                <span className="chart-empty-icon">
                  <TrendingUp size={22} />
                </span>
                <b>Aún no hay movimientos en tu historial</b>
                <p>Cuando se registre tu primer depósito o aportación, aquí verás la evolución de tu saldo.</p>
              </div>
            )}
          </div>
        </AgroCard>

        <AgroCard className="chart-card chart-accounts">
          <AgroCardHeader kicker="Distribución" title="Resumen de cuentas" />
          <div className="account-bars">
            {accounts.map((account, index) => {
              const share = displayTotal > 0 ? (account.balance / displayTotal) * 100 : 0
              return (
                <div className="account-bar" key={account.id}>
                  <div className="account-bar-head">
                    <span className={cn('account-dot', `dot-${account.accent}`)} aria-hidden="true" />
                    <div className="account-bar-copy">
                      <span className="account-bar-name">
                        {account.name}
                        {index === 0 ? <em>Principal</em> : null}
                      </span>
                      <small>{percent(share, 1)} del total</small>
                    </div>
                    <strong>{money(account.balance)}</strong>
                  </div>
                  <div className="account-bar-track" aria-hidden="true">
                    <span
                      className={cn('account-bar-fill', `fill-${account.accent}`)}
                      style={{ width: `${Math.max(share, 2)}%`, minWidth: account.balance > 0 ? 6 : 0 }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
          <div className="account-bars-foot">
            <span>Total ahorrado</span>
            <strong>{money(displayTotal)}</strong>
          </div>
          <div className="account-bars-note">
            <PiggyBank size={15} />
            <span>
              {blocked > 0
                ? `Saldo bloqueado como garantía de crédito: ${money(blocked)}.`
                : plan
                  ? `Plan ${plan.code} · Aporte mensual de ${money(monthlyContribution)} con vencimiento el día ${dueDay}.`
                  : 'Consulta las condiciones de cada cuenta de ahorro.'}
            </span>
          </div>
        </AgroCard>
      </section>

      <section aria-label="Movimientos recientes">
        <AgroCard className="table-card w-full">
          <AgroCardHeader
            kicker="Actividad reciente"
            title="Últimos movimientos"
            subtitle="Todo lo que entra y sale de las cuentas de ahorro, en un solo lugar."
            action={
              <Link to="/depositos" className="text-link">
                Ver todos <ArrowRight size={15} />
              </Link>
            }
          />
          {recentMovements.length === 0 ? (
            <EmptyState
              icon={<Wallet size={24} />}
              title="Todavía no hay movimientos"
              description={
                canManageSavings
                  ? 'Cuando se registren depósitos o aportes aparecerán aquí.'
                  : 'Cuando se registren aportes o movimientos en tus cuentas, aparecerán aquí.'
              }
            />
          ) : (
            <>
              <div className="table-scroll">
                <table className="data-table movement-table">
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Concepto</th>
                      <th>Tipo</th>
                      <th className="align-right">Monto</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentMovements.map((movement: MovementView) => (
                      <tr key={movement.id}>
                        <td className="cell-date">{formatDate(movement.date)}</td>
                        <td>
                          <div className="movement-concept">
                            <span className={cn('movement-icon', MOVEMENT_CLASS[movement.type])}>
                              {movementIcon(movement.type)}
                            </span>
                            <span className="movement-concept-copy">
                              <b>{movement.concept}</b>
                              {movement.adminFee && movement.adminFee > 0 ? (
                                <small>
                                  Pago {money(movement.grossAmount ?? Math.abs(movement.signedAmount))} · Ahorro{' '}
                                  {money(movement.amount)} · Gasto adm. {money(movement.adminFee)}
                                </small>
                              ) : (
                                <small>{movement.accountName}</small>
                              )}
                            </span>
                          </div>
                        </td>
                        <td>
                          <span className={cn('type-pill', MOVEMENT_CLASS[movement.type])}>
                            {MOVEMENT_LABEL[movement.type]}
                          </span>
                        </td>
                        <td className="align-right amount-cell">
                          {signedMoney(movement.signedAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="table-footer">
                <span>
                  Mostrando los {recentMovements.length} movimientos más recientes de {movements.length}
                </span>
                <Link to="/depositos" className="text-link">
                  Ver historial completo <ChevronRight size={15} />
                </Link>
              </div>
            </>
          )}
        </AgroCard>
      </section>
    </div>
  )
}
