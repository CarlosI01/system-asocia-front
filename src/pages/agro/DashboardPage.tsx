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
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { PageHeader } from '@/components/ui/PageHeader'
import { Separator } from '@/components/ui/Separator'
import { Skeleton } from '@/components/ui/Skeleton'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { useMember } from '@/context/MemberContext'
import {
  compactMoney,
  formatDate,
  formatTodayLong,
  money,
  percent,
  signedMoney,
} from '@/lib/agroFormat'
import { getErrorMessage } from '@/lib/forms'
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

function BalanceTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: Array<{ value?: number }>
  label?: string
}) {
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

function movementTone(type: MovementType): 'green' | 'amber' | 'violet' {
  if (type === 'deposito') return 'green'
  if (type === 'retiro') return 'amber'
  return 'violet'
}

function MetricValue({ loading, value }: { loading: boolean; value: string }) {
  if (loading) return <Skeleton className="h-9 w-32" />
  return <>{value}</>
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
    contextLoading,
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
  const accountingError = accountingUnavailable
    ? getErrorMessage(inicioSummary.error)
    : null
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

  const movementColumns = useMemo<Array<Column<MovementView>>>(
    () => [
      {
        key: 'date',
        header: 'Fecha',
        className: 'whitespace-nowrap text-[11.5px] font-medium text-slate-700',
        cell: (movement) => formatDate(movement.date),
      },
      {
        key: 'concept',
        header: 'Concepto',
        cell: (movement) => (
          <div className="flex items-center gap-2.5">
            <span className={cn('movement-icon', MOVEMENT_CLASS[movement.type])}>
              {movementIcon(movement.type)}
            </span>
            <span className="min-w-0">
              <b className="block max-w-[320px] truncate text-[12.5px] font-semibold text-slate-950">
                {movement.concept}
              </b>
              {movement.adminFee && movement.adminFee > 0 ? (
                <small className="block text-[11px] font-medium text-slate-700">
                  Pago {money(movement.grossAmount ?? Math.abs(movement.signedAmount))} · Ahorro{' '}
                  {money(movement.amount)} · Gasto adm. {money(movement.adminFee)}
                </small>
              ) : (
                <small className="block text-[11px] font-medium text-slate-700">
                  {movement.accountName}
                </small>
              )}
            </span>
          </div>
        ),
      },
      {
        key: 'type',
        header: 'Tipo',
        cell: (movement) => (
          <Badge tone={movementTone(movement.type)}>{MOVEMENT_LABEL[movement.type]}</Badge>
        ),
      },
      {
        key: 'amount',
        header: 'Monto',
        headerClassName: 'text-right',
        className: 'whitespace-nowrap text-right text-[12.5px] font-bold text-slate-950 tabular-nums',
        cell: (movement) => signedMoney(movement.signedAmount),
      },
    ],
    [],
  )

  const subtitle = isStaff
    ? `Estás gestionando la cuenta de ${memberName}${memberCode ? ` (${memberCode})` : ''}. Esta es la radiografía real de su ahorro.`
    : 'Esta es la radiografía de tu cosecha financiera. Cada aporte de hoy construye tu mañana.'

  return (
    <div className="page-stack dashboard-page bg-background text-foreground">
      <PageHeader
        eyebrow={greetingLabel}
        title={`Hola, ${firstName}`}
        description={subtitle}
        actions={
          <Button
            variant="secondary"
            size="md"
            icon={<FileText size={16} />}
            onClick={() => navigate('/reportes')}
          >
            Ver reportes
          </Button>
        }
      />

      {accountingUnavailable ? (
        <Card className="bg-card text-card-foreground">
          <CardContent className="p-0">
            <ErrorState
              title="No pudimos cargar el resumen contable"
              message={accountingError ?? 'Revisa la conexión con el servidor e inténtalo nuevamente.'}
              onRetry={() => {
                void inicioSummary.refetch()
              }}
            />
          </CardContent>
        </Card>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-3" aria-label="Indicadores principales">
          <Card className="flex min-h-[230px] flex-col border-t-4 border-t-[var(--green)] bg-card text-card-foreground">
            <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
              <div className="min-w-0 space-y-1.5">
                <CardDescription className="text-[11px] font-bold uppercase tracking-[0.09em] text-slate-700">
                  Total de Ahorro
                </CardDescription>
                <CardTitle className="break-words text-[clamp(30px,3vw,40px)] font-extrabold leading-none tracking-[-0.04em] text-slate-950 tabular-nums">
                  <MetricValue loading={accountingLoading} value={savingsTotalValue} />
                </CardTitle>
              </div>
              <span
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-border bg-slate-100 text-[var(--green-dark)]"
                aria-hidden="true"
              >
                <PiggyBank size={21} />
              </span>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-4">
              {accountingLoading ? (
                <>
                  <Skeleton className="h-4 w-52" />
                  <Skeleton className="h-6 w-32 rounded-full" />
                </>
              ) : (
                <>
                  <p className="text-xs font-medium leading-relaxed text-slate-700">
                    Ahorro neto reembolsable e intocable de los socios.
                  </p>
                  <div className="mt-auto flex flex-wrap items-center gap-2">
                    <Badge tone="green" className="gap-1.5">
                      <CheckCircle2 size={12} />{' '}
                      {formatAccountingCount(accounting?.breakdown.movimientosAhorroMensual)}
                    </Badge>
                    <span className="text-[11px] font-semibold text-slate-700">
                      movimientos de ahorro mensual
                    </span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card className="flex min-h-[230px] flex-col border-t-4 border-t-[var(--orange)] bg-card text-card-foreground">
            <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
              <div className="min-w-0 space-y-1.5">
                <CardDescription className="text-[11px] font-bold uppercase tracking-[0.09em] text-slate-700">
                  Gastos Administrativos
                </CardDescription>
                <CardTitle className="break-words text-[clamp(30px,3vw,40px)] font-extrabold leading-none tracking-[-0.04em] text-slate-950 tabular-nums">
                  <MetricValue loading={accountingLoading} value={adminExpensesValue} />
                </CardTitle>
              </div>
              <span
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-border bg-slate-100 text-[var(--orange-dark)]"
                aria-hidden="true"
              >
                <ReceiptText size={21} />
              </span>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-4">
              {accountingLoading ? (
                <>
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-6 w-40 rounded-full" />
                </>
              ) : (
                <>
                  <p className="text-xs font-medium leading-relaxed text-slate-700">
                    Retenido de Ahorro Mensual ($1/mes).
                  </p>
                  <div className="mt-auto flex flex-wrap items-center gap-2">
                    <Badge tone="amber">$1/mes retenido</Badge>
                    <span className="text-[11px] font-semibold text-slate-700">{accountingFoot}</span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card className="flex min-h-[230px] flex-col border-t-4 border-t-[var(--gold)] bg-card text-card-foreground">
            <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
              <div className="min-w-0 space-y-1.5">
                <CardDescription className="text-[11px] font-bold uppercase tracking-[0.09em] text-slate-700">
                  Fondo de Aportaciones
                </CardDescription>
                <CardTitle className="break-words text-[clamp(30px,3vw,40px)] font-extrabold leading-none tracking-[-0.04em] text-slate-950 tabular-nums">
                  <MetricValue loading={accountingLoading} value={initialContributionsValue} />
                </CardTitle>
              </div>
              <span
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-border bg-slate-100 text-[var(--gold-dark)]"
                aria-hidden="true"
              >
                <HandCoins size={21} />
              </span>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-4">
              {accountingLoading ? (
                <>
                  <Skeleton className="h-4 w-52" />
                  <Skeleton className="h-6 w-36 rounded-full" />
                </>
              ) : (
                <>
                  <p className="text-xs font-medium leading-relaxed text-slate-700">
                    Total de aportaciones iniciales de los socios.
                  </p>
                  <div className="mt-auto flex flex-wrap items-center gap-2">
                    <Badge tone="gray">Aporte inicial</Badge>
                    <span className="text-[11px] font-semibold text-slate-700">{accountingFoot}</span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </section>
      )}

      <section className="dashboard-charts dashboard-charts-2" aria-label="Gráficos de ahorro">
        <Card className="chart-card chart-evolution bg-card text-card-foreground">
          <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
            <div className="min-w-0 space-y-1">
              <CardDescription className="text-[11px] font-bold uppercase tracking-[0.09em] text-slate-700">
                Flujo de ahorro
              </CardDescription>
              <CardTitle className="text-base font-bold text-slate-950">
                Evolución del saldo ahorrado
              </CardTitle>
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-border bg-slate-100 p-1">
              {(['6M', '12M'] as const).map((option) => (
                <Button
                  key={option}
                  type="button"
                  size="sm"
                  variant={range === option ? 'primary' : 'ghost'}
                  className="h-7 px-2.5 text-[11px]"
                  onClick={() => setRange(option)}
                >
                  {option === '6M' ? '6 meses' : '12 meses'}
                </Button>
              ))}
            </div>
          </CardHeader>
          {contextLoading ? (
            <CardContent className="space-y-3">
              <Skeleton className="h-8 w-40" />
              <Skeleton className="h-[220px] w-full rounded-xl" />
            </CardContent>
          ) : (
            <>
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
                        tick={{ fill: '#334155', fontSize: 11, fontFamily: 'Manrope Variable' }}
                        tickMargin={10}
                        interval="preserveStartEnd"
                        minTickGap={18}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        width={52}
                        tick={{ fill: '#334155', fontSize: 11, fontFamily: 'Manrope Variable' }}
                        tickFormatter={(value: number) => compactMoney(value)}
                        domain={[0, 'auto']}
                      />
                      <Tooltip
                        content={<BalanceTooltip />}
                        cursor={{ stroke: '#4E6E1E', strokeOpacity: 0.25, strokeDasharray: '4 4' }}
                      />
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
                  <EmptyState
                    icon={<TrendingUp size={22} />}
                    title="Aún no hay movimientos en tu historial"
                    description="Cuando se registre tu primer depósito o aportación, aquí verás la evolución de tu saldo."
                  />
                )}
              </div>
            </>
          )}
        </Card>

        <Card className="chart-card chart-accounts bg-card text-card-foreground">
          <CardHeader className="space-y-1">
            <CardDescription className="text-[11px] font-bold uppercase tracking-[0.09em] text-slate-700">
              Distribución
            </CardDescription>
            <CardTitle className="text-base font-bold text-slate-950">Resumen de cuentas</CardTitle>
          </CardHeader>
          {contextLoading ? (
            <CardContent className="space-y-4">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-3 w-full rounded-full" />
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-12 w-full rounded-xl" />
            </CardContent>
          ) : accounts.length === 0 ? (
            <EmptyState
              icon={<Wallet size={22} />}
              title="Sin cuentas de ahorro"
              description="Cuando se aperture una cuenta de ahorro verás aquí su distribución."
            />
          ) : (
            <>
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
            </>
          )}
        </Card>
      </section>

      <section aria-label="Movimientos recientes">
        <Card className="w-full bg-card text-card-foreground">
          <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
            <div className="min-w-0 space-y-1">
              <CardDescription className="text-[11px] font-bold uppercase tracking-[0.09em] text-slate-700">
                Actividad reciente
              </CardDescription>
              <CardTitle className="text-base font-bold text-slate-950">Últimos movimientos</CardTitle>
              <p className="text-xs font-medium leading-relaxed text-slate-700">
                Todo lo que entra y sale de las cuentas de ahorro, en un solo lugar.
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              icon={<ArrowRight size={15} />}
              onClick={() => navigate('/depositos')}
            >
              Ver todos
            </Button>
          </CardHeader>
          <Separator className="mt-4" />
          {contextLoading ? (
            <CardContent className="space-y-3">
              {[0, 1, 2, 3].map((row) => (
                <Skeleton key={row} className="h-12 w-full rounded-lg" />
              ))}
            </CardContent>
          ) : recentMovements.length === 0 ? (
            <EmptyState
              icon={<Wallet size={22} />}
              title="Todavía no hay movimientos"
              description={
                canManageSavings
                  ? 'Cuando se registren depósitos o aportes aparecerán aquí.'
                  : 'Cuando se registren aportes o movimientos en tus cuentas, aparecerán aquí.'
              }
            />
          ) : (
            <>
              <DataTable
                columns={movementColumns}
                rows={recentMovements}
                rowKey={(movement) => movement.id}
              />
              <Separator />
              <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 text-[11.5px] font-semibold text-slate-700">
                <span>
                  Mostrando los {recentMovements.length} movimientos más recientes de {movements.length}
                </span>
                <Link
                  to="/depositos"
                  className="inline-flex items-center gap-1 font-bold text-[var(--green-dark)] hover:underline"
                >
                  Ver historial completo <ChevronRight size={15} />
                </Link>
              </div>
            </>
          )}
        </Card>
      </section>
    </div>
  )
}
