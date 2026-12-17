import { useState } from 'react'
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  HeartHandshake,
  ShieldAlert,
  Users,
  Wallet,
} from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/Card'
import { PageHeader, StatCard } from '@/components/ui/PageHeader'
import { Alert, ErrorState, LoadingState } from '@/components/ui/States'
import { Badge } from '@/components/ui/Badge'
import { useDashboardSummary } from '@/features/dashboard/hooks'
import { currentPeriod, dateTime, money, number, percent, statusLabel } from '@/lib/format'
import { getErrorMessage } from '@/lib/forms'

export default function DashboardPage() {
  const [period, setPeriod] = useState(currentPeriod())
  const summary = useDashboardSummary(period)
  const data = summary.data
  const collectionProgress = data
    ? Math.min(
        100,
        (Number(data.savings.collectedInPeriod) / Math.max(Number(data.savings.expectedInPeriod), 1)) * 100,
      )
    : 0

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Panel institucional"
        title="Resumen general"
        description="Indicadores operativos de socios, aportaciones, fondos, cartera y seguro."
        actions={
          <label className="flex h-9 items-center gap-2 rounded-lg border border-[var(--border)] bg-white px-3 text-[11px] text-[var(--muted-foreground)] shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
            <CalendarDays size={15} />
            <span className="hidden font-semibold sm:inline">Período</span>
            <input
              type="month"
              value={period}
              onChange={(event) => setPeriod(event.target.value || currentPeriod())}
              className="h-8 bg-transparent text-xs text-[var(--foreground)] outline-none"
              aria-label="Período del resumen"
            />
          </label>
        }
      />

      {summary.isPending ? <LoadingState label="Calculando indicadores." /> : null}

      {summary.isError ? (
        <ErrorState message={getErrorMessage(summary.error)} onRetry={() => summary.refetch()} />
      ) : null}

      {data ? (
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <StatCard
              label="Socios activos"
              value={number(data.members.active)}
              hint={`${number(data.members.total)} en el padrón · ${number(data.members.newInPeriod)} nuevos`}
              icon={<Users size={15} />}
            />
            <StatCard
              label="Cobrado del período"
              value={money(data.savings.collectedInPeriod)}
              hint={`Pendiente: ${money(data.savings.pendingInPeriod)}`}
              icon={<Wallet size={15} />}
              tone="blue"
            />
            <StatCard
              label="Saldo de fondos"
              value={money(data.funds.totalBalance)}
              hint={`${data.funds.items.length} fondos institucionales`}
              icon={<Banknote size={15} />}
              tone="violet"
            />
            <StatCard
              label="Cartera pendiente"
              value={money(data.credit.outstandingPrincipal)}
              hint={`${number(data.credit.activeLoans)} créditos activos · ${number(data.credit.overdueLoans)} en mora`}
              icon={<CreditCard size={15} />}
              tone={data.credit.overdueLoans > 0 ? 'red' : 'amber'}
            />
          </div>

          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.85fr)]">
            <div className="space-y-4">
              <Card>
                <CardHeader
                  title="Ejecución de aportaciones"
                  description={`Período ${data.period} · esperado ${money(data.savings.expectedInPeriod)}`}
                  icon={<Wallet size={16} />}
                  actions={<Badge tone={collectionProgress >= 100 ? 'green' : 'amber'}>{percent(collectionProgress, 0)} cobrado</Badge>}
                />
                <div className="p-5">
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--muted-foreground)]">Cobrado en el período</p>
                      <p className="mt-1.5 text-[30px] font-semibold leading-none tracking-[-0.03em] tabular-nums">{money(data.savings.collectedInPeriod)}</p>
                    </div>
                    <div className="min-w-36 space-y-1 text-right text-[11.5px] text-[var(--muted-foreground)]">
                      <p>Esperado <strong className="ml-1 font-semibold text-[var(--foreground)]">{money(data.savings.expectedInPeriod)}</strong></p>
                      <p>Pendiente <strong className="ml-1 font-semibold text-[var(--foreground)]">{money(data.savings.pendingInPeriod)}</strong></p>
                    </div>
                  </div>

                  <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[#edf1ee]">
                    <div
                      className="h-full rounded-full bg-[var(--primary-soft)] transition-all"
                      style={{ width: `${collectionProgress}%` }}
                    />
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
                      <p className="text-[10.5px] text-[var(--muted-foreground)]">Esperado</p>
                      <p className="mt-1 text-[13px] font-semibold tabular-nums">{money(data.savings.expectedInPeriod)}</p>
                    </div>
                    <div className="rounded-lg border border-[#cfe6da] bg-[#f2f9f5] p-3">
                      <p className="text-[10.5px] text-[#4f7766]">Cobrado</p>
                      <p className="mt-1 text-[13px] font-semibold text-[#1b6b4a] tabular-nums">{money(data.savings.collectedInPeriod)}</p>
                    </div>
                    <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
                      <p className="text-[10.5px] text-[var(--muted-foreground)]">Pendiente</p>
                      <p className="mt-1 text-[13px] font-semibold tabular-nums">{money(data.savings.pendingInPeriod)}</p>
                    </div>
                    <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
                      <p className="text-[10.5px] text-[var(--muted-foreground)]">Saldo de ahorro</p>
                      <p className="mt-1 text-[13px] font-semibold tabular-nums">{money(data.savings.balance)}</p>
                      <p className="mt-1 text-[10px] leading-relaxed text-[var(--muted-foreground)]">
                        Cert. {money(data.savings.balances.certificates)} · Ord. {money(data.savings.balances.ordinary)} · Vol. {money(data.savings.balances.voluntary)}
                      </p>
                    </div>
                  </div>
                </div>
              </Card>

              <Card>
                <CardHeader
                  title="Saldo por fondo"
                  description="Distribución del saldo institucional al cierre del período."
                  icon={<Banknote size={16} />}
                  actions={<Badge tone="gray">{data.funds.items.length} fondos</Badge>}
                />
                <div className="space-y-4 p-5">
                  {data.funds.items.length === 0 ? (
                    <p className="text-xs text-[var(--muted-foreground)]">Sin fondos registrados.</p>
                  ) : (
                    data.funds.items.map((fund) => {
                      const total = Math.max(Number(data.funds.totalBalance), 1)
                      const share = (Number(fund.balance) / total) * 100
                      return (
                        <div key={fund.id}>
                          <div className="flex items-end justify-between gap-3">
                            <div className="min-w-0">
                              <p className="truncate text-[12.5px] font-medium text-[var(--foreground)]">{fund.name}</p>
                              <p className="mt-0.5 text-[10.5px] text-[var(--muted-foreground)]">{percent(share, 0)} del total</p>
                            </div>
                            <p className="shrink-0 text-[13px] font-semibold tabular-nums">{money(fund.balance)}</p>
                          </div>
                          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#edf1ee]">
                            <div
                              className="h-full rounded-full bg-[var(--primary-soft)]"
                              style={{ width: `${Math.max(share > 0 ? 1 : 0, share)}%` }}
                            />
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </Card>
            </div>

            <div className="space-y-4">
              <Card>
                <CardHeader
                  title="Alertas operativas"
                  description="Puntos que requieren seguimiento."
                  icon={<ShieldAlert size={16} />}
                  actions={<Badge tone={data.alerts.length > 0 ? 'amber' : 'green'}>{data.alerts.length}</Badge>}
                />
                <div className="space-y-2.5 p-4">
                  {data.alerts.length === 0 ? (
                    <div className="flex items-start gap-2.5 rounded-lg border border-[#cfe6da] bg-[#f2f9f5] px-3 py-2.5 text-[11.5px] leading-relaxed text-[#1b6f56]">
                      <CheckCircle2 size={15} className="mt-0.5 shrink-0" />
                      <span>Sin alertas operativas para el período.</span>
                    </div>
                  ) : (
                    data.alerts.map((alert) => (
                      <div
                        key={alert.code}
                        className={`flex items-start justify-between gap-3 rounded-lg border px-3 py-2.5 text-[11.5px] leading-relaxed ${
                          alert.severity === 'critical'
                            ? 'border-[#f0d2d1] bg-[#fbeceb] text-[#a8403c]'
                            : 'border-[#eeddbe] bg-[#fbf3e5] text-[#94651f]'
                        }`}
                      >
                        <span className="flex min-w-0 items-start gap-2">
                          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                          <span>{alert.message}</span>
                        </span>
                        <Badge tone={alert.severity === 'critical' ? 'red' : 'amber'}>{alert.count}</Badge>
                      </div>
                    ))
                  )}
                </div>
              </Card>

              <Card>
                <CardHeader title="Cartera y seguro" description="Estado consolidado." icon={<HeartHandshake size={16} />} />
                <div className="grid grid-cols-2 gap-3 p-4 text-xs">
                  <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
                    <p className="text-[10.5px] text-[var(--muted-foreground)]">Capital pendiente</p>
                    <p className="mt-1 text-[13px] font-semibold tabular-nums">{money(data.credit.outstandingPrincipal)}</p>
                  </div>
                  <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
                    <p className="text-[10.5px] text-[var(--muted-foreground)]">Interés pendiente</p>
                    <p className="mt-1 text-[13px] font-semibold tabular-nums">{money(data.credit.outstandingInterest)}</p>
                  </div>
                  <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
                    <p className="text-[10.5px] text-[var(--muted-foreground)]">Coberturas activas</p>
                    <p className="mt-1 text-[13px] font-semibold">{number(data.insurance.activeCoverages)}</p>
                  </div>
                  <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
                    <p className="text-[10.5px] text-[var(--muted-foreground)]">Reclamos abiertos</p>
                    <p className="mt-1 text-[13px] font-semibold">{number(data.insurance.claims.open)}</p>
                  </div>
                </div>
              </Card>

              <Card>
                <CardHeader title="Padrón de socios" description="Composición actual." icon={<Users size={16} />} />
                <div className="p-4">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <p className="text-[10.5px] text-[var(--muted-foreground)]">Socios activos</p>
                      <p className="mt-1 text-[22px] font-semibold leading-none tabular-nums">{number(data.members.active)}</p>
                    </div>
                    <p className="text-[11.5px] text-[var(--muted-foreground)]">de {number(data.members.total)} registrados</p>
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#edf1ee]">
                    <div
                      className="h-full rounded-full bg-[#4f8a6d]"
                      style={{ width: `${Math.min(100, (data.members.active / Math.max(data.members.total, 1)) * 100)}%` }}
                    />
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[11px] text-[var(--muted-foreground)]">
                    <span>{percent(data.members.total ? (data.members.active / data.members.total) * 100 : 0, 0)} activos</span>
                    <span>{number(data.members.newInPeriod)} nuevos en el período</span>
                  </div>
                </div>
              </Card>
            </div>
          </div>

          <Card>
            <CardHeader
              title="Actividad reciente"
              description={`Última actualización ${dateTime(data.generatedAt)}`}
              icon={<CalendarDays size={16} />}
              actions={<Badge tone="gray">{data.recentActivity.length} eventos</Badge>}
            />
            <div className="divide-y divide-[var(--border)]">
              {data.recentActivity.length === 0 ? (
                <p className="px-5 py-8 text-center text-xs text-[var(--muted-foreground)]">Sin actividad reciente.</p>
              ) : (
                data.recentActivity.map((item) => (
                  <div key={`${item.type}-${item.id}`} className="grid gap-2 px-5 py-3 text-xs sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[var(--accent)] text-[var(--primary-soft)]">
                        <CalendarDays size={13} />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate font-medium text-[var(--foreground)]">{statusLabel(item.title)}</p>
                          <Badge tone={item.type === 'audit' ? 'blue' : 'violet'}>{item.type === 'audit' ? 'Auditoría' : 'Actividad'}</Badge>
                        </div>
                        <p className="mt-0.5 truncate text-[11.5px] text-[var(--muted-foreground)]">{item.detail ?? '—'}</p>
                      </div>
                    </div>
                    <span className="pl-10 text-[11px] text-[var(--muted-foreground)] sm:pl-0 sm:text-right">{dateTime(item.occurredAt)}</span>
                  </div>
                ))
              )}
            </div>
          </Card>

          {Number(data.savings.pendingDues) > 0 ? (
            <Alert tone="warning" title="Aportaciones pendientes">
              <span className="inline-flex flex-wrap items-center gap-1">
                <ArrowUpRight size={13} /> {number(data.savings.pendingDues)} obligaciones pendientes
                <span className="mx-1 text-[#c8b18a]">·</span>
                <ArrowDownRight size={13} /> {number(data.savings.overdueDues)} vencidas
              </span>
            </Alert>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
