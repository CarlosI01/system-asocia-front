import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowRight,
  Calculator,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock3,
  CreditCard,
  HandCoins,
  Landmark,
  Percent,
  ReceiptText,
  ShieldCheck,
  Wallet,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Modal,
  PageHeader,
  ProgressBar,
  SelectField,
  TextAreaField,
  TextField,
} from '@/components/agro/Ui'
import { Badge as UiBadge } from '@/components/ui/Badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table'
import { useFinanceUi } from '@/context/FinanceUi'
import { useMember } from '@/context/MemberContext'
import { formatDate, formatDateLong, money, parseAmount, round2, toDateInput } from '@/lib/agroFormat'
import { ratePercent } from '@/lib/format'
import { getErrorMessage } from '@/lib/forms'
import { newIdempotencyKey } from '@/lib/idempotency'
import { creditApi } from '@/features/credit/api'
import { cn } from '@/lib/utils'

const PAYMENT_METHODS = [
  { value: 'cash', label: 'Efectivo' },
  { value: 'bank_transfer', label: 'Transferencia bancaria' },
  { value: 'bank_deposit', label: 'Depósito bancario' },
  { value: 'card', label: 'Tarjeta' },
  { value: 'check', label: 'Cheque' },
  { value: 'other', label: 'Otro' },
]

function modalityLabel(value: string | null | undefined): string {
  return value === 'SOLO_INTERES'
    ? 'Interés mensual (capital al final)'
    : 'Capital + interés sobre saldo'
}

/**
 * Vista previa coherente con el backend:
 * - CAPITAL_MAS_INTERES: sistema alemán (abono fijo a capital + interés sobre saldo).
 * - SOLO_INTERES: interés mensual sobre el capital y capital al vencimiento.
 */
function loanPreview(
  principal: number,
  ratePercent: number,
  ratePeriod: string | null | undefined,
  termMonths: number,
  modality: string | null | undefined,
): { firstPayment: number; totalInterest: number; totalPayable: number; interestOnly: boolean } {
  if (principal <= 0 || termMonths <= 0) {
    return { firstPayment: 0, totalInterest: 0, totalPayable: 0, interestOnly: false }
  }
  const rate = ratePercent / 100 / (ratePeriod === 'monthly' ? 1 : 12)
  const interestOnly = modality === 'SOLO_INTERES'

  if (interestOnly) {
    const monthlyInterest = round2(principal * rate)
    const totalInterest = round2(monthlyInterest * termMonths)
    return {
      firstPayment: monthlyInterest,
      totalInterest,
      totalPayable: round2(principal + totalInterest),
      interestOnly: true,
    }
  }

  const basePrincipal = Math.floor((principal * 100) / termMonths) / 100
  let remaining = principal
  let totalInterest = 0
  for (let index = 1; index <= termMonths; index += 1) {
    const interest = round2(remaining * rate)
    const principalPart = index === termMonths ? remaining : Math.min(basePrincipal, remaining)
    totalInterest = round2(totalInterest + interest)
    remaining = round2(remaining - principalPart)
  }
  const firstInterest = round2(principal * rate)
  return {
    firstPayment: round2(basePrincipal + firstInterest),
    totalInterest,
    totalPayable: round2(principal + totalInterest),
    interestOnly: false,
  }
}

function buildTermOptions(minTerm: number, maxTerm: number): number[] {
  const safeMin = Math.max(1, Math.round(minTerm) || 6)
  const safeMax = Math.max(safeMin, Math.round(maxTerm) || safeMin)
  const presets = [1, 3, 6, 12, 18, 24, 36, 48, 60].filter((term) => term >= safeMin && term <= safeMax)
  const unique = Array.from(new Set<number>([safeMin, ...presets, safeMax])).sort((a, b) => a - b)
  return unique
}

function applicationStatusLabel(status: string): { label: string; tone: 'neutral' | 'gold' | 'green' | 'orange' } {
  switch (status) {
    case 'borrador':
    case 'draft':
      return { label: 'Borrador', tone: 'neutral' }
    case 'pendiente_comite':
    case 'submitted':
      return { label: 'En revisión', tone: 'gold' }
    case 'documentos_requeridos':
    case 'documents_required':
      return { label: 'Documentos requeridos', tone: 'gold' }
    case 'aprobado_comite':
    case 'aprobado_presidencia':
    case 'approved':
      return { label: 'Aprobada', tone: 'green' }
    case 'desembolsado':
    case 'disbursed':
      return { label: 'Desembolsado', tone: 'green' }
    case 'rechazado':
    case 'rejected':
      return { label: 'Rechazada', tone: 'orange' }
    default:
      return {
        label: status.replace(/_/g, ' ').replace(/^\w/, (letter) => letter.toUpperCase()),
        tone: 'neutral',
      }
  }
}

