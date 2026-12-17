import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  Download,
  FileText,
  PiggyBank,
  Printer,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import { Button, Card, CardHeader, EmptyState, PageHeader, ProgressBar } from '@/components/agro/Ui'
import { useFinanceUi } from '@/context/FinanceUi'
import { useMember } from '@/context/MemberContext'
import { amountForCsv, downloadCsv } from '@/lib/download'
import {
  compactMoney,
  formatDateLong,
  formatDateNumeric,
  money,
  monthLabelLong,
  percent,
  signedMoney,
} from '@/lib/agroFormat'
import { buildMonthlyFlows, type MonthlyFlow } from '@/lib/agroMappers'
import { cn } from '@/lib/utils'

type RangeMonths = 3 | 6 | 12

function FlowTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: Array<{ dataKey?: string | number; value?: number; payload?: MonthlyFlow }>
}) {
  if (!active || !payload || payload.length === 0) return null
  const row = payload[0]?.payload
  if (!row) return null
  return (
    <div className="chart-tooltip chart-tooltip-wide">
      <span>{monthLabelLong(row.key)}</span>
      <div className="tooltip-row">
        <i className="legend-dot legend-dot-green" /> Depósitos <b>{money(row.deposits)}</b>
      </div>
      <div className="tooltip-row">
        <i className="legend-dot legend-dot-brown" /> Rendimientos <b>{money(row.interest)}</b>
      </div>
      <div className="tooltip-row">
        <i className="legend-dot legend-dot-orange" /> Retiros <b>{money(row.withdrawals)}</b>
      </div>
      <div className="tooltip-row tooltip-row-total">
        Ahorro neto <b>{signedMoney(row.net)}</b>
      </div>
    </div>
  )
}

