import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  Calculator,
  PiggyBank,
  ShieldCheck,
  Wallet,
} from 'lucide-react'
import { Button, Card, CardHeader, EmptyState, PageHeader, ProgressBar } from '@/components/agro/Ui'
import { useFinanceUi } from '@/context/FinanceUi'
import { useMember } from '@/context/MemberContext'
import { amountForCsv, downloadCsv } from '@/lib/download'
import {
  formatDate,
  formatDateNumeric,
  money,
  monthKey,
  signedMoney,
} from '@/lib/agroFormat'
import {
  MOVEMENT_CLASS,
  MOVEMENT_LABEL,
  type AccountKind,
  type AccountView,
} from '@/lib/agroMappers'
import { cn } from '@/lib/utils'

type Filter = 'all' | AccountKind

function accountIcon(account: AccountView) {
  if (account.id === 'ordinario') return <Wallet size={21} />
  if (account.id === 'voluntario') return <PiggyBank size={21} />
  return <ShieldCheck size={21} />
}

function withdrawDisabledReason(account: AccountView, canManageSavings: boolean): string {
  if (!canManageSavings) return 'Solo Tesorería o Administración pueden registrar retiros.'
  if (!account.canWithdraw) return account.withdrawNote ?? 'Esta cuenta no admite retiros.'
  if (account.withdrawNote) return account.withdrawNote
  if (account.available <= 0) return 'No hay saldo disponible para retiro en esta cuenta.'
  return ''
}

