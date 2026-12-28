import { useEffect, useId, useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowDownToLine,
  CalendarDays,
  CheckCircle2,
  Clock3,
  MessageCircle,
  RefreshCw,
  Wallet,
} from 'lucide-react'
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  Modal,
  ProgressBar,
  SelectField,
  TextField,
} from '@/components/agro/Ui'
import { useFinanceUi } from '@/context/FinanceUi'
import { useMember } from '@/context/MemberContext'
import { savingsApi, type AccountMovementInput } from '@/features/savings/api'
import {
  buildContributionWhatsAppMessage,
  currentPeriodValue,
  defaultContributionDate,
  fetchContributionControl,
  periodRange,
  periodTitle,
  type ContributionControlData,
  type ControlRow,
} from '@/features/savings/contributionControlApi'
import {
  MONTHS_LONG,
  formatDate,
  initials,
  money,
  monthLabelLong,
  parseAmount,
  round2,
} from '@/lib/agroFormat'
import { getErrorMessage } from '@/lib/forms'
import { newIdempotencyKey } from '@/lib/idempotency'
import { cn } from '@/lib/utils'
import { formatPhoneForDisplay, sendWhatsAppMessage } from '@/lib/whatsapp'

type ControlFilter = 'all' | 'paid' | 'pending'

type RegisteredContribution = {
  memberId: string
  memberCode: string
  memberName: string
  phone: string | null
  period: string
  amount: number
  grossAmount: number
  netAmount: number
  adminFee: number
  date: string
  receiptId: string
  receiptNumber: string
}

const FILTER_TABS: Array<{ value: ControlFilter; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'paid', label: 'Ya aportaron' },
  { value: 'pending', label: 'Pendientes' },
]

