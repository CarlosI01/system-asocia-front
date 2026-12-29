import type { ReactElement } from 'react'
import { CheckCircle2, ShieldCheck, TrendingUp, Users, Wallet } from 'lucide-react'
import { Badge, Card } from '@/components/ui'
import type { MemberSolvency } from '@/features/credit/api'
import { money } from '@/lib/format'

type Indicator = {
  key: string
  title: string
  statusLabel: string
  tone: 'green' | 'amber' | 'red'
  detail: string
  icon: ReactElement
}

export function MemberStandingCard({
  solvencia,
}: {
  solvencia?: MemberSolvency | null
}) {
  if (!solvencia) {
    return (
      <Card>
        <div className="p-4">
          <p className="text-xs font-semibold text-slate-950">Estado del socio y solvencia</p>
          <p className="mt-1 text-[11px] text-slate-700">
            La evaluación automática de solvencia no está disponible para esta solicitud.
          </p>
        </div>
      </Card>
    )
  }

  const aportesTone: Indicator['tone'] = !solvencia.aportesAlDia
    ? 'red'
    : solvencia.ahorroAcumulado > 0
      ? 'green'
      : 'amber'
  const aportesStatus = !solvencia.aportesAlDia
    ? 'Con pendientes'
    : solvencia.ahorroAcumulado > 0
      ? 'Al día'
      : 'Sin ahorro'
  const aportesDetail = !solvencia.aportesAlDia
    ? `${solvencia.aportesPendientesCount} aporte(s) pendiente(s) · Ahorro ${money(solvencia.ahorroAcumulado)}`
    : `Ahorro acumulado: ${money(solvencia.ahorroAcumulado)}`

  const creditosConDeuda =
    solvencia.creditosActivosCount > 0 || solvencia.saldoDeudaTotal > 0
  const creditosTone: Indicator['tone'] = !solvencia.sinMora
    ? 'red'
    : creditosConDeuda
      ? 'amber'
      : 'green'
  const creditosStatus = !solvencia.sinMora
    ? 'En mora'
    : creditosConDeuda
      ? 'Con deuda'
      : 'Sin deudas ni mora'
  const creditosDetail = !solvencia.sinMora
    ? `${solvencia.cuotasVencidasCount} cuota(s) vencida(s) · ${solvencia.creditosActivosCount} crédito(s) activo(s) · Saldo ${money(solvencia.saldoDeudaTotal)}`
    : creditosConDeuda
      ? `${solvencia.creditosActivosCount} crédito(s) activo(s) · Saldo ${money(solvencia.saldoDeudaTotal)}`
      : `0 créditos activos · Saldo ${money(0)}`

  const indicators: Indicator[] = [
    {
      key: 'antiguedad',
      title: 'Antigüedad',
      statusLabel: solvencia.cumpleAntiguedad ? 'Cumple' : 'No cumple',
      tone: solvencia.cumpleAntiguedad ? 'green' : 'red',
      detail: `${solvencia.antiguedadMeses} mes(es) como socio · mínimo 3 meses`,
      icon: <Users size={14} />,
    },
    {
      key: 'aportes',
      title: 'Aportes / Ahorros',
      statusLabel: aportesStatus,
      tone: aportesTone,
      detail: aportesDetail,
      icon: <Wallet size={14} />,
    },
    {
      key: 'multas',
      title: 'Multas',
      statusLabel: solvencia.sinMultas ? 'Sin multas' : 'Pendientes',
      tone: solvencia.sinMultas ? 'green' : 'red',
      detail: solvencia.sinMultas
        ? 'No registra multas pendientes.'
        : `${solvencia.multasPendientesCount} multa(s) pendiente(s) por ${money(solvencia.multasPendientesTotal)}`,
      icon: <TrendingUp size={14} />,
    },
    {
      key: 'creditos',
      title: 'Créditos / Mora',
      statusLabel: creditosStatus,
      tone: creditosTone,
      detail: creditosDetail,
      icon: <ShieldCheck size={14} />,
    },
  ]

  const apto = solvencia.dictamenAutomatico === 'APTO'

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border)] px-4 py-3">
        <div className="flex min-w-0 items-start gap-2">
          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--accent)] text-[var(--primary)]">
            <CheckCircle2 size={15} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-950">Estado del socio y solvencia</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-700">
              Diagnóstico automático con aportes, ahorros, multas, créditos y antigüedad mínima.
            </p>
          </div>
        </div>
        <Badge tone={apto ? 'green' : 'amber'}>
          {apto ? 'APTO' : 'CON OBSERVACIONES'}
        </Badge>
      </div>
      <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
        {indicators.map((indicator) => (
          <div
            key={indicator.key}
            className="min-w-0 rounded-xl border border-[var(--border)] bg-[#fafbfa] p-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-800">
                <span className="text-[var(--primary)]">{indicator.icon}</span>
                {indicator.title}
              </p>
              <Badge tone={indicator.tone}>{indicator.statusLabel}</Badge>
            </div>
            <p className="mt-2 break-words text-[11px] leading-relaxed text-slate-700">
              {indicator.detail}
            </p>
          </div>
        ))}
      </div>
    </Card>
  )
}