export default function LoansPage() {
  const { toast } = useFinanceUi()
  const {
    memberId,
    memberName,
    memberCode,
    mainLoan,
    applications,
    selectedPolicy,
    eligibility,
    eligibilityLoading,
    eligibilityError,
    canCollectLoans,
    canRequestLoan,
    isStaff,
    configuration,
    invalidateAll,
  } = useMember()

  const [showAllSchedule, setShowAllSchedule] = useState(false)
  const [payOpen, setPayOpen] = useState(false)
  const [requestOpen, setRequestOpen] = useState(false)

  const [simAmount, setSimAmount] = useState('300')
  const [simTerm, setSimTerm] = useState(12)

  const [payAmount, setPayAmount] = useState('')
  const [payMethod, setPayMethod] = useState('cash')
  const [payDate, setPayDate] = useState(toDateInput(new Date()))
  const [payReference, setPayReference] = useState('')
  const [payNote, setPayNote] = useState('')
  const [payErrors, setPayErrors] = useState<{ amount?: string; date?: string }>({})
  const [payError, setPayError] = useState('')

  const [requestAmount, setRequestAmount] = useState('')
  const [requestTerm, setRequestTerm] = useState('12')
  const [requestPurpose, setRequestPurpose] = useState('')
  const [requestErrors, setRequestErrors] = useState<{ amount?: string; purpose?: string }>({})
  const [requestFormError, setRequestFormError] = useState('')

  const scheduleRef = useRef<HTMLDivElement | null>(null)
  const today = toDateInput(new Date())

  /* ---------- Política y simulador ---------- */
  const policy = selectedPolicy
  const policySnapshot = policy?.policy
  const minAmount = Number(policySnapshot?.minAmount ?? 0)
  const maxAmount = Number(policySnapshot?.maxAmount ?? 0)
  const policyRate = Number(policySnapshot?.interestRatePercent ?? 0)
  const configuredCreditRate = Number(configuration?.tasaInteresCreditoMensual ?? NaN)
  const hasConfiguredCreditRate = Number.isFinite(configuredCreditRate) && configuredCreditRate >= 0
  // Los créditos nuevos usan la tasa mensual vigente de Configuraciones; si aún
  // no está disponible, se conserva la tasa de la política como referencia.
  const effectiveRate = hasConfiguredCreditRate ? configuredCreditRate : policyRate
  const effectiveRatePeriod = hasConfiguredCreditRate
    ? 'monthly'
    : policySnapshot?.interestRatePeriod ?? 'annual'
  const effectiveRateLabel = `${ratePercent(effectiveRate)} ${effectiveRatePeriod === 'monthly' ? 'mensual' : 'anual'}`
  const termOptions = useMemo(
    () => buildTermOptions(policySnapshot?.minTermMonths ?? 6, policySnapshot?.maxTermMonths ?? 24),
    [policySnapshot?.minTermMonths, policySnapshot?.maxTermMonths],
  )

  useEffect(() => {
    if (!policySnapshot) return
    setSimAmount(String(Math.max(0, Number(policySnapshot.minAmount) || 300)))
    setSimTerm(termOptions[0] ?? 12)
  }, [policySnapshot?.id, policySnapshot])

  const simNumeric = Math.min(maxAmount > 0 ? maxAmount : Infinity, Math.max(0, parseAmount(simAmount)))
  const simPreview = loanPreview(
    simNumeric,
    effectiveRate,
    effectiveRatePeriod,
    simTerm,
    policySnapshot?.modalidadPago,
  )
  const simPayment = simPreview.firstPayment
  const simTotal = simPreview.totalPayable
  const creditLimit = eligibility?.eligible ? Number(eligibility.limits.finalMaximum) || 0 : 0
  const simExceedsLimit = eligibility?.eligible === true && simNumeric > creditLimit
  const canSimulateRequest =
    canRequestLoan &&
    Boolean(policy) &&
    Boolean(eligibility?.eligible) &&
    simNumeric >= minAmount &&
    simNumeric <= maxAmount &&
    simNumeric <= creditLimit &&
    simNumeric > 0

  /* ---------- Crédito vigente ---------- */
  const schedule = mainLoan?.installments ?? []
  const paidRows = schedule.filter((row) => row.status === 'paid')
  const overdueRows = schedule.filter((row) => row.status === 'overdue')
  const unpaidRows = schedule.filter((row) => row.status !== 'paid')
  const nextRow = unpaidRows[0] ?? null
  const firstUnpaidIndex = schedule.findIndex((row) => row.status !== 'paid')
  const isPaidOff = Boolean(mainLoan) && (unpaidRows.length === 0 || mainLoan?.status === 'settled')
  const term = schedule.length || mainLoan?.termMonths || 0
  const paidCount = paidRows.length
  const progress = term > 0 ? (paidCount / term) * 100 : 0
  const pendingOf = (row: (typeof schedule)[number]) =>
    Number(
      row.pendingPayment ??
        Math.max(
          Number(row.plannedPayment) - Number(row.paidPrincipal) - Number(row.paidInterest),
          0,
        ),
    )
  const overdueTotal = round2(overdueRows.reduce((sum, row) => sum + pendingOf(row), 0))
  const totalPaidPrincipal = round2(paidRows.reduce((sum, row) => sum + Number(row.paidPrincipal), 0))
  const totalPaidInterest = round2(paidRows.reduce((sum, row) => sum + Number(row.paidInterest), 0))
  const interestRemaining = round2(unpaidRows.reduce((sum, row) => sum + Number(row.plannedInterest), 0))
  const totalRemaining = round2(schedule.reduce((sum, row) => sum + pendingOf(row), 0))
  const totalCredit = round2(schedule.reduce((sum, row) => sum + Number(row.plannedPayment), 0))
  const monthlyQuota = Number(nextRow?.pendingPayment ?? nextRow?.plannedPayment ?? schedule[0]?.plannedPayment ?? 0)
  const totalOutstanding = Number(mainLoan?.totalOutstanding ?? totalRemaining) || totalRemaining
  const totalProjectedInterest = round2(
    Number(mainLoan?.summary?.totalInterest ?? interestRemaining + totalPaidInterest),
  )
  const totalPaid = round2(
    Number(mainLoan?.summary?.totalPaid ?? totalPaidPrincipal + totalPaidInterest),
  )
  const remainingPayable = round2(
    Number(mainLoan?.summary?.remainingPayable ?? totalRemaining),
  )
  const currentApplication = mainLoan ? applications.find((app) => app.id === mainLoan.applicationId) : undefined
  const loanTitle = currentApplication?.product.name ?? 'Crédito de la Caja'
  const loanPurpose = currentApplication?.purpose ?? 'Financiamiento de la Caja de Ahorro'
  const hasOverdue = overdueRows.length > 0

  const visibleSchedule = useMemo(() => {
    if (showAllSchedule || schedule.length <= 8 || firstUnpaidIndex < 0) return schedule
    const start = Math.max(0, firstUnpaidIndex - 2)
    return schedule.slice(start, start + 6)
  }, [schedule, showAllSchedule, firstUnpaidIndex])

  /* ---------- Mutaciones ---------- */
  const payMutation = useMutation({
    mutationFn: async () => {
      if (!mainLoan) throw new Error('No hay un crédito seleccionado.')
      const response = await creditApi.payLoan(
        mainLoan.id,
        {
          amount: round2(parseAmount(payAmount)).toFixed(2),
          method: payMethod,
          paidAt: payDate || today,
          externalReference: payReference.trim() || undefined,
          note: payNote.trim() || undefined,
        },
        newIdempotencyKey('loan-payment'),
      )
      return response
    },
    onSuccess: (response) => {
      invalidateAll()
      const payload = response.data as { receiptNumber?: string; receipt?: { receiptNumber?: string } } | null | undefined
      const receipt = payload?.receiptNumber ?? payload?.receipt?.receiptNumber
      toast(`Pago registrado correctamente${receipt ? ` · Comprobante ${receipt}` : ''}.`, 'success')
      setPayOpen(false)
    },
    onError: (error) => setPayError(getErrorMessage(error)),
  })

  const requestMutation = useMutation({
    mutationFn: async () => {
      if (!policy) throw new Error('No hay una política de crédito activa.')
      const response = await creditApi.createApplication({
        memberId,
        policyId: policy.policy.id,
        amount: round2(parseAmount(requestAmount)).toFixed(2),
        termMonths: Number(requestTerm),
        purpose: requestPurpose.trim(),
        submit: false,
        documentIds: [],
      })
      return response
    },
    onSuccess: (response) => {
      invalidateAll()
      const code = response.data?.applicationCode
      toast(
        `Solicitud ${code ?? ''} guardada como borrador real. Un asesor te contactará para completar la documentación.`,
        'success',
      )
      setRequestOpen(false)
    },
    onError: (error) => setRequestFormError(getErrorMessage(error)),
  })

  /* ---------- Handlers ---------- */
  function openPayModal() {
    if (!mainLoan) return
    const recommended = overdueTotal > 0 ? overdueTotal : nextRow ? pendingOf(nextRow) : totalOutstanding
    setPayAmount(recommended.toFixed(2))
    setPayMethod('cash')
    setPayDate(today)
    setPayReference('')
    setPayNote('')
    setPayErrors({})
    setPayError('')
    setPayOpen(true)
  }

  function handlePaySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPayError('')
    const errors: typeof payErrors = {}
    const value = parseAmount(payAmount)
    if (!payAmount.trim() || value <= 0) errors.amount = 'Ingresa un monto mayor a cero.'
    else if (value > totalOutstanding + 0.005) errors.amount = `El monto supera el saldo pendiente (${money(totalOutstanding)}).`
    if (!payDate) errors.date = 'Indica la fecha del pago.'
    else if (payDate > today) errors.date = 'La fecha del pago no puede ser futura.'
    setPayErrors(errors)
    if (Object.keys(errors).length > 0) return
    payMutation.mutate()
  }

  function openRequestModal(amount?: string, term?: number) {
    const fallbackTerm = termOptions.includes(term ?? 0) ? (term as number) : termOptions[0] ?? 12
    const rawAmount = parseAmount(amount ?? simAmount) || minAmount
    const upper = Math.min(
      maxAmount > 0 ? maxAmount : rawAmount,
      creditLimit > 0 ? creditLimit : rawAmount,
      Math.max(rawAmount, minAmount),
    )
    const clamped = Math.min(Math.max(rawAmount, minAmount), Math.max(minAmount, upper))
    setRequestAmount(String(clamped))
    setRequestTerm(String(fallbackTerm))
    setRequestPurpose('')
    setRequestErrors({})
    setRequestFormError('')
    setRequestOpen(true)
  }

  function handleRequestSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setRequestFormError('')
    const errors: typeof requestErrors = {}
    const value = parseAmount(requestAmount)
    if (!requestAmount.trim() || value <= 0) errors.amount = 'Ingresa el monto que deseas solicitar.'
    else if (value < minAmount) errors.amount = `El monto mínimo de esta línea es ${money(minAmount)}.`
    else if (maxAmount > 0 && value > maxAmount) errors.amount = `El monto máximo de esta línea es ${money(maxAmount)}.`
    else if (creditLimit > 0 && value > creditLimit) errors.amount = `Tu cupo elegible actual es de ${money(creditLimit)}.`
    if (requestPurpose.trim().length < 5) errors.purpose = 'Cuéntanos brevemente el destino del crédito (mínimo 5 caracteres).'
    setRequestErrors(errors)
    if (Object.keys(errors).length > 0) return
    requestMutation.mutate()
  }

  const requestPaymentPreview = useMemo(() => {
    const value = parseAmount(requestAmount)
    if (!value || value <= 0) return 0
    return loanPreview(
      value,
      effectiveRate,
      effectiveRatePeriod,
      Number(requestTerm) || 12,
      policySnapshot?.modalidadPago,
    ).firstPayment
  }, [requestAmount, requestTerm, effectiveRate, effectiveRatePeriod, policySnapshot?.modalidadPago])

  const payValue = parseAmount(payAmount)
  const remainingAfterPay = Math.max(0, round2(totalOutstanding - (Number.isFinite(payValue) ? payValue : 0)))

  /* ---------- Textos derivados ---------- */
  const limitTag = eligibilityLoading
    ? 'Evaluando'
    : eligibility?.eligible
      ? 'Preaprobado'
      : eligibility
        ? 'No elegible'
        : 'No disponible'
  const limitValue = eligibilityLoading ? '—' : eligibility?.eligible ? money(creditLimit) : 'No disponible'
  const limitCopy = eligibilityLoading
    ? 'Estamos evaluando tu cupo con tu historial de aportes y crédito.'
    : eligibilityError
      ? getErrorMessage(eligibilityError)
      : eligibility?.eligible
        ? policy
          ? `Calculado con tu ahorro, aportes e historial según la línea ${policy.name}.`
          : 'Calculado según tu historial y las políticas vigentes.'
        : eligibility?.reasons?.[0]?.message ?? 'Por ahora no cumples las condiciones de la política vigente.'

  const subtitle = isStaff
    ? `Crédito de ${memberName}. Consulta el cronograma real, registra pagos y evalúa nuevas solicitudes.`
    : 'Conoce el estado de tu crédito, revisa tu cronograma y simula el impulso que necesitas para seguir creciendo.'
  const scheduleSubtitle = mainLoan
    ? `Socio: ${memberName}${memberCode ? ` (${memberCode})` : ''} · Tasa: ${ratePercent(mainLoan.tasaInteresAplicada)} mensual · ${modalityLabel(mainLoan.modalidadPago)} · ${mainLoan.termMonths} cuotas · ${mainLoan.paymentFrequencyMonths === 1 ? 'pago mensual' : `cada ${mainLoan.paymentFrequencyMonths} meses`}.`
    : 'Aquí verás las cuotas reales cuando tengas un crédito activo.'

  const headerRequest = () => openRequestModal(String(simNumeric || minAmount || 300), simTerm)
  const requestDisabled = !canRequestLoan || !policy || !eligibility?.eligible

  return (
    <div className="page-stack loans-page">
      <PageHeader
        eyebrow="Financiamiento"
        title="Préstamos y Crédito"
        subtitle={subtitle}
        actions={
          <>
            <Button
              variant="secondary"
              icon={<Calculator size={16} />}
              onClick={() => document.getElementById('simulador-credito')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
            >
              Simular crédito
            </Button>
            {canRequestLoan ? (
              <Button
                variant="terracotta"
                icon={<HandCoins size={16} />}
                onClick={headerRequest}
                disabled={requestDisabled}
                title={
                  requestDisabled
                    ? eligibilityLoading
                      ? 'Evaluando tu cupo…'
                      : 'No hay una línea de crédito elegible disponible en este momento.'
                    : undefined
                }
              >
                Solicitar crédito
              </Button>
            ) : null}
          </>
        }
      />

      <section className="loans-top">
        <Card className="loan-card">
          {mainLoan ? (
            <>
              <div className="loan-head">
                <div className="loan-title">
                  <span className="loan-icon">
                    <Landmark size={22} />
                  </span>
                  <div>
                    <span className="card-kicker">
                      {mainLoan.status === 'settled' || isPaidOff ? 'Crédito liquidado' : overdueRows.length > 0 ? 'Crédito vigente · con atraso' : 'Crédito vigente'}
                    </span>
                    <h2>{loanTitle}</h2>
                    <p>
                      {mainLoan.loanNumber} · {loanPurpose}
                    </p>
                  </div>
                </div>
                <span className={cn('status-pill', isPaidOff ? 'status-next' : hasOverdue ? 'status-overdue' : 'status-done')}>
                  {isPaidOff ? (
                    <CheckCircle2 size={13} />
                  ) : hasOverdue ? (
                    <AlertCircle size={13} />
                  ) : (
                    <i aria-hidden="true" />
                  )}
                  {isPaidOff ? 'Cancelado' : hasOverdue ? `${overdueRows.length} cuota${overdueRows.length === 1 ? '' : 's'} vencida${overdueRows.length === 1 ? '' : 's'}` : 'Al día'}
                </span>
              </div>

              <div className="loan-balance-row">
                <div className="loan-balance-main">
                  <span>Saldo pendiente</span>
                  <strong>{money(totalOutstanding)}</strong>
                  <small>de {money(Number(mainLoan.principalOriginal))} solicitados originalmente</small>
                </div>
                <div className="loan-next-box">
                  <span className="loan-next-icon">
                    <CalendarDays size={18} />
                  </span>
                  <div>
                    <span>{isPaidOff ? 'Crédito finalizado' : nextRow?.status === 'overdue' ? 'Cuota vencida' : 'Próximo pago'}</span>
                    <b>{nextRow ? formatDate(nextRow.dueOn) : mainLoan.maturityOn ? formatDate(mainLoan.maturityOn) : '—'}</b>
                    <small>
                      {nextRow ? `Cuota ${nextRow.installmentNo} de ${term} · ${money(Number(nextRow.plannedPayment))}` : 'Sin cuotas pendientes'}
                    </small>
                  </div>
                </div>
              </div>

              <div className="loan-progress">
                <div className="loan-progress-head">
                  <span>Progreso del crédito</span>
                  <b>
                    {paidCount} de {term} cuotas pagadas
                  </b>
                </div>
                <ProgressBar value={progress} tone="green" height={10} label="Progreso del crédito" />
              </div>

              <div className="loan-metrics">
                <div className="loan-metric">
                  <span className="loan-metric-icon tone-green">
                    <Wallet size={17} />
                  </span>
                  <span>Cuota mensual</span>
                  <b>{money(monthlyQuota)}</b>
                </div>
                <div className="loan-metric">
                  <span className="loan-metric-icon tone-orange">
                    <Percent size={17} />
                  </span>
                  <span>Tasa mensual</span>
                  <b>{ratePercent(mainLoan.tasaInteresAplicada)}</b>
                </div>
                <div className="loan-metric">
                  <span className="loan-metric-icon tone-gold">
                    <Clock3 size={17} />
                  </span>
                  <span>Plazo total</span>
                  <b>{mainLoan.termMonths} meses</b>
                </div>
                <div className="loan-metric">
                  <span className="loan-metric-icon tone-brown">
                    <ReceiptText size={17} />
                  </span>
                  <span>Total del crédito</span>
                  <b>{money(totalCredit)}</b>
                </div>
              </div>

              <div className="loan-disbursement">
                <span>
                  <CalendarDays size={14} /> Desembolsado el {formatDate(mainLoan.disbursedOn ?? mainLoan.createdAt)}
                </span>
                <span>
                  <ShieldCheck size={14} /> {mainLoan.fund?.name ?? 'Fondo de Crédito'} ·{' '}
                  {modalityLabel(mainLoan.modalidadPago)} · Tasa {ratePercent(mainLoan.tasaInteresAplicada)} mensual
                </span>
              </div>

              <div className="loan-actions">
                {isPaidOff ? (
                  <>
                    <div className="loan-paid-note">
                      <CheckCircle2 size={18} />
                      <span>¡Felicitaciones! Este crédito está totalmente cancelado.</span>
                    </div>
                    {canRequestLoan ? (
                      <Button variant="terracotta" icon={<HandCoins size={16} />} onClick={headerRequest} disabled={requestDisabled}>
                        Solicitar nuevo crédito
                      </Button>
                    ) : null}
                  </>
                ) : (
                  <>
                    {canCollectLoans ? (
                      <Button variant="primary" icon={<CreditCard size={16} />} onClick={openPayModal}>
                        Registrar pago
                      </Button>
                    ) : null}
                    <Button
                      variant="secondary"
                      icon={<CalendarDays size={16} />}
                      onClick={() => scheduleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                    >
                      Ver cronograma
                    </Button>
                    <span className={cn('loan-actions-note', hasOverdue && 'is-overdue')}>
                      {hasOverdue ? (
                        <>
                          <AlertCircle size={15} /> Tienes {overdueRows.length} cuota{overdueRows.length === 1 ? '' : 's'} vencida{overdueRows.length === 1 ? '' : 's'} por {money(overdueTotal)}.
                        </>
                      ) : (
                        <>
                          <ShieldCheck size={15} /> Sin mora · Tu próxima cuota vence el {nextRow ? formatDateLong(nextRow.dueOn) : '—'}.
                        </>
                      )}
                      {!canCollectLoans ? ' Los pagos los registra Tesorería.' : ''}
                    </span>
                  </>
                )}
              </div>
            </>
          ) : (
            <EmptyState
              icon={<Landmark size={26} />}
              title="Sin crédito vigente"
              description={
                isStaff
                  ? `${memberName} no tiene préstamos registrados. Puedes simular y crear una solicitud de crédito a su nombre.`
                  : 'Actualmente no tienes un crédito activo. Simula tu cuota y guarda una solicitud cuando lo necesites.'
              }
              action={
                canRequestLoan ? (
                  <Button variant="terracotta" size="sm" icon={<HandCoins size={15} />} onClick={headerRequest} disabled={requestDisabled}>
                    Solicitar crédito
                  </Button>
                ) : undefined
              }
            />
          )}
        </Card>

        <div className="loans-side">
          <div className={cn('credit-limit-card', !eligibility?.eligible && !eligibilityLoading && 'is-unavailable')}>
            <div className="credit-limit-top">
              <span className="credit-limit-icon">
                <HandCoins size={21} />
              </span>
              <span className="credit-limit-tag">{limitTag}</span>
            </div>
            <span className="credit-limit-label">Cupo disponible para un nuevo crédito</span>
            <strong>{limitValue}</strong>
            <p>{limitCopy}</p>
            {canRequestLoan ? (
              <button type="button" className="credit-limit-btn" onClick={headerRequest} disabled={requestDisabled}>
                Solicitar crédito <ArrowRight size={16} />
              </button>
            ) : (
              <p className="credit-limit-note">Tu perfil puede consultar crédito, pero no registrar solicitudes.</p>
            )}
          </div>

          <Card className="loan-facts-card">
            <CardHeader kicker="Detalle" title="Así va tu crédito" />
            {mainLoan ? (
              <dl className="loan-facts">
                <div>
                  <dt>Total prestado</dt>
                  <dd>{money(Number(mainLoan.principalOriginal))}</dd>
                </div>
                <div>
                  <dt>Total intereses proyectados</dt>
                  <dd>{money(totalProjectedInterest)}</dd>
                </div>
                <div>
                  <dt>Total ya pagado (capital + interés)</dt>
                  <dd>{money(totalPaid)}</dd>
                </div>
                <div className="loan-facts-total">
                  <dt>Saldo restante pendiente</dt>
                  <dd>{money(isPaidOff ? 0 : remainingPayable)}</dd>
                </div>
                <div>
                  <dt>Capital pendiente</dt>
                  <dd>{money(Number(mainLoan.principalOutstanding))}</dd>
                </div>
                <div>
                  <dt>Interés pendiente proyectado</dt>
                  <dd>{money(Number(mainLoan.summary?.remainingInterest ?? interestRemaining))}</dd>
                </div>
                <div>
                  <dt>Capital pagado</dt>
                  <dd>{money(totalPaidPrincipal)}</dd>
                </div>
                <div>
                  <dt>Intereses pagados</dt>
                  <dd>{money(totalPaidInterest)}</dd>
                </div>
              </dl>
            ) : (
              <p className="loan-facts-empty">Cuando tengas un crédito activo verás aquí el detalle de capital e intereses.</p>
            )}
          </Card>
        </div>
      </section>

      <section className="loans-bottom">
        <Card className="table-card schedule-card">
          <div ref={scheduleRef} className="scroll-anchor" />
          <CardHeader
            kicker="Plan de pagos"
            title="Cronograma de cuotas"
            subtitle={scheduleSubtitle}
            action={mainLoan ? <Badge tone={isPaidOff ? 'gold' : hasOverdue ? 'orange' : 'green'}>{paidCount} de {term} pagadas</Badge> : undefined}
          />
          {schedule.length === 0 ? (
            <EmptyState
              icon={<CalendarDays size={24} />}
              title="Sin cronograma disponible"
              description="No hay cuotas registradas para este socio. Si solicita un crédito y es desembolsado, el cronograma aparecerá aquí."
            />
          ) : (
            <>
              <div className="px-4 pt-3 sm:px-5">
                <div className="hidden overflow-hidden rounded-xl border border-[var(--border)] md:block">
                  <Table className="table-fixed">
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="w-[9%]">#</TableHead>
                        <TableHead className="w-[17%]">Fecha</TableHead>
                        <TableHead className="w-[14%] text-right">Capital</TableHead>
                        <TableHead className="w-[13%] text-right">Interés</TableHead>
                        <TableHead className="w-[14%] text-right">Cuota</TableHead>
                        <TableHead className="w-[15%] text-right">Saldo</TableHead>
                        <TableHead className="w-[18%]">Estado</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {visibleSchedule.map((row) => (
                        <TableRow
                          key={row.id}
                          className={cn(
                            row.status === 'overdue' && 'row-overdue',
                            row.status !== 'paid' && row.status !== 'overdue' && row.installmentNo === nextRow?.installmentNo && 'row-highlight',
                          )}
                        >
                          <TableCell className="font-semibold text-slate-950">
                            {String(row.installmentNo).padStart(2, '0')}/{term}
                          </TableCell>
                          <TableCell className="text-[11.5px] text-slate-800">
                            {formatDate(row.dueOn)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-slate-950">
                            {money(Number(row.plannedPrincipal))}
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-slate-950">
                            {money(Number(row.plannedInterest))}
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums text-slate-950">
                            {money(Number(row.plannedPayment))}
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums text-[var(--green-dark)]">
                            {money(Number(row.closingPrincipal))}
                          </TableCell>
                          <TableCell>
                            <UiBadge
                              tone={
                                row.status === 'paid'
                                  ? 'green'
                                  : row.status === 'overdue'
                                    ? 'red'
                                    : 'amber'
                              }
                            >
                              {row.status === 'paid'
                                ? 'Pagada'
                                : row.status === 'overdue'
                                  ? 'Vencida'
                                  : row.status === 'partial'
                                    ? 'Parcial'
                                    : 'Pendiente'}
                            </UiBadge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <div className="space-y-2 md:hidden">
                  {visibleSchedule.map((row) => (
                    <div
                      key={row.id}
                      className={cn(
                        'rounded-xl border border-[var(--border)] bg-white p-3 text-xs',
                        row.status === 'overdue' && 'border-[#f0d2d1] bg-[#fbeceb]',
                        row.status !== 'paid' && row.status !== 'overdue' && row.installmentNo === nextRow?.installmentNo && 'border-[#f0e1a0] bg-[#fffdf4]',
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-slate-950">
                          Cuota {String(row.installmentNo).padStart(2, '0')}/{term} · {formatDate(row.dueOn)}
                        </p>
                        <UiBadge
                          tone={
                            row.status === 'paid'
                              ? 'green'
                              : row.status === 'overdue'
                                ? 'red'
                                : 'amber'
                          }
                        >
                          {row.status === 'paid'
                            ? 'Pagada'
                            : row.status === 'overdue'
                              ? 'Vencida'
                              : row.status === 'partial'
                                ? 'Parcial'
                                : 'Pendiente'}
                        </UiBadge>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 tabular-nums">
                        <span className="text-slate-600">Capital</span>
                        <span className="text-right font-medium text-slate-950">
                          {money(Number(row.plannedPrincipal))}
                        </span>
                        <span className="text-slate-600">Interés</span>
                        <span className="text-right font-medium text-slate-950">
                          {money(Number(row.plannedInterest))}
                        </span>
                        <span className="text-slate-600">Cuota</span>
                        <span className="text-right font-semibold text-slate-950">
                          {money(Number(row.plannedPayment))}
                        </span>
                        <span className="text-slate-600">Saldo</span>
                        <span className="text-right font-semibold text-[var(--green-dark)]">
                          {money(Number(row.closingPrincipal))}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="table-footer schedule-foot">
                <span>
                  {showAllSchedule || schedule.length <= 8
                    ? `Mostrando las ${schedule.length} cuotas del crédito.`
                    : 'Mostrando las cuotas alrededor de tu próximo pago.'}
                </span>
                {schedule.length > 8 ? (
                  <button type="button" className="text-link" onClick={() => setShowAllSchedule((current) => !current)}>
                    {showAllSchedule ? (
                      <>
                        Ver solo las próximas <ChevronUp size={15} />
                      </>
                    ) : (
                      <>
                        Ver las {schedule.length} cuotas <ChevronDown size={15} />
                      </>
                    )}
                  </button>
                ) : null}
              </div>
            </>
          )}
        </Card>

        <Card className="simulator-card" id="simulador-credito">
          <CardHeader
            kicker="Simulador"
            title="Simula tu próximo crédito"
            subtitle={policy ? `${policy.name}${policy.description ? ` · ${policy.description}` : ''}` : 'No hay una línea de crédito activa.'}
            action={
              <span className="round-icon round-icon-orange" aria-hidden="true">
                <Calculator size={17} />
              </span>
            }
          />

          <div className="sim-form">
            <div className="sim-amount-field">
              <label htmlFor="loan-sim-amount">Monto del crédito</label>
              <div className="sim-amount-input">
                <span>$</span>
                <input
                  id="loan-sim-amount"
                  type="text"
                  inputMode="decimal"
                  value={simAmount}
                  onChange={(event) => setSimAmount(event.target.value.replace(/[^0-9.]/g, ''))}
                  aria-label="Monto del crédito a simular"
                  disabled={!policy}
                />
              </div>
              <input
                type="range"
                min={minAmount || 300}
                max={maxAmount || 3000}
                step={50}
                value={Math.min(maxAmount || 3000, Math.max(minAmount || 300, simNumeric || minAmount || 300))}
                onChange={(event) => setSimAmount(event.target.value)}
                className="sim-range"
                aria-label="Ajustar monto del crédito"
                disabled={!policy}
              />
              <div className="sim-range-labels">
                <span>{money(minAmount)}</span>
                <span>{money(maxAmount)}</span>
              </div>
            </div>

            <div className="sim-term-field">
              <span className="sim-field-label">Plazo del crédito</span>
              <div className="term-options" role="group" aria-label="Plazo en meses">
                {termOptions.map((option) => (
                  <button
                    key={option}
                    type="button"
                    className={cn('term-option', simTerm === option && 'is-active')}
                    aria-pressed={simTerm === option}
                    onClick={() => setSimTerm(option)}
                    disabled={!policy}
                  >
                    {option} {option === 1 ? 'mes' : 'meses'}
                  </button>
                ))}
              </div>
            </div>

            <div className="sim-mini-result" aria-live="polite">
              <div>
                <span>{simPreview.interestOnly ? 'Interés mensual estimado' : 'Primera cuota estimada'}</span>
                <strong>{policy ? money(simPayment) : '—'}</strong>
              </div>
              <div className="sim-mini-breakdown">
                <div>
                  <span>Total a pagar</span>
                  <b>{policy ? money(simTotal) : '—'}</b>
                </div>
                <div>
                  <span>Intereses totales</span>
                  <b className="is-orange">{policy ? money(Math.max(0, simTotal - simNumeric)) : '—'}</b>
                </div>
              </div>
            </div>

            {!policy ? (
              <p className="sim-warning">
                <AlertCircle size={14} /> No hay una línea de crédito activa en este momento.
              </p>
            ) : simExceedsLimit ? (
              <p className="sim-warning">
                <AlertCircle size={14} /> Este monto supera tu cupo elegible de {money(creditLimit)}. Ajusta el monto para
                solicitar el crédito.
              </p>
            ) : eligibility && !eligibility.eligible ? (
              <p className="sim-warning">
                <AlertCircle size={14} /> {eligibility.reasons?.[0]?.message ?? 'No cumples las condiciones de la política vigente para solicitar este crédito.'}
              </p>
            ) : null}

            {canRequestLoan ? (
              <Button
                variant="terracotta"
                icon={<HandCoins size={16} />}
                fullWidth
                onClick={headerRequest}
                disabled={!canSimulateRequest}
              >
                Solicitar este crédito
              </Button>
            ) : null}
            <p className="sim-note">
              {policy
                ? `Tasa vigente ${effectiveRateLabel} · Monto de ${money(minAmount)} a ${money(maxAmount)} · Plazos de ${policySnapshot?.minTermMonths} a ${policySnapshot?.maxTermMonths} meses. La simulación es informativa.`
                : 'Cuando la Caja publique una política de crédito activa podrás simular tu cuota aquí.'}
            </p>
          </div>
        </Card>
      </section>

      {applications.length > 0 ? (
        <Card className="requests-card">
          <CardHeader
            kicker="Seguimiento"
            title="Solicitudes de crédito"
            subtitle="Estado real de las solicitudes registradas en la Caja. Las solicitudes en borrador requieren completar el checklist documental."
          />
          <div className="requests-list">
            {applications.map((application) => {
              const status = applicationStatusLabel(application.status)
              return (
                <div key={application.id} className="request-row">
                  <span className="request-icon">
                    <HandCoins size={18} />
                  </span>
                  <div className="request-copy">
                    <b>
                      {application.applicationCode} · {application.product.name}
                    </b>
                    <small>
                      Solicitado el {formatDate(application.createdAt)} · {application.termMonths} meses · {application.purpose}
                    </small>
                  </div>
                  <strong>{money(Number(application.amountRequested))}</strong>
                  <Badge tone={status.tone}>{status.label}</Badge>
                </div>
              )
            })}
          </div>
        </Card>
      ) : null}

      {/* Modal: registrar pago de crédito */}
      <Modal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title="Registrar pago de crédito"
        subtitle={mainLoan ? `${mainLoan.loanNumber} · ${memberName}${isStaff && memberCode ? ` (${memberCode})` : ''}` : undefined}
        icon={<CreditCard size={20} />}
        tone="green"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPayOpen(false)} disabled={payMutation.isPending}>
              Cancelar
            </Button>
            <Button
              type="submit"
              form="pay-loan-form"
              variant="primary"
              icon={<CheckCircle2 size={16} />}
              disabled={payMutation.isPending || !mainLoan}
            >
              {payMutation.isPending ? 'Registrando…' : 'Confirmar pago'}
            </Button>
          </>
        }
      >
        {mainLoan ? (
          <form id="pay-loan-form" className="form-stack" onSubmit={handlePaySubmit} noValidate>
            <div className="pay-amount-banner">
              <span>Saldo pendiente del crédito</span>
              <strong>{money(totalOutstanding)}</strong>
              <small>
                {hasOverdue
                  ? `${overdueRows.length} cuota${overdueRows.length === 1 ? '' : 's'} vencida${overdueRows.length === 1 ? '' : 's'} por ${money(overdueTotal)}.`
                  : nextRow
                    ? `Próxima cuota: ${formatDate(nextRow.dueOn)} por ${money(Number(nextRow.plannedPayment))}.`
                    : 'Sin cuotas pendientes.'}
              </small>
            </div>

            <div className="form-grid-2">
              <TextField
                id="pay-amount"
                label="Monto del pago"
                prefix="$"
                inputMode="decimal"
                value={payAmount}
                onChange={(event) => {
                  setPayAmount(event.target.value)
                  setPayErrors((current) => ({ ...current, amount: undefined }))
                  setPayError('')
                }}
                error={payErrors.amount}
                hint={hasOverdue ? `Sugerido: ${money(overdueTotal)} para ponerte al día.` : undefined}
                className="input-amount"
              />
              <SelectField
                id="pay-method"
                label="Medio de pago"
                value={payMethod}
                onChange={(event) => setPayMethod(event.target.value)}
              >
                {PAYMENT_METHODS.map((method) => (
                  <option key={method.value} value={method.value}>
                    {method.label}
                  </option>
                ))}
              </SelectField>
            </div>

            <div className="form-grid-2">
              <TextField
                id="pay-date"
                label="Fecha de pago"
                type="date"
                value={payDate}
                max={today}
                onChange={(event) => {
                  setPayDate(event.target.value)
                  setPayErrors((current) => ({ ...current, date: undefined }))
                  setPayError('')
                }}
                error={payErrors.date}
              />
              <TextField
                id="pay-reference"
                label="Referencia"
                optional
                placeholder="N.º de transferencia o cheque"
                maxLength={120}
                value={payReference}
                onChange={(event) => setPayReference(event.target.value)}
              />
            </div>

            <TextField
              id="pay-note"
              label="Observación"
              optional
              placeholder="Ej. Pago de cuota vencida"
              maxLength={200}
              value={payNote}
              onChange={(event) => setPayNote(event.target.value)}
            />

            <div className="pay-loan-preview">
              <span>Saldo del crédito después del pago (estimado)</span>
              <b>
                {money(totalOutstanding)} <ArrowRight size={14} /> {money(remainingAfterPay)}
              </b>
            </div>

            {payError ? (
              <div className="form-alert" role="alert">
                <AlertCircle size={16} />
                <span>{payError}</span>
              </div>
            ) : null}
          </form>
        ) : null}
      </Modal>

      {/* Modal: solicitar crédito */}
      <Modal
        open={requestOpen}
        onClose={() => setRequestOpen(false)}
        title="Solicitar crédito"
        subtitle={`${memberName}${memberCode ? ` · ${memberCode}` : ''} · La solicitud se guarda como borrador real en la Caja.`}
        icon={<HandCoins size={20} />}
        tone="orange"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRequestOpen(false)} disabled={requestMutation.isPending}>
              Cancelar
            </Button>
            <Button
              type="submit"
              form="request-loan-form"
              variant="terracotta"
              icon={<HandCoins size={16} />}
              disabled={requestMutation.isPending || !policy}
            >
              {requestMutation.isPending ? 'Guardando…' : 'Guardar solicitud'}
            </Button>
          </>
        }
      >
        <form id="request-loan-form" className="form-stack" onSubmit={handleRequestSubmit} noValidate>
          <div className="request-available">
            <span>
              <ShieldCheck size={16} /> Cupo elegible
            </span>
            <b>{eligibility?.eligible ? money(creditLimit) : 'No disponible'}</b>
          </div>

          {policy ? (
            <p className="request-policy-note">
              <strong>{policy.name}</strong> · Monto de {money(minAmount)} a {money(maxAmount)} · Tasa {effectiveRateLabel} · Plazo de {policySnapshot?.minTermMonths} a {policySnapshot?.maxTermMonths} meses.
            </p>
          ) : null}

          <div className="form-grid-2">
            <TextField
              id="request-amount"
              label="Monto solicitado"
              prefix="$"
              inputMode="decimal"
              placeholder="0.00"
              value={requestAmount}
              onChange={(event) => {
                setRequestAmount(event.target.value.replace(/[^0-9.,]/g, ''))
                setRequestErrors((current) => ({ ...current, amount: undefined }))
                setRequestFormError('')
              }}
              error={requestErrors.amount}
              hint={`Mínimo ${money(minAmount)}`}
            />
            <SelectField
              id="request-term"
              label="Plazo"
              value={requestTerm}
              onChange={(event) => setRequestTerm(event.target.value)}
            >
              {termOptions.map((option) => (
                <option key={option} value={option}>
                  {option} {option === 1 ? 'mes' : 'meses'}
                </option>
              ))}
            </SelectField>
          </div>

          <TextAreaField
            id="request-purpose"
            label="Destino del crédito"
            placeholder="Ej. Compra de equipo de riego y semillas para la próxima cosecha"
            rows={3}
            maxLength={500}
            value={requestPurpose}
            onChange={(event) => {
              setRequestPurpose(event.target.value)
              setRequestErrors((current) => ({ ...current, purpose: undefined }))
              setRequestFormError('')
            }}
            error={requestErrors.purpose}
          />

          {requestPaymentPreview > 0 ? (
            <div className="request-quote">
              <div>
                <span>{policySnapshot?.modalidadPago === 'SOLO_INTERES' ? 'Interés mensual estimado' : 'Primera cuota estimada'}</span>
                <strong>{money(requestPaymentPreview)}</strong>
              </div>
              <div>
                <span>Plazo</span>
                <b>{requestTerm} meses</b>
              </div>
              <div>
                <span>Tasa {effectiveRatePeriod === 'monthly' ? 'mensual' : 'anual'}</span>
                <b>{ratePercent(effectiveRate)}</b>
              </div>
            </div>
          ) : null}

          <div className="request-draft-note">
            <AlertCircle size={16} />
            <span>
              Esta acción crea la solicitud en estado <strong>borrador</strong> dentro del sistema real. Para presentarla al Comité de
              Crédito se debe completar el checklist documental (solicitud, cédula y planilla de servicios).
            </span>
          </div>

          {requestFormError ? (
            <div className="form-alert" role="alert">
              <AlertCircle size={16} />
              <span>{requestFormError}</span>
            </div>
          ) : null}
        </form>
      </Modal>
    </div>
  )
}