export default function ContributionControlPanel() {
  const { configuration, canManageSavings, invalidateAll } = useMember()
  const { toast } = useFinanceUi()
  const queryClient = useQueryClient()

  const today = new Date()
  const currentPeriod = currentPeriodValue(today)
  const currentYear = today.getFullYear()

  const [period, setPeriod] = useState(currentPeriod)
  const [filter, setFilter] = useState<ControlFilter>('all')
  const [registerTarget, setRegisterTarget] = useState<ControlRow | null>(null)
  const [successRecord, setSuccessRecord] = useState<RegisteredContribution | null>(null)
  const [waNotice, setWaNotice] = useState<string | null>(null)

  const [yearStr, monthStr] = period.split('-')

  const years = useMemo(() => {
    const list: number[] = []
    for (let year = currentYear - 3; year <= currentYear + 1; year += 1) list.push(year)
    return list
  }, [currentYear])

  useEffect(() => {
    setWaNotice(null)
  }, [period])

  function changePeriod(nextYear: string, nextMonth: string) {
    setPeriod(`${nextYear}-${nextMonth.padStart(2, '0')}`)
  }

  const controlQuery = useQuery({
    queryKey: ['agro', 'contribution-control', period],
    queryFn: () => fetchContributionControl(period),
    staleTime: 15_000,
  })

  const rows = controlQuery.data?.rows ?? []
  const paidRows = useMemo(() => rows.filter((row) => row.status === 'paid'), [rows])
  const pendingRows = useMemo(() => rows.filter((row) => row.status === 'pending'), [rows])
  const filteredRows = useMemo(() => {
    if (filter === 'paid') return paidRows
    if (filter === 'pending') return pendingRows
    return rows
  }, [filter, paidRows, pendingRows, rows])

  const totalCollected = useMemo(
    () => round2(paidRows.reduce((sum, row) => sum + row.totalAmount, 0)),
    [paidRows],
  )
  const expectedAmount = Number(configuration?.montoAportacionMensual ?? 0) || 0
  const isLoading = controlQuery.isPending
  const isError = controlQuery.isError
  const paidProgress = rows.length > 0 ? (paidRows.length / rows.length) * 100 : 0

  const tabCounts: Record<ControlFilter, number> = {
    all: rows.length,
    paid: paidRows.length,
    pending: pendingRows.length,
  }

  function handleRegistered(record: RegisteredContribution) {
    // Actualización inmediata en caché; luego se invalida para refrescar con la API.
    queryClient.setQueryData<ContributionControlData>(
      ['agro', 'contribution-control', record.period],
      (current) => {
        if (!current) return current
        return {
          ...current,
          rows: current.rows.map((row) =>
            row.memberId === record.memberId
              ? {
                  ...row,
                  status: 'paid' as const,
                  totalAmount: round2(row.totalAmount + record.amount),
                  lastDate: record.date,
                  receiptId: record.receiptId || row.receiptId,
                  receiptNumber: record.receiptNumber,
                  depositsCount: row.depositsCount + 1,
                }
              : row,
          ),
        }
      },
    )
    setRegisterTarget(null)
    setSuccessRecord(record)
    invalidateAll()
    void queryClient.invalidateQueries({ queryKey: ['savings'] })
    void queryClient.invalidateQueries({ queryKey: ['members'] })
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    void queryClient.invalidateQueries({ queryKey: ['treasury'] })
  }

  function handleRowWhatsApp(row: ControlRow) {
    if (!row.receiptNumber || !row.lastDate) {
      setWaNotice('El socio no tiene un comprobante disponible para este período.')
      return
    }
    setWaNotice(null)
    const result = sendWhatsAppMessage({
      phone: row.phone,
      memberName: row.name,
      message: buildContributionWhatsAppMessage({
        memberName: row.name,
        period,
        amount: row.totalAmount,
        receiptNumber: row.receiptNumber,
        date: row.lastDate,
      }),
      onIssue: (issue) => setWaNotice(issue.message),
    })
    if (result.status === 'opened') {
      toast(`WhatsApp abierto con la confirmación de ${row.name}.`, 'success')
    }
  }

  return (
    <div className="contribution-control">
      <Card className="contrib-toolbar-card">
        <div className="contrib-toolbar-copy">
          <span className="card-kicker">Fondo de la Caja</span>
          <h2>Control de aportaciones mensuales</h2>
          <p>
            Socios activos del padrón: consulta quién ya aportó, registra los pendientes y envía la
            confirmación por WhatsApp.
          </p>
        </div>

        <div className="contrib-period-picker" role="group" aria-label="Período de aportaciones">
          <SelectField
            id="contrib-period-month"
            label="Mes"
            value={monthStr}
            onChange={(event) => changePeriod(yearStr, event.target.value)}
          >
            {MONTHS_LONG.map((name, index) => (
              <option key={name} value={String(index + 1).padStart(2, '0')}>
                {name.charAt(0).toUpperCase() + name.slice(1)}
              </option>
            ))}
          </SelectField>
          <SelectField
            id="contrib-period-year"
            label="Año"
            value={yearStr}
            onChange={(event) => changePeriod(event.target.value, monthStr)}
          >
            {years.map((year) => (
              <option key={year} value={String(year)}>
                {year}
              </option>
            ))}
          </SelectField>
          {controlQuery.isFetching && !controlQuery.isPending ? (
            <span className="contrib-refreshing" role="status">
              <RefreshCw size={13} className="contrib-spin" /> Actualizando…
            </span>
          ) : null}
        </div>
      </Card>

      {isError ? (
        <Card className="contrib-error-card">
          <div className="contrib-state contrib-state-error" role="alert">
            <span className="contrib-state-icon">
              <AlertCircle size={22} />
            </span>
            <strong>No pudimos cargar el control de aportes</strong>
            <p>{getErrorMessage(controlQuery.error)}</p>
            <Button
              variant="secondary"
              size="sm"
              icon={<RefreshCw size={14} />}
              onClick={() => void controlQuery.refetch()}
            >
              Reintentar
            </Button>
          </div>
        </Card>
      ) : (
        <>
          <section className="contrib-kpis" aria-label="Resumen de aportes del período">
            <article className="contrib-kpi contrib-kpi-total">
              <div className="contrib-kpi-head">
                <span className="contrib-kpi-label">Total recaudado</span>
                <span className="contrib-kpi-icon">
                  <Wallet size={19} />
                </span>
              </div>
              <strong className="contrib-kpi-value">{isLoading ? '—' : money(totalCollected)}</strong>
              <span className="contrib-kpi-note">
                <CalendarDays size={14} /> {periodTitle(period)} · Fondo de la Caja
              </span>
            </article>

            <article className="contrib-kpi contrib-kpi-paid">
              <div className="contrib-kpi-head">
                <span className="contrib-kpi-label">Ya aportaron</span>
                <span className="contrib-kpi-icon">
                  <CheckCircle2 size={19} />
                </span>
              </div>
              <strong className="contrib-kpi-value">
                {isLoading ? (
                  '—'
                ) : (
                  <>
                    {paidRows.length} <small>/ {rows.length} socios</small>
                  </>
                )}
              </strong>
              <div className="contrib-kpi-progress">
                <ProgressBar
                  value={isLoading ? 0 : paidProgress}
                  tone="green"
                  height={6}
                  label="Avance de aportes del período"
                />
              </div>
              <span className="contrib-kpi-note">Avance sobre socios activos del padrón</span>
            </article>

            <article className="contrib-kpi contrib-kpi-pending">
              <div className="contrib-kpi-head">
                <span className="contrib-kpi-label">Pendientes de aporte</span>
                <span className="contrib-kpi-icon">
                  <Clock3 size={19} />
                </span>
              </div>
              <strong className="contrib-kpi-value">{isLoading ? '—' : pendingRows.length}</strong>
              <span className="contrib-kpi-note">
                {isLoading
                  ? 'Calculando socios pendientes'
                  : pendingRows.length === 0
                    ? 'Todos los socios activos ya aportaron'
                    : 'Socios activos por registrar en el período'}
              </span>
            </article>
          </section>

          <Card className="table-card contrib-table-card">
            <CardHeader
              kicker="Detalle por socio"
              title="Aportes del período"
              subtitle={`${periodTitle(period)} · Socios activos, teléfono, estado, monto, fecha y comprobante.`}
              action={
                <span className="result-count">
                  {isLoading ? 'Cargando…' : `${filteredRows.length} de ${rows.length} socios`}
                </span>
              }
            />

            <div className="tab-strip" role="tablist" aria-label="Filtrar aportes del período">
              {FILTER_TABS.map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={filter === tab.value}
                  className={cn('tab-strip-btn', filter === tab.value && 'is-active')}
                  onClick={() => setFilter(tab.value)}
                >
                  {tab.label}
                  <span className="contrib-tab-count">{tabCounts[tab.value]}</span>
                </button>
              ))}
            </div>

            {waNotice ? (
              <div className="contrib-notice" role="alert">
                <AlertCircle size={15} />
                <span>{waNotice}</span>
              </div>
            ) : null}

            {isLoading ? (
              <div className="contrib-state" role="status">
                <span className="spinner spinner-dark" />
                <span>Cargando aportes del período…</span>
              </div>
            ) : filteredRows.length === 0 ? (
              <EmptyState
                icon={<Wallet size={24} />}
                title={
                  filter === 'pending'
                    ? 'No hay socios pendientes'
                    : filter === 'paid'
                      ? 'Aún no hay aportes en este período'
                      : 'Sin socios activos para mostrar'
                }
                description={
                  filter === 'pending'
                    ? 'Todos los socios activos del padrón ya tienen su aporte registrado en el período.'
                    : filter === 'paid'
                      ? 'Cuando se registre un aporte del Fondo de la Caja aparecerá aquí con su comprobante.'
                      : 'No se encontraron socios activos en el padrón.'
                }
                action={
                  filter !== 'all' ? (
                    <Button variant="secondary" size="sm" onClick={() => setFilter('all')}>
                      Ver todos
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="table-scroll">
                <table className="data-table contrib-table">
                  <thead>
                    <tr>
                      <th>Socio</th>
                      <th>Teléfono</th>
                      <th>Estado del período</th>
                      <th className="align-right">Monto aportado</th>
                      <th>Fecha</th>
                      <th>Comprobante</th>
                      <th className="align-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRows.map((row) => (
                      <tr key={row.memberId}>
                        <td>
                          <div className="contrib-member">
                            <span className="contrib-member-code">{row.memberCode}</span>
                            <b className="contrib-member-name">{row.name}</b>
                          </div>
                        </td>
                        <td>
                          <span className="contrib-phone">{formatPhoneForDisplay(row.phone)}</span>
                        </td>
                        <td>
                          <span
                            className={cn(
                              'contrib-status',
                              row.status === 'paid' ? 'contrib-status-paid' : 'contrib-status-pending',
                            )}
                          >
                            <i aria-hidden="true" />
                            {row.status === 'paid' ? 'Pagado' : 'Pendiente'}
                          </span>
                        </td>
                        <td className="align-right">
                          <span
                            className={cn(
                              'contrib-amount',
                              row.status !== 'paid' && 'contrib-amount-muted',
                            )}
                          >
                            {money(row.totalAmount)}
                          </span>
                        </td>
                        <td className="cell-date">{row.lastDate ? formatDate(row.lastDate) : '—'}</td>
                        <td>
                          {row.receiptNumber ? (
                            <span className="reference-pill">{row.receiptNumber}</span>
                          ) : (
                            <span className="cell-muted">—</span>
                          )}
                        </td>
                        <td className="align-right contrib-action-cell">
                          {row.status === 'pending' ? (
                            canManageSavings ? (
                              <Button
                                size="sm"
                                variant="primary"
                                className="contrib-register-btn"
                                icon={<ArrowDownToLine size={14} />}
                                onClick={() => setRegisterTarget(row)}
                              >
                                Registrar aporte
                              </Button>
                            ) : (
                              <span className="contrib-readonly">Solo lectura</span>
                            )
                          ) : (
                            <button
                              type="button"
                              className="contrib-wa-btn contrib-wa-btn-sm"
                              onClick={() => handleRowWhatsApp(row)}
                              disabled={!row.receiptNumber || !row.lastDate}
                              title={
                                row.receiptNumber && row.lastDate
                                  ? 'Enviar confirmación por WhatsApp'
                                  : 'Comprobante no disponible'
                              }
                            >
                              <MessageCircle size={14} /> WhatsApp
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}

      {registerTarget ? (
        <ContributionPaymentModal
          key={`${registerTarget.memberId}:${period}`}
          row={registerTarget}
          period={period}
          expectedAmount={expectedAmount}
          onClose={() => setRegisterTarget(null)}
          onRegistered={handleRegistered}
        />
      ) : null}

      {successRecord ? (
        <ContributionSuccessModal record={successRecord} onClose={() => setSuccessRecord(null)} />
      ) : null}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Modal: Registrar aporte al Fondo de la Caja                         */
/* ------------------------------------------------------------------ */

function ContributionPaymentModal({
  row,
  period,
  expectedAmount,
  onClose,
  onRegistered,
}: {
  row: ControlRow
  period: string
  expectedAmount: number
  onClose: () => void
  onRegistered: (record: RegisteredContribution) => void
}) {
  const rawId = useId()
  const formId = `contrib-pay-${rawId.replace(/:/g, '')}`
  const { from, to } = periodRange(period)

  const [amount, setAmount] = useState(() => (expectedAmount > 0 ? expectedAmount.toFixed(2) : ''))
  const [method, setMethod] = useState<'cash' | 'bank_transfer'>('cash')
  const [valueDate, setValueDate] = useState(() => defaultContributionDate(period))
  const [reference, setReference] = useState('')
  const [note, setNote] = useState(() => `Aporte mensual ${monthLabelLong(period)} · Fondo de la Caja`)
  const [amountError, setAmountError] = useState('')
  const [dateError, setDateError] = useState('')
  const [referenceError, setReferenceError] = useState('')
  const [formError, setFormError] = useState('')

  const mutation = useMutation({
    mutationFn: (input: AccountMovementInput) =>
      savingsApi.createAccountMovement(input, newIdempotencyKey('contribution-control')),
  })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (mutation.isPending) return
    setFormError('')

    const numericAmount = round2(parseAmount(amount))
    let nextAmountError = ''
    let nextDateError = ''
    let nextReferenceError = ''

    if (!amount.trim() || numericAmount <= 0) {
      nextAmountError = 'Ingresa un monto mayor a cero.'
    } else if (numericAmount > 99_999_999) {
      nextAmountError = 'El monto excede el límite permitido.'
    }

    if (!valueDate) {
      nextDateError = 'Selecciona la fecha del aporte.'
    } else if (valueDate < from || valueDate > to) {
      nextDateError = `La fecha debe estar dentro del período (${formatDate(from)} – ${formatDate(to)}).`
    }

    if (method === 'bank_transfer' && !reference.trim()) {
      nextReferenceError = 'Ingresa la referencia o comprobante bancario.'
    }

    setAmountError(nextAmountError)
    setDateError(nextDateError)
    setReferenceError(nextReferenceError)
    if (nextAmountError || nextDateError || nextReferenceError) return

    const safeNote =
      note.trim().length >= 3 ? note.trim() : `Aporte mensual ${monthLabelLong(period)} · Fondo de la Caja`

    mutation.mutate(
      {
        memberId: row.memberId,
        accountType: 'ordinary_savings',
        direction: 'deposit',
        amount: numericAmount.toFixed(2),
        method,
        valueDate,
        externalReference: method === 'bank_transfer' ? reference.trim() : undefined,
        note: safeNote,
      },
      {
        onSuccess: (response) => {
          const receipt = response.data
          const grossAmount = Number(receipt.amount ?? numericAmount)
          const adminFee = Number(receipt.adminFee ?? 0)
          const netAmount = Number(receipt.capital ?? grossAmount - adminFee)
          onRegistered({
            memberId: row.memberId,
            memberCode: row.memberCode,
            memberName: row.name,
            phone: row.phone,
            period,
            amount: numericAmount,
            grossAmount,
            netAmount,
            adminFee,
            date: receipt.receivedOn ?? valueDate,
            receiptId: receipt.id,
            receiptNumber: receipt.receiptNumber,
          })
        },
        onError: (error) => setFormError(getErrorMessage(error)),
      },
    )
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Registrar aporte"
      subtitle="El movimiento se acreditará en el Fondo de la Caja y emitirá su comprobante."
      icon={<ArrowDownToLine size={20} />}
      tone="green"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            className="contrib-register-btn"
            icon={<ArrowDownToLine size={16} />}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? 'Registrando…' : 'Confirmar aporte'}
          </Button>
        </>
      }
    >
      <form id={formId} className="form-stack" onSubmit={handleSubmit} noValidate>
        <div className="contrib-member-box">
          <span className="contrib-avatar" aria-hidden="true">
            {initials(row.name)}
          </span>
          <div>
            <b>{row.name}</b>
            <small>
              {row.memberCode} · {formatPhoneForDisplay(row.phone)}
            </small>
          </div>
          <span className="contrib-period-chip">{periodTitle(period)}</span>
        </div>

        <div className="form-grid-2">
          <TextField
            id={`${formId}-amount`}
            label="Monto del aporte"
            prefix="$"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value.replace(/[^0-9.,]/g, ''))
              setAmountError('')
              setFormError('')
            }}
            error={amountError}
            hint={
              expectedAmount > 0
                ? `Cuota mensual configurada: ${money(expectedAmount)}. Puedes ajustar el monto.`
                : undefined
            }
          />
          <TextField
            id={`${formId}-date`}
            label="Fecha del aporte"
            type="date"
            min={from}
            max={to}
            value={valueDate}
            onChange={(event) => {
              setValueDate(event.target.value)
              setDateError('')
              setFormError('')
            }}
            error={dateError}
            hint={`Dentro del período ${monthLabelLong(period)}.`}
          />
        </div>

        <div className="form-grid-2">
          <SelectField
            id={`${formId}-method`}
            label="Medio de pago"
            value={method}
            onChange={(event) => {
              setMethod(event.target.value as 'cash' | 'bank_transfer')
              setReferenceError('')
              setFormError('')
            }}
          >
            <option value="cash">Efectivo</option>
            <option value="bank_transfer">Transferencia bancaria</option>
          </SelectField>

          {method === 'bank_transfer' ? (
            <TextField
              id={`${formId}-reference`}
              label="Referencia bancaria"
              autoComplete="off"
              placeholder="Ej. 0012345678"
              maxLength={120}
              value={reference}
              onChange={(event) => {
                setReference(event.target.value)
                setReferenceError('')
                setFormError('')
              }}
              error={referenceError}
            />
          ) : null}
        </div>

        <TextField
          id={`${formId}-note`}
          label="Concepto / nota"
          optional
          maxLength={120}
          value={note}
          onChange={(event) => {
            setNote(event.target.value)
            setFormError('')
          }}
          hint="Se guarda en el movimiento, el comprobante y la vista de Depósitos / Ahorros."
        />

        {formError ? (
          <div className="form-alert" role="alert">
            <AlertCircle size={16} />
            <span>{formError}</span>
          </div>
        ) : null}

        <p className="contrib-form-note">
          Cuenta destino: <b>Fondo de la Caja</b> · El comprobante se genera automáticamente como
          COM-YYYY-NNNNNN.
        </p>
      </form>
    </Modal>
  )
}

/* ------------------------------------------------------------------ */
/* Modal: Confirmación y envío por WhatsApp                            */
/* ------------------------------------------------------------------ */

function ContributionSuccessModal({
  record,
  onClose,
}: {
  record: RegisteredContribution
  onClose: () => void
}) {
  const [issue, setIssue] = useState<string | null>(null)
  const message = buildContributionWhatsAppMessage({
    memberName: record.memberName,
    period: record.period,
    amount: record.amount,
    receiptNumber: record.receiptNumber,
    date: record.date,
  })

  function handleSend() {
    setIssue(null)
    sendWhatsAppMessage({
      phone: record.phone,
      memberName: record.memberName,
      message,
      onIssue: (problem) => setIssue(problem.message),
    })
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Aporte registrado"
      subtitle="El socio quedó marcado como Pagado en el período."
      icon={<CheckCircle2 size={20} />}
      tone="green"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cerrar
          </Button>
          <button
            type="button"
            className="contrib-wa-btn contrib-wa-btn-lg"
            onClick={handleSend}
            data-autofocus
          >
            <MessageCircle size={16} /> Enviar confirmación por WhatsApp
          </button>
        </>
      }
    >
      <div className="contrib-success">
        <div className="contrib-success-banner">
          <CheckCircle2 size={20} />
          <div>
            <b>Comprobante {record.receiptNumber}</b>
            <span>Aporte acreditado en el Fondo de la Caja</span>
          </div>
        </div>

        <dl className="contrib-success-grid">
          <div>
            <dt>Socio</dt>
            <dd>
              {record.memberName}
              <small>{record.memberCode}</small>
            </dd>
          </div>
          <div>
            <dt>Período</dt>
            <dd>{periodTitle(record.period)}</dd>
          </div>
          <div>
            <dt>Monto pagado</dt>
            <dd>{money(record.grossAmount ?? record.amount)}</dd>
          </div>
          <div>
            <dt>Ahorro neto</dt>
            <dd>{money(record.netAmount ?? record.amount)}</dd>
          </div>
          <div>
            <dt>Gasto administrativo</dt>
            <dd>{money(record.adminFee ?? 0)}</dd>
          </div>
          <div>
            <dt>Fecha</dt>
            <dd>{formatDate(record.date)}</dd>
          </div>
          <div>
            <dt>Teléfono</dt>
            <dd>{formatPhoneForDisplay(record.phone)}</dd>
          </div>
          <div>
            <dt>Comprobante</dt>
            <dd>{record.receiptNumber}</dd>
          </div>
        </dl>

        <div className="contrib-member-box">
          <div>
            <b>
              Pago {money(record.grossAmount ?? record.amount)} · Ahorro{' '}
              {money(record.netAmount ?? record.amount)} · Gasto adm.{' '}
              {money(record.adminFee ?? 0)}
            </b>
            <small>El ahorro neto se acredita al saldo acumulado del socio.</small>
          </div>
        </div>

        <div className="contrib-wa-preview">
          <span>Mensaje de confirmación por WhatsApp</span>
          <p>{message}</p>
        </div>

        {issue ? (
          <div className="contrib-notice" role="alert">
            <AlertCircle size={15} />
            <span>{issue}</span>
          </div>
        ) : null}
      </div>
    </Modal>
  )
}
