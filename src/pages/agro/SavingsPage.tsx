import { useEffect, useMemo, useState } from 'react'
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ChevronLeft,
  ChevronRight,
  Download,
  ReceiptText,
  Search,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react'
import { Button, Card, EmptyState, PageHeader } from '@/components/agro/Ui'
import { useFinanceUi } from '@/context/FinanceUi'
import { useMember } from '@/context/MemberContext'
import ContributionControlPanel from '@/features/savings/ContributionControlPanel'
import { amountForCsv, downloadCsv } from '@/lib/download'
import { formatDate, formatDateLong, formatDateNumeric, money, monthKey, signedMoney } from '@/lib/agroFormat'
import {
  MOVEMENT_CLASS,
  MOVEMENT_LABEL,
  sumInterest,
  type AccountKind,
  type MovementType,
} from '@/lib/agroMappers'
import { useAuthStore } from '@/stores/useAuthStore'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 8

type TypeFilter = 'all' | MovementType

const TYPE_TABS: Array<{ value: TypeFilter; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'deposito', label: 'Depósitos' },
  { value: 'retiro', label: 'Retiros' },
  { value: 'rendimiento', label: 'Rendimientos' },
]

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

const MONTH_NAMES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

export default function SavingsPage() {
  const { openDeposit, openWithdraw, toast } = useFinanceUi()
  const {
    accounts,
    movements,
    configuration,
    canManageSavings,
    memberName,
    memberCode,
    isStaff,
  } = useMember()

  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [accountFilter, setAccountFilter] = useState<'all' | AccountKind>('all')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const canViewControl = useAuthStore((state) => state.canAny(['members.read', 'members.manage']))
  const [view, setView] = useState<'control' | 'history'>(() =>
    canViewControl ? 'control' : 'history',
  )
  const isControlView = canViewControl && view === 'control'

  useEffect(() => {
    setPage(1)
  }, [typeFilter, accountFilter, query])

  const currentKey = monthKey(new Date())
  const currentMonthMovements = useMemo(
    () => movements.filter((item) => monthKey(item.date) === currentKey),
    [movements, currentKey],
  )

  const depositedThisMonth = currentMonthMovements
    .filter((item) => item.type === 'deposito')
    .reduce((sum, item) => sum + item.amount, 0)
  const depositedCount = currentMonthMovements.filter((item) => item.type === 'deposito').length
  const withdrawnThisMonth = Math.abs(
    currentMonthMovements.filter((item) => item.type === 'retiro').reduce((sum, item) => sum + item.signedAmount, 0),
  )
  const withdrawnCount = currentMonthMovements.filter((item) => item.type === 'retiro').length
  const interestThisMonth = currentMonthMovements
    .filter((item) => item.type === 'rendimiento')
    .reduce((sum, item) => sum + item.amount, 0)
  const netThisMonth = depositedThisMonth + interestThisMonth - withdrawnThisMonth
  const interestTotal = useMemo(() => sumInterest(movements), [movements])

  const filtered = useMemo(() => {
    const search = normalize(query.trim())
    return movements.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false
      if (accountFilter !== 'all' && item.accountId !== accountFilter) return false
      if (!search) return true
      const haystack = normalize(
        `${item.concept} ${MOVEMENT_LABEL[item.type]} ${item.accountName} ${item.reference ?? ''} ${Math.abs(item.signedAmount).toFixed(2)}`,
      )
      return haystack.includes(search)
    })
  }, [movements, typeFilter, accountFilter, query])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
  const from = filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1
  const to = Math.min(filtered.length, safePage * PAGE_SIZE)
  const hasFilters = typeFilter !== 'all' || accountFilter !== 'all' || query.trim().length > 0

  function clearFilters() {
    setTypeFilter('all')
    setAccountFilter('all')
    setQuery('')
  }

  function handleExport() {
    const rows = filtered.map((item) => [
      formatDateNumeric(item.date),
      item.concept,
      item.accountName,
      MOVEMENT_LABEL[item.type],
      item.reference ?? '',
      amountForCsv(item.signedAmount),
    ])
    downloadCsv(
      `movimientos-ahorro-${currentKey}.csv`,
      ['Fecha', 'Concepto', 'Cuenta', 'Tipo', 'Referencia', 'Monto (USD)'],
      rows,
    )
    toast(`Exportamos ${filtered.length} movimientos a un archivo CSV.`, 'success')
  }

  const closingMonth = configuration?.mesCierreAnual ?? 12
  const closingMonthName = MONTH_NAMES[closingMonth - 1] ?? 'diciembre'
  const subtitle = isControlView
    ? 'Control mensual de aportes del Fondo de la Caja por período: socios que ya aportaron, pendientes y confirmación por WhatsApp.'
    : isStaff
      ? `Historial real de ahorro de ${memberName}${memberCode ? ` (${memberCode})` : ''}. Filtra, revisa y descarga sus movimientos.`
      : 'Cada depósito te acerca a tus metas. Revisa, filtra y descarga tu historial completo.'

  return (
    <div className="page-stack savings-page">
      <PageHeader
        eyebrow={isControlView ? 'Fondo de la Caja' : 'Movimientos'}
        title="Depósitos y Ahorros"
        subtitle={subtitle}
        actions={
          isControlView ? undefined : (
            <>
              <Button variant="secondary" icon={<Download size={16} />} onClick={handleExport}>
                Exportar CSV
              </Button>
              {canManageSavings ? (
                <>
                  <Button variant="terracotta" icon={<ArrowUpFromLine size={16} />} onClick={() => openWithdraw()}>
                    Retiro de ahorro
                  </Button>
                  <Button variant="primary" icon={<ArrowDownToLine size={16} />} onClick={() => openDeposit()}>
                    Registrar depósito
                  </Button>
                </>
              ) : null}
            </>
          )
        }
      />

      {canViewControl ? (
        <div
          className="settings-tabs contrib-view-tabs"
          role="tablist"
          aria-label="Vistas de Depósitos y Ahorros"
        >
          <button
            type="button"
            role="tab"
            aria-selected={view === 'control'}
            className={cn('settings-tab', view === 'control' && 'is-active')}
            onClick={() => setView('control')}
          >
            <Wallet size={17} />
            <span>Control de aportaciones</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'history'}
            className={cn('settings-tab', view === 'history' && 'is-active')}
            onClick={() => setView('history')}
          >
            <ReceiptText size={17} />
            <span>Movimientos</span>
          </button>
        </div>
      ) : null}

      {isControlView ? (
        <ContributionControlPanel />
      ) : (
        <>
          <section className="stats-row" aria-label="Resumen de movimientos del mes">
        <article className="stat-card">
          <span className="stat-icon tone-green">
            <ArrowDownToLine size={19} />
          </span>
          <div>
            <span className="stat-label">Depositado este mes</span>
            <strong>{money(depositedThisMonth)}</strong>
            <small>
              {depositedCount} {depositedCount === 1 ? 'depósito registrado' : 'depósitos registrados'}
            </small>
          </div>
        </article>
        <article className="stat-card">
          <span className="stat-icon tone-orange">
            <ArrowUpFromLine size={19} />
          </span>
          <div>
            <span className="stat-label">Retirado este mes</span>
            <strong>{money(withdrawnThisMonth)}</strong>
            <small>
              {withdrawnCount} {withdrawnCount === 1 ? 'retiro realizado' : 'retiros realizados'}
            </small>
          </div>
        </article>
        <article className="stat-card">
          <span className="stat-icon tone-gold">
            <TrendingUp size={19} />
          </span>
          <div>
            <span className="stat-label">Ahorro neto del mes</span>
            <strong className={netThisMonth >= 0 ? 'is-green' : 'is-orange'}>{signedMoney(netThisMonth)}</strong>
            <small>Depósitos + rendimientos − retiros</small>
          </div>
        </article>
        <article className="stat-card">
          <span className="stat-icon tone-brown">
            <Sparkles size={19} />
          </span>
          <div>
            <span className="stat-label">Rendimientos acumulados</span>
            <strong>{money(interestTotal)}</strong>
            <small>{money(interestThisMonth)} acreditados este mes</small>
          </div>
        </article>
      </section>

      <Card className="table-card savings-table-card">
        <div className="savings-toolbar-head">
          <div>
            <span className="card-kicker">Historial</span>
            <h2>Movimientos de ahorro</h2>
            <p>Depósitos, retiros y rendimientos registrados en el sistema de la Caja.</p>
          </div>
          <span className="result-count">
            {filtered.length} {filtered.length === 1 ? 'movimiento' : 'movimientos'}
          </span>
        </div>

        <div className="tab-strip" role="tablist" aria-label="Filtrar por tipo de movimiento">
          {TYPE_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={typeFilter === tab.value}
              className={cn('tab-strip-btn', typeFilter === tab.value && 'is-active')}
              onClick={() => setTypeFilter(tab.value)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="filter-bar">
          <div className="search-box">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              placeholder="Buscar por concepto, cuenta o comprobante…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Buscar movimientos"
            />
            {query ? (
              <button type="button" aria-label="Limpiar búsqueda" onClick={() => setQuery('')}>
                <X size={15} />
              </button>
            ) : null}
          </div>
          <select
            className="filter-select"
            value={accountFilter}
            onChange={(event) => setAccountFilter(event.target.value as 'all' | AccountKind)}
            aria-label="Filtrar por cuenta"
          >
            <option value="all">Todas las cuentas</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </select>
          {hasFilters ? (
            <button type="button" className="clear-filters" onClick={clearFilters}>
              <X size={14} /> Limpiar filtros
            </button>
          ) : null}
        </div>

        {pageItems.length === 0 ? (
          <EmptyState
            icon={<ReceiptText size={24} />}
            title="No encontramos movimientos"
            description={
              movements.length === 0
                ? 'Cuando se registre el primer depósito o aportación, aparecerá aquí con su comprobante.'
                : 'Prueba con otro término de búsqueda o limpia los filtros para ver todo el historial.'
            }
            action={
              hasFilters ? (
                <Button variant="secondary" size="sm" onClick={clearFilters}>
                  Limpiar filtros
                </Button>
              ) : canManageSavings ? (
                <Button variant="primary" size="sm" icon={<ArrowDownToLine size={15} />} onClick={() => openDeposit()}>
                  Registrar depósito
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="table-scroll">
            <table className="data-table savings-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Concepto</th>
                  <th>Cuenta</th>
                  <th>Tipo</th>
                  <th className="align-right">Monto</th>
                  <th>Comprobante</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((item) => (
                  <tr key={item.id}>
                    <td className="cell-date">{formatDate(item.date)}</td>
                    <td>
                      <div className="movement-concept">
                        <span className={cn('movement-dot', MOVEMENT_CLASS[item.type])} aria-hidden="true" />
                        <div className="movement-concept-copy">
                          <b>{item.concept}</b>
                          {item.adminFee && item.adminFee > 0 ? (
                            <small>
                              Pago {money(item.grossAmount ?? item.amount)} · Ahorro {money(item.amount)} ·
                              Gasto adm. {money(item.adminFee)}
                            </small>
                          ) : (
                            <small>{MOVEMENT_LABEL[item.type]} registrado</small>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="cell-muted">{item.accountName}</td>
                    <td>
                      <span className={cn('type-pill', MOVEMENT_CLASS[item.type])}>{MOVEMENT_LABEL[item.type]}</span>
                    </td>
                    <td className={cn('align-right amount-cell', item.signedAmount >= 0 ? 'is-positive' : 'is-negative')}>
                      {signedMoney(item.signedAmount)}
                    </td>
                    <td>
                      {item.reference ? (
                        <span className="reference-pill">{item.reference}</span>
                      ) : (
                        <span className="cell-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pageItems.length > 0 ? (
          <div className="table-pagination">
            <span>
              Mostrando <b>{from}</b>–<b>{to}</b> de <b>{filtered.length}</b> movimientos
            </span>
            <div className="pagination-controls">
              <button
                type="button"
                className="page-btn"
                disabled={safePage <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                aria-label="Página anterior"
              >
                <ChevronLeft size={17} />
              </button>
              {Array.from({ length: totalPages }, (_, index) => index + 1)
                .filter(
                  (number) =>
                    totalPages <= 5 || number === 1 || number === totalPages || Math.abs(number - safePage) <= 1,
                )
                .map((number, index, list) => (
                  <span key={number} className="pagination-slot">
                    {index > 0 && number - list[index - 1] > 1 ? <em>…</em> : null}
                    <button
                      type="button"
                      className={cn('page-btn', safePage === number && 'is-active')}
                      onClick={() => setPage(number)}
                      aria-current={safePage === number ? 'page' : undefined}
                    >
                      {number}
                    </button>
                  </span>
                ))}
              <button
                type="button"
                className="page-btn"
                disabled={safePage >= totalPages}
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                aria-label="Página siguiente"
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        ) : null}
      </Card>

      <div className="savings-tip">
        <span className="savings-tip-icon" aria-hidden="true">
          <TrendingDown size={17} />
        </span>
        <p>
          <b>¿Sabías que?</b> Los retiros del Fondo de la Caja se habilitan durante el mes de cierre anual (
          {closingMonthName}). Cada movimiento queda respaldado con su comprobante y asiento contable en la Caja.
        </p>
        <span className="savings-tip-date">
          <Wallet size={15} /> Hoy, {formatDateLong(new Date())}
        </span>
      </div>
        </>
      )}
    </div>
  )
}
