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
  Calculator,
  CheckCircle2,
  ChevronRight,
  FileText,
  HandCoins,
  Landmark,
  PiggyBank,
  ReceiptText,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { Button, Card, CardHeader, EmptyState, PageHeader } from '@/components/agro/Ui'
import { useFinanceUi } from '@/context/FinanceUi'
import { useMember } from '@/context/MemberContext'
import {
  compactMoney,
  formatDate,
  formatTodayLong,
  money,
  numberFormat,
  percent,
  round2,
  signedMoney,
} from '@/lib/agroFormat'
import { useMemberSavingsHistory } from '@/features/members/hooks'
import type { MemberSavingsHistoryMovement } from '@/features/members/api'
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

const HIDDEN_YIELD_TOKENS = ['profit', 'yield', 'interest', 'rendimiento', 'interes'] as const

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function isHiddenYieldMovement(movement: MemberSavingsHistoryMovement): boolean {
  const type = normalizeSearchText(movement.type)
  const description = normalizeSearchText(movement.description ?? '')
  return HIDDEN_YIELD_TOKENS.some(
    (token) => type.includes(token) || description.includes(token),
  )
}

function isInitialContributionMovement(movement: MemberSavingsHistoryMovement): boolean {
  const type = normalizeSearchText(movement.type)
  return type === 'initial_contribution' || type === 'aporte inicial'
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const { openDeposit, openWithdraw, openSimulator } = useFinanceUi()
  const {
    memberId,
    accounts,
    movements,
    statementItems,
    savings,
    memberName,
    memberCode,
    isStaff,
    canManageSavings,
    canRequestLoan,
  } = useMember()
  const user = useAuthStore((state) => state.user)
  const savingsHistory = useMemberSavingsHistory(memberId)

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

  const savingsBreakdown = useMemo(() => {
    const visibleMovements = (savingsHistory.data?.movements ?? []).filter(
      (movement) => !isHiddenYieldMovement(movement),
    )
    const soloAportaciones = round2(
      visibleMovements
        .filter(isInitialContributionMovement)
        .reduce((sum, movement) => sum + (Number(movement.amount) || 0), 0),
    )
    const soloAhorro = round2(
      visibleMovements
        .filter((movement) => !isInitialContributionMovement(movement))
        .reduce((sum, movement) => sum + (Number(movement.amount) || 0), 0),
    )
    return {
      soloAhorro,
      soloAportaciones,
      ahorroTotal: round2(soloAhorro + soloAportaciones),
    }
  }, [savingsHistory.data])

  const breakdownLoading = Boolean(memberId) && savingsHistory.isPending
  const breakdownUnavailable =
    !savingsHistory.data && (savingsHistory.isError || (!memberId && !savingsHistory.isPending))
  const formatBreakdownValue = (value: number) =>
    breakdownLoading ? '…' : breakdownUnavailable ? '—' : money(value)
  const soloAhorroShare =
    savingsBreakdown.ahorroTotal > 0
      ? (savingsBreakdown.soloAhorro / savingsBreakdown.ahorroTotal) * 100
      : 0
  const soloAportacionesShare =
    savingsBreakdown.ahorroTotal > 0
      ? (savingsBreakdown.soloAportaciones / savingsBreakdown.ahorroTotal) * 100
      : 0
  const formatBreakdownPercent = (value: number) =>
    breakdownLoading ? '…' : breakdownUnavailable ? '—' : percent(value, 0)

  const recentMovements = useMemo(() => movements.slice(0, 6), [movements])
  const hasChartData = statementItems.length > 0 && evolutionData.some((point) => point.balance > 0)
  const adminExpensesCollected = Number(savings?.adminFees?.collected ?? 0)
  const adminExpensesAvailable = Number(savings?.adminFees?.available ?? 0)
  const adminExpensesValue = !savings ? '…' : money(adminExpensesCollected)

  const dues = savings?.dues
  const tipText = !canManageSavings
    ? 'Los depósitos y retiros en ventanilla los registra Tesorería. Desde aquí puedes revisar tus saldos reales, tus movimientos y solicitar un crédito.'
    : dues && dues.pendingCount > 0
      ? `Tienes ${dues.pendingCount} aportación${dues.pendingCount === 1 ? '' : 'es'} pendiente${dues.pendingCount === 1 ? '' : 's'} por ${money(Number(dues.pendingAmount) || 0)}. Registrar tu aporte a tiempo mantiene tu historial al día.`
      : 'Tu plan de aportes está al día. Mantener tus aportes al día fortalece tu historial para futuros créditos.'

  const subtitle = isStaff
    ? `Estás gestionando la cuenta de ${memberName}${memberCode ? ` (${memberCode})` : ''}. Esta es la radiografía real de su ahorro.`
    : 'Esta es la radiografía de tu cosecha financiera. Cada aporte de hoy construye tu mañana.'

  const quickSimulator = () =>
    openSimulator({
      initial: displayTotal,
      monthly: monthlyContribution > 0 ? monthlyContribution : 50,
      annualRate: 5.5,
      years: 5,
    })

  return (
    <div className="page-stack dashboard-page">
      <PageHeader
        eyebrow={greetingLabel}
        title={`Hola, ${firstName}`}
        subtitle={subtitle}
        actions={
          <>
            <Button variant="secondary" icon={<FileText size={16} />} onClick={() => navigate('/reportes')}>
              Ver reportes
            </Button>
            {canManageSavings ? (
              <Button variant="primary" icon={<ArrowDownToLine size={16} />} onClick={() => openDeposit()}>
                Registrar depósito
              </Button>
            ) : null}
          </>
        }
      />

      <section className="kpi-grid" aria-label="Indicadores principales">
        <article className="kpi-card kpi-emerald">
          <div className="kpi-decor" aria-hidden="true" />
          <div className="kpi-top">
            <span className="kpi-label">Ahorro Total</span>
            <span className="kpi-icon">
              <Wallet size={20} />
            </span>
          </div>
          <strong className="kpi-value">{formatBreakdownValue(savingsBreakdown.ahorroTotal)}</strong>
          <span className="kpi-sub">Ahorro + Aportaciones</span>
          <div className="kpi-foot">
            <span className="kpi-foot-note">
              {savingsHistory.data
                ? `${numberFormat(savingsHistory.data.summary.movementsCount)} movimientos registrados`
                : 'Historial de ahorros del socio'}
            </span>
          </div>
        </article>

        <article className="kpi-card kpi-gold">
          <div className="kpi-top">
            <span className="kpi-label">Solo Ahorro</span>
            <span className="kpi-icon kpi-icon-dark">
              <PiggyBank size={20} />
            </span>
          </div>
          <strong className="kpi-value">{formatBreakdownValue(savingsBreakdown.soloAhorro)}</strong>
          <span className="kpi-sub">Ahorro Mensual · Reembolsable</span>
          <div className="kpi-foot">
            <span className="kpi-trend kpi-trend-dark">
              <TrendingUp size={14} /> {formatBreakdownPercent(soloAhorroShare)}
            </span>
            <span className="kpi-foot-note">del ahorro total</span>
          </div>
        </article>

        <article className="kpi-card kpi-orange">
          <div className="kpi-top">
            <span className="kpi-label">Solo Aportaciones</span>
            <span className="kpi-icon kpi-icon-light">
              <HandCoins size={20} />
            </span>
          </div>
          <strong className="kpi-value">{formatBreakdownValue(savingsBreakdown.soloAportaciones)}</strong>
          <span className="kpi-sub">Aporte Inicial · Único · No reembolsable</span>
          <div className="kpi-foot">
            <span className="kpi-trend kpi-trend-light">
              <CheckCircle2 size={14} /> {formatBreakdownPercent(soloAportacionesShare)}
            </span>
            <span className="kpi-foot-note">del ahorro total</span>
          </div>
        </article>

        <article className="kpi-card kpi-meta">
          <div className="kpi-top">
            <span className="kpi-label">Gastos Administrativos</span>
            <span className="kpi-icon kpi-icon-soft">
              <ReceiptText size={20} />
            </span>
          </div>
          <strong className="kpi-value">{adminExpensesValue}</strong>
          <span className="kpi-sub">Total acumulado recaudado</span>
          <div className="kpi-foot">
            <span className="kpi-foot-note">
              Saldo disponible: {money(adminExpensesAvailable)}
            </span>
          </div>
        </article>
      </section>

      <section className="dashboard-charts dashboard-charts-2" aria-label="Gráficos de ahorro">
        <Card className="chart-card chart-evolution">
          <CardHeader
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
        </Card>

        <Card className="chart-card chart-accounts">
          <CardHeader kicker="Distribución" title="Resumen de cuentas" />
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
        </Card>
      </section>

      <section className="dashboard-bottom" aria-label="Movimientos y acciones">
        <Card className="table-card movements-card">
          <CardHeader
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
                  ? 'Registra el primer depósito para empezar a construir el historial de ahorro.'
                  : 'Cuando se registren aportes o movimientos en tus cuentas, aparecerán aquí.'
              }
              action={
                canManageSavings ? (
                  <Button variant="primary" size="sm" icon={<ArrowDownToLine size={15} />} onClick={() => openDeposit()}>
                    Registrar depósito
                  </Button>
                ) : undefined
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
        </Card>

        <div className="quick-column">
          <Card className="quick-card">
            <CardHeader kicker="Atajos" title="Acciones rápidas" subtitle="Lo que necesitas, a un clic." />
            <div className="quick-actions">
              {canManageSavings ? (
                <>
                  <button type="button" className="quick-action quick-action-green" onClick={() => openDeposit()}>
                    <span className="quick-action-icon">
                      <ArrowDownToLine size={20} />
                    </span>
                    <span className="quick-action-copy">
                      <b>Registrar Depósito</b>
                      <small>Suma a tu saldo al instante</small>
                    </span>
                    <ChevronRight size={18} className="quick-action-arrow" />
                  </button>
                  <button type="button" className="quick-action quick-action-orange" onClick={() => openWithdraw()}>
                    <span className="quick-action-icon">
                      <ArrowUpFromLine size={20} />
                    </span>
                    <span className="quick-action-copy">
                      <b>Retiro de Ahorro</b>
                      <small>Usa tu dinero cuando lo necesites</small>
                    </span>
                    <ChevronRight size={18} className="quick-action-arrow" />
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="quick-action quick-action-green" onClick={() => navigate('/reportes')}>
                    <span className="quick-action-icon">
                      <FileText size={20} />
                    </span>
                    <span className="quick-action-copy">
                      <b>Ver mis reportes</b>
                      <small>Descarga tu informe de ahorro</small>
                    </span>
                    <ChevronRight size={18} className="quick-action-arrow" />
                  </button>
                  {canRequestLoan ? (
                    <button
                      type="button"
                      className="quick-action quick-action-orange"
                      onClick={() => navigate('/prestamos')}
                    >
                      <span className="quick-action-icon">
                        <Landmark size={20} />
                      </span>
                      <span className="quick-action-copy">
                        <b>Solicitar crédito</b>
                        <small>Simula tu cuota y guarda tu solicitud</small>
                      </span>
                      <ChevronRight size={18} className="quick-action-arrow" />
                    </button>
                  ) : null}
                </>
              )}
              <button type="button" className="quick-action quick-action-gold" onClick={quickSimulator}>
                <span className="quick-action-icon">
                  <Calculator size={20} />
                </span>
                <span className="quick-action-copy">
                  <b>Simular Rendimiento</b>
                  <small>Descubre cuánto crecería tu ahorro</small>
                </span>
                <ChevronRight size={18} className="quick-action-arrow" />
              </button>
            </div>
          </Card>

          <div className="tip-card">
            <span className="tip-icon" aria-hidden="true">
              <Sparkles size={17} />
            </span>
            <div>
              <b>Consejo de la Caja</b>
              <p>{tipText}</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