export default function ReportsPage() {
  const { toast } = useFinanceUi()
  const {
    accounts,
    statementItems,
    savings,
    mainLoan,
    memberName,
    memberCode,
    isStaff,
  } = useMember()

  const [range, setRange] = useState<RangeMonths>(6)

  const now = new Date()
  const total = Number(savings?.balance ?? 0)
  const dues = savings?.dues

  const monthlyRows = useMemo<MonthlyFlow[]>(() => buildMonthlyFlows(statementItems, range), [statementItems, range])

  const totals = useMemo(
    () =>
      monthlyRows.reduce(
        (acc, row) => ({
          deposits: acc.deposits + row.deposits,
          interest: acc.interest + row.interest,
          withdrawals: acc.withdrawals + row.withdrawals,
          income: acc.income + row.income,
          net: acc.net + row.net,
        }),
        { deposits: 0, interest: 0, withdrawals: 0, income: 0, net: 0 },
      ),
    [monthlyRows],
  )

  const hasFlowData = totals.deposits > 0 || totals.interest > 0 || totals.withdrawals > 0

  const donutStyle = useMemo(() => {
    if (total <= 0) return { background: 'var(--line)' }
    let cursor = 0
    const stops = accounts.map((account) => {
      const start = cursor
      cursor += (account.balance / total) * 100
      const color = account.accent === 'green' ? '#4E6E1E' : account.accent === 'orange' ? '#DC651A' : '#F4C414'
      return `${color} ${start}% ${cursor}%`
    })
    return { background: `conic-gradient(${stops.join(', ')})` }
  }, [accounts, total])

  const paidInstallments = (mainLoan?.installments ?? []).filter((row) => row.status === 'paid')
  const paidLoanAmount = paidInstallments.reduce((sum, row) => sum + Number(row.plannedPayment), 0)
  const loanOutstanding = Number(mainLoan?.totalOutstanding ?? 0)

  const duesProgress =
    dues && Number(dues.expected) > 0
      ? Math.min(100, Math.round((Number(dues.paidAmount) / Number(dues.expected)) * 100))
      : 0

  function handleExport() {
    const rows = [...monthlyRows]
      .reverse()
      .map((row) => [
        monthLabelLong(row.key),
        amountForCsv(row.deposits),
        amountForCsv(row.interest),
        amountForCsv(row.withdrawals),
        amountForCsv(row.net),
      ])
    downloadCsv(
      `reporte-financiero-${formatDateNumeric(new Date()).replace(/\//g, '-')}.csv`,
      ['Mes', 'Depósitos (USD)', 'Rendimientos (USD)', 'Retiros (USD)', 'Ahorro neto (USD)'],
      rows,
    )
    toast('Reporte exportado con datos reales. Revisa tu carpeta de descargas.', 'success')
  }

  function handlePrint() {
    toast('Preparando la vista de impresión…', 'info')
    window.setTimeout(() => window.print(), 250)
  }

  const periodLabel = range === 3 ? 'Últimos 3 meses' : range === 6 ? 'Últimos 6 meses' : 'Últimos 12 meses'
  const subtitle = isStaff
    ? `Informe financiero real de ${memberName}${memberCode ? ` (${memberCode})` : ''}. Cambia el período, exporta o imprime.`
    : 'Entiende cómo se mueve tu dinero y comparte tu informe financiero cuando lo necesites.'

  return (
    <div className="page-stack reports-page">
      <PageHeader
        eyebrow="Análisis"
        title="Reportes"
        subtitle={subtitle}
        actions={
          <>
            <select
              className="filter-select report-range"
              value={range}
              onChange={(event) => setRange(Number(event.target.value) as RangeMonths)}
              aria-label="Período del reporte"
            >
              <option value={3}>Últimos 3 meses</option>
              <option value={6}>Últimos 6 meses</option>
              <option value={12}>Últimos 12 meses</option>
            </select>
            <Button variant="secondary" icon={<Printer size={16} />} onClick={handlePrint}>
              Imprimir / PDF
            </Button>
            <Button variant="primary" icon={<Download size={16} />} onClick={handleExport}>
              Exportar CSV
            </Button>
          </>
        }
      />

      <section className="stats-row" aria-label="Resumen del período">
        <article className="stat-card">
          <span className="stat-icon tone-green">
            <ArrowDownToLine size={19} />
          </span>
          <div>
            <span className="stat-label">Depósitos del período</span>
            <strong>{money(totals.deposits)}</strong>
            <small>{periodLabel} · sin incluir rendimientos</small>
          </div>
        </article>
        <article className="stat-card">
          <span className="stat-icon tone-orange">
            <ArrowUpFromLine size={19} />
          </span>
          <div>
            <span className="stat-label">Retiros del período</span>
            <strong>{money(totals.withdrawals)}</strong>
            <small>{periodLabel}</small>
          </div>
        </article>
        <article className="stat-card">
          <span className="stat-icon tone-gold">
            <Sparkles size={19} />
          </span>
          <div>
            <span className="stat-label">Rendimientos ganados</span>
            <strong>{money(totals.interest)}</strong>
            <small>Acreditados en tus cuentas</small>
          </div>
        </article>
        <article className="stat-card">
          <span className="stat-icon tone-brown">
            <TrendingUp size={19} />
          </span>
          <div>
            <span className="stat-label">Ahorro neto del período</span>
            <strong className={totals.net >= 0 ? 'is-green' : 'is-orange'}>{signedMoney(totals.net)}</strong>
            <small>Depósitos + rendimientos − retiros</small>
          </div>
        </article>
      </section>

      <section className="reports-row reports-row-top">
        <Card className="chart-card report-flow-card">
          <CardHeader
            kicker="Flujo de ahorro"
            title="Ingresos y retiros por mes"
            subtitle="Compara cuánto entra y cuánto sale de las cuentas de ahorro."
            action={
              <div className="chart-legend">
                <span>
                  <i className="legend-dot legend-dot-green" /> Ingresos
                </span>
                <span>
                  <i className="legend-dot legend-dot-orange" /> Retiros
                </span>
              </div>
            }
          />
          {hasFlowData ? (
            <>
              <div className="chart-box chart-box-bars">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyRows} margin={{ top: 12, right: 8, left: 0, bottom: 0 }} barGap={6} barCategoryGap="28%">
                    <CartesianGrid vertical={false} stroke="#ECEFE7" strokeDasharray="4 6" />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#6B7280', fontSize: 11, fontFamily: 'Manrope Variable' }}
                      tickMargin={10}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      width={52}
                      tick={{ fill: '#6B7280', fontSize: 11, fontFamily: 'Manrope Variable' }}
                      tickFormatter={(value: number) => compactMoney(value)}
                    />
                    <Tooltip content={<FlowTooltip />} cursor={{ fill: 'rgba(78, 110, 30, 0.05)' }} />
                    <Bar dataKey="income" name="Ingresos" fill="#4E6E1E" radius={[6, 6, 2, 2]} maxBarSize={26} />
                    <Bar dataKey="withdrawals" name="Retiros" fill="#DC651A" radius={[6, 6, 2, 2]} maxBarSize={26} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="report-flow-foot">
                <div>
                  <span>Ingresos totales</span>
                  <b>{money(totals.income)}</b>
                </div>
                <div>
                  <span>Retiros totales</span>
                  <b>{money(totals.withdrawals)}</b>
                </div>
                <div className="is-highlight">
                  <span>Ahorro neto</span>
                  <b>{signedMoney(totals.net)}</b>
                </div>
              </div>
            </>
          ) : (
            <EmptyState
              icon={<TrendingUp size={24} />}
              title="Sin movimientos en este período"
              description="Cuando se registren depósitos, rendimientos o retiros en tus cuentas, aquí verás el flujo mes a mes."
            />
          )}
        </Card>

        <Card className="report-donut-card">
          <CardHeader kicker="Distribución" title="¿Dónde está tu dinero?" subtitle={`Saldo total: ${money(total)}`} />
          <div className="donut-wrap">
            <div className="donut" style={donutStyle} role="img" aria-label="Distribución del saldo por cuenta">
              <div className="donut-hole">
                <span>Total</span>
                <strong>{money(total)}</strong>
              </div>
            </div>
          </div>
          <div className="donut-legend">
            {accounts.map((account) => {
              const share = total > 0 ? (account.balance / total) * 100 : 0
              return (
                <div key={account.id} className="donut-legend-row">
                  <span className={cn('account-dot', `dot-${account.accent}`)} aria-hidden="true" />
                  <div>
                    <b>{account.name}</b>
                    <small>{percent(share, 1)} del total</small>
                  </div>
                  <strong>{money(account.balance)}</strong>
                </div>
              )
            })}
          </div>
        </Card>
      </section>

      <section className="reports-row reports-row-bottom">
        <Card className="table-card report-table-card">
          <CardHeader
            kicker="Detalle mensual"
            title="Resumen mes a mes"
            subtitle={`Informe de ${memberName}${memberCode ? ` (${memberCode})` : ''} · Generado el ${formatDateLong(now)}`}
          />
          <div className="table-scroll">
            <table className="data-table report-table">
              <thead>
                <tr>
                  <th>Mes</th>
                  <th className="align-right">Depósitos</th>
                  <th className="align-right">Rendimientos</th>
                  <th className="align-right">Retiros</th>
                  <th className="align-right">Ahorro neto</th>
                </tr>
              </thead>
              <tbody>
                {[...monthlyRows].reverse().map((row) => (
                  <tr key={row.key}>
                    <td>
                      <span className="report-month">{monthLabelLong(row.key)}</span>
                    </td>
                    <td className="align-right cell-num">{money(row.deposits)}</td>
                    <td className="align-right cell-num is-positive">{money(row.interest)}</td>
                    <td className="align-right cell-num">{money(row.withdrawals)}</td>
                    <td className={cn('align-right cell-num cell-strong', row.net >= 0 ? 'is-positive' : 'is-negative')}>
                      {signedMoney(row.net)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total del período</td>
                  <td className="align-right">{money(totals.deposits)}</td>
                  <td className="align-right is-positive">{money(totals.interest)}</td>
                  <td className="align-right">{money(totals.withdrawals)}</td>
                  <td className={cn('align-right', totals.net >= 0 ? 'is-positive' : 'is-negative')}>
                    {signedMoney(totals.net)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <div className="report-extra">
            <div>
              <span>Cuotas de crédito pagadas</span>
              <b>
                {money(paidLoanAmount)} {mainLoan ? `(${paidInstallments.length} cuota${paidInstallments.length === 1 ? '' : 's'})` : ''}
              </b>
            </div>
            <div>
              <span>Saldo pendiente del crédito</span>
              <b>{money(loanOutstanding)}</b>
            </div>
            <span className="report-extra-note">
              <FileText size={14} /> Los movimientos de crédito no afectan el saldo de las cuentas de ahorro.
            </span>
          </div>
        </Card>

        <Card className="report-dues-card">
          <CardHeader
            kicker="Tu plan"
            title="Cumplimiento de aportes"
            action={
              <span className="round-icon round-icon-green" aria-hidden="true">
                <PiggyBank size={17} />
              </span>
            }
          />
          {dues ? (
            <div className="report-dues">
              <div className="report-dues-top">
                <div>
                  <span>Aportes del plan</span>
                  <strong>{percent(duesProgress)}</strong>
                </div>
                <span className="badge badge-green">
                  {dues.paidCount} de {dues.total} pagadas
                </span>
              </div>
              <ProgressBar value={duesProgress} tone="green" height={8} label="Cumplimiento de aportes" />
              <div className="report-dues-grid">
                <div>
                  <span>Esperado</span>
                  <b>{money(Number(dues.expected) || 0)}</b>
                </div>
                <div>
                  <span>Pagado</span>
                  <b className="is-green">{money(Number(dues.paidAmount) || 0)}</b>
                </div>
                <div>
                  <span>Pendiente</span>
                  <b className={Number(dues.pendingAmount) > 0 ? 'is-orange' : ''}>
                    {money(Number(dues.pendingAmount) || 0)}
                  </b>
                </div>
              </div>
              <div className="report-dues-counts">
                <div>
                  <span>Al día</span>
                  <b>{dues.paidCount}</b>
                </div>
                <div>
                  <span>Pendientes</span>
                  <b>{dues.pendingCount}</b>
                </div>
                <div>
                  <span>Vencidas</span>
                  <b className={dues.overdueCount > 0 ? 'is-orange' : ''}>{dues.overdueCount}</b>
                </div>
              </div>
              {dues.overdueCount > 0 ? (
                <div className="report-dues-note is-warning">
                  <FileText size={16} />
                  <span>Tienes {dues.overdueCount} obligación{dues.overdueCount === 1 ? '' : 'es'} vencida{dues.overdueCount === 1 ? '' : 's'}. Regulariza tus aportes para mantener tu elegibilidad a crédito.</span>
                </div>
              ) : Number(dues.pendingAmount) > 0 ? (
                <div className="report-dues-note">
                  <FileText size={16} />
                  <span>Te quedan {money(Number(dues.pendingAmount) || 0)} por aportar en el período vigente.</span>
                </div>
              ) : (
                <div className="report-dues-note is-success">
                  <CheckCircle2 size={16} />
                  <span>¡Tus aportaciones están al día! Sigue así.</span>
                </div>
              )}
            </div>
          ) : (
            <p className="report-dues-empty">No hay un plan de aportes activo para este socio.</p>
          )}
        </Card>
      </section>
    </div>
  )
}