export default function AccountsPage() {
  const { openDeposit, openWithdraw, openSimulator, toast } = useFinanceUi()
  const {
    accounts,
    movements,
    savings,
    memberName,
    memberCode,
    isStaff,
    canManageSavings,
    configuration,
    statementTotals,
  } = useMember()

  const [filter, setFilter] = useState<Filter>('all')

  const total = Number(savings?.balance ?? 0)
  const totalAvailable = Number(savings?.balances.available.total ?? 0)
  const blocked = Number(savings?.balances.blocked ?? 0)
  const plan = savings?.plan
  const dues = savings?.dues
  const duesProgress =
    dues && Number(dues.expected) > 0 ? Math.min(100, (Number(dues.paidAmount) / Number(dues.expected)) * 100) : 0

  const filteredMovements = useMemo(() => {
    const list = filter === 'all' ? movements : movements.filter((item) => item.accountId === filter)
    return list.slice(0, 7)
  }, [filter, movements])

  const activeFilterLabel =
    filter === 'all' ? 'todas las cuentas' : accounts.find((item) => item.id === filter)?.name ?? 'la cuenta'

  function handleDownloadStatement() {
    const list = filter === 'all' ? movements : movements.filter((item) => item.accountId === filter)
    const rows = list.map((item) => [
      formatDateNumeric(item.date),
      item.concept,
      item.accountName,
      MOVEMENT_LABEL[item.type],
      item.reference ?? '',
      amountForCsv(item.signedAmount),
    ])
    downloadCsv(
      `extracto-${filter === 'all' ? 'todas-las-cuentas' : filter}-${monthKey(new Date())}.csv`,
      ['Fecha', 'Concepto', 'Cuenta', 'Tipo', 'Referencia', 'Monto (USD)'],
      rows,
    )
    toast(`Descargamos el extracto de ${activeFilterLabel} en formato CSV.`, 'success')
  }

  const monthlyPlanAmount = Number(plan?.amount ?? 0)
  const subtitle = isStaff
    ? `Cuentas de ahorro de ${memberName}${memberCode ? ` (${memberCode})` : ''}, con saldos y movimientos reales.`
    : 'Consulta el saldo de cada cuenta, su disponibilidad y los movimientos que las hacen crecer.'

  return (
    <div className="page-stack accounts-page">
      <PageHeader
        eyebrow="Mi patrimonio"
        title="Mis Cuentas"
        subtitle={subtitle}
        actions={
          <Button variant="secondary" icon={<ArrowDownToLine size={16} />} onClick={handleDownloadStatement}>
            Descargar extracto
          </Button>
        }
      />

      <section className="accounts-summary" aria-label="Resumen de cuentas">
        <div className="accounts-summary-main">
          <span className="accounts-summary-icon">
            <Wallet size={22} />
          </span>
          <div>
            <span className="accounts-summary-label">Saldo total ahorrado</span>
            <strong>{money(total)}</strong>
            <small>
              {accounts.length} {accounts.length === 1 ? 'cuenta' : 'cuentas'} · {savings?.member.memberCode ?? memberCode} · Actualizado con la API
            </small>
          </div>
        </div>
        <div className="accounts-summary-stat">
          <span>Disponible para retiro</span>
          <b className={totalAvailable > 0 ? 'is-green' : ''}>{money(totalAvailable)}</b>
          <small>Según reglas y bloqueos de cada cuenta</small>
        </div>
        <div className="accounts-summary-stat">
          <span>Bloqueado por garantías</span>
          <b>{money(blocked)}</b>
          <small>Respaldo de créditos vigentes o garantizados</small>
        </div>
      </section>

      <section className="accounts-cards" aria-label="Cuentas de ahorro">
        {accounts.map((account) => {
          const isGreen = account.accent === 'gold'
          const cannotWithdraw = withdrawDisabledReason(account, canManageSavings)
          const canDeposit = canManageSavings && account.canDeposit
          return (
            <article key={account.id} className={cn('account-card', `account-card-${account.accent}`)}>
              {isGreen ? <div className="account-card-pattern" aria-hidden="true" /> : null}
              <div className="account-card-top">
                <span className="account-card-icon">{accountIcon(account)}</span>
                <div className="account-card-title">
                  <h3>{account.name}</h3>
                  <p>{account.description}</p>
                </div>
                <span className="account-status">
                  <i aria-hidden="true" /> Activa
                </span>
              </div>

              <div className="account-card-balance">
                <span>Saldo total</span>
                <strong>{money(account.balance)}</strong>
              </div>

              <div className="account-card-meta">
                <div>
                  <small>Número de cuenta</small>
                  <b>•••• {account.number}</b>
                </div>
                <div>
                  <small>Disponible retiro</small>
                  <b>{money(account.available)}</b>
                </div>
                <div>
                  <small>Abierta el</small>
                  <b>{formatDate(account.openedOn)}</b>
                </div>
              </div>

              <div className="account-card-actions">
                <button
                  type="button"
                  className="acct-btn acct-btn-main"
                  onClick={() => openDeposit(account.id)}
                  disabled={!canDeposit}
                  title={!canManageSavings ? 'Solo Tesorería o Administración pueden registrar depósitos.' : undefined}
                >
                  <ArrowDownToLine size={16} /> Depositar
                </button>
                <button
                  type="button"
                  className="acct-btn acct-btn-ghost"
                  onClick={() => openWithdraw(account.id)}
                  disabled={Boolean(cannotWithdraw)}
                  title={cannotWithdraw || undefined}
                >
                  <ArrowUpFromLine size={16} /> Retirar
                </button>
              </div>
              {!canManageSavings ? (
                <p className="account-card-note">
                  Solo lectura · Los depósitos y retiros los registra Tesorería.
                </p>
              ) : cannotWithdraw && account.canWithdraw ? (
                <p className="account-card-note">{cannotWithdraw}</p>
              ) : null}
            </article>
          )
        })}
      </section>

      <section className="accounts-bottom">
        <Card className="table-card account-movements-card">
          <CardHeader
            kicker="Movimientos"
            title="Historial de la cuenta"
            subtitle="Elige una cuenta para filtrar sus movimientos."
            action={
              <Link to="/depositos" className="text-link">
                Ver todos <ArrowRight size={15} />
              </Link>
            }
          />

          <div className="tab-strip" role="tablist" aria-label="Filtrar movimientos por cuenta">
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'all'}
              className={cn('tab-strip-btn', filter === 'all' && 'is-active')}
              onClick={() => setFilter('all')}
            >
              Todas
            </button>
            {accounts.map((account) => (
              <button
                key={account.id}
                type="button"
                role="tab"
                aria-selected={filter === account.id}
                className={cn('tab-strip-btn', filter === account.id && 'is-active')}
                onClick={() => setFilter(account.id)}
              >
                {account.name}
              </button>
            ))}
          </div>

          {filteredMovements.length === 0 ? (
            <EmptyState
              icon={<Wallet size={22} />}
              title="Aún no hay movimientos"
              description={
                canManageSavings
                  ? 'Cuando registres un depósito o retiro en esta cuenta, aparecerá aquí.'
                  : 'Cuando se registren movimientos en esta cuenta, aparecerán aquí.'
              }
              action={
                canManageSavings ? (
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<ArrowDownToLine size={15} />}
                    onClick={() => openDeposit(filter === 'all' ? undefined : filter)}
                  >
                    Registrar depósito
                  </Button>
                ) : undefined
              }
            />
          ) : (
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
                  {filteredMovements.map((movement) => (
                    <tr key={movement.id}>
                      <td className="cell-date">{formatDate(movement.date)}</td>
                      <td>
                        <div className="movement-concept">
                          <span className={cn('movement-dot', MOVEMENT_CLASS[movement.type])} aria-hidden="true" />
                          <div className="movement-concept-copy">
                            <b>{movement.concept}</b>
                            {movement.adminFee && movement.adminFee > 0 ? (
                              <small>
                                Pago {money(movement.grossAmount ?? Math.abs(movement.signedAmount))} ·
                                Ahorro {money(movement.amount)} · Gasto adm. {money(movement.adminFee)}
                              </small>
                            ) : (
                              <small>{movement.accountName}</small>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={cn('type-pill', MOVEMENT_CLASS[movement.type])}>
                          {MOVEMENT_LABEL[movement.type]}
                        </span>
                      </td>
                      <td className="align-right amount-cell">{signedMoney(movement.signedAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="accounts-side">
          <Card className="yield-card">
            <CardHeader
              kicker="Tu plan de ahorro"
              title="Así se mueve tu dinero"
              action={
                <span className="round-icon round-icon-gold" aria-hidden="true">
                  <PiggyBank size={17} />
                </span>
              }
            />
            <div className="yield-total">
              <span>Aportes acumulados</span>
              <strong>{money(statementTotals.contributions)}</strong>
              <small>
                {statementTotals.movements} movimientos registrados · Retiros y débitos: {money(statementTotals.withdrawals)}
              </small>
            </div>
            {dues ? (
              <div className="plan-dues">
                <div className="plan-dues-head">
                  <span>Obligaciones del plan</span>
                  <b>
                    {dues.paidCount} de {dues.total} pagadas
                  </b>
                </div>
                <ProgressBar value={duesProgress} tone="green" height={7} label="Cumplimiento de aportes del plan" />
                <div className="plan-dues-values">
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
              </div>
            ) : (
              <div className="yield-rows">
                {accounts.map((account) => (
                  <div key={account.id} className="yield-row">
                    <span className={cn('account-dot', `dot-${account.accent}`)} aria-hidden="true" />
                    <div>
                      <b>{account.name}</b>
                      <small>Disponible para retiro</small>
                    </div>
                    <strong>{money(account.available)}</strong>
                  </div>
                ))}
              </div>
            )}
            <Button
              variant="terracotta"
              icon={<Calculator size={16} />}
              fullWidth
              onClick={() =>
                openSimulator({
                  initial: total,
                  monthly: monthlyPlanAmount > 0 ? monthlyPlanAmount : 50,
                  annualRate: 5.5,
                  years: 5,
                })
              }
            >
              Simular rendimiento
            </Button>
          </Card>

          <div className="protect-card">
            <span className="protect-icon" aria-hidden="true">
              <ShieldCheck size={19} />
            </span>
            <div>
              <b>Tu ahorro, respaldado</b>
              <p>
                {plan
                  ? `Plan ${plan.code} · Aporte de ${money(monthlyPlanAmount)} con vencimiento el día ${plan.dueDay}.${
                      configuration ? ` Cierre anual en el mes ${configuration.mesCierreAnual}.` : ''
                    }`
                  : 'Tus cuentas se administran con reglas de ahorro, bloqueos por garantía y trazabilidad contable.'}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
