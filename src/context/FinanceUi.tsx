import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import {
  AlertCircle,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  Calculator,
  Check,
  CheckCircle2,
  Info,
  TrendingUp,
  X,
} from 'lucide-react'
import { Button, Modal, SelectField, TextField } from '@/components/agro/Ui'
import { useMember } from '@/context/MemberContext'
import { futureValue, money, parseAmount, round2, toDateInput } from '@/lib/agroFormat'
import { getErrorMessage } from '@/lib/forms'
import { newIdempotencyKey } from '@/lib/idempotency'
import { savingsApi } from '@/features/savings/api'
import type { AccountView } from '@/lib/agroMappers'
import { cn } from '@/lib/utils'

type ToastTone = 'success' | 'error' | 'info'
type ToastItem = { id: number; message: string; tone: ToastTone }
type SimulatorPreset = { initial?: number; monthly?: number; annualRate?: number; years?: number }

type FinanceUiValue = {
  openDeposit: (accountId?: AccountView['id']) => void
  openWithdraw: (accountId?: AccountView['id']) => void
  openSimulator: (preset?: SimulatorPreset) => void
  toast: (message: string, tone?: ToastTone) => void
}

const FinanceUiContext = createContext<FinanceUiValue | null>(null)

export function useFinanceUi(): FinanceUiValue {
  const context = useContext(FinanceUiContext)
  if (!context) throw new Error('useFinanceUi debe usarse dentro de FinanceUiProvider')
  return context
}

export function FinanceUiProvider({ children }: { children: ReactNode }) {
  const [deposit, setDeposit] = useState<{ open: boolean; accountId: AccountView['id'] }>({
    open: false,
    accountId: 'ordinario',
  })
  const [withdraw, setWithdraw] = useState<{ open: boolean; accountId: AccountView['id'] }>({
    open: false,
    accountId: 'ordinario',
  })
  const [simulator, setSimulator] = useState<{ open: boolean; preset: SimulatorPreset }>({ open: false, preset: {} })
  const [toastItem, setToastItem] = useState<ToastItem | null>(null)
  const timerRef = useRef<number | null>(null)

  const toast = useCallback((message: string, tone: ToastTone = 'success') => {
    setToastItem({ id: Date.now(), message, tone })
    if (timerRef.current) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => setToastItem(null), 5200)
  }, [])

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [])

  const value = useMemo<FinanceUiValue>(
    () => ({
      openDeposit: (accountId) => setDeposit({ open: true, accountId: accountId ?? 'ordinario' }),
      openWithdraw: (accountId) => setWithdraw({ open: true, accountId: accountId ?? 'ordinario' }),
      openSimulator: (preset) => setSimulator({ open: true, preset: preset ?? {} }),
      toast,
    }),
    [toast],
  )

  return (
    <FinanceUiContext.Provider value={value}>
      {children}
      <DepositModal
        open={deposit.open}
        initialAccount={deposit.accountId}
        onClose={() => setDeposit((current) => ({ ...current, open: false }))}
        onDone={(message) => toast(message, 'success')}
      />
      <WithdrawModal
        open={withdraw.open}
        initialAccount={withdraw.accountId}
        onClose={() => setWithdraw((current) => ({ ...current, open: false }))}
        onDone={(message) => toast(message, 'success')}
      />
      <SimulatorModal open={simulator.open} preset={simulator.preset} onClose={() => setSimulator((current) => ({ ...current, open: false }))} />
      {toastItem ? (
        <div className={cn('toast', `toast-${toastItem.tone}`)} role={toastItem.tone === 'error' ? 'alert' : 'status'}>
          <span className="toast-icon">
            {toastItem.tone === 'success' ? (
              <CheckCircle2 size={19} />
            ) : toastItem.tone === 'error' ? (
              <AlertCircle size={19} />
            ) : (
              <Info size={19} />
            )}
          </span>
          <p>{toastItem.message}</p>
          <button type="button" aria-label="Cerrar aviso" onClick={() => setToastItem(null)}>
            <X size={16} />
          </button>
        </div>
      ) : null}
    </FinanceUiContext.Provider>
  )
}

/* ------------------------------------------------------------------ */
/* Selector de cuenta                                                  */
/* ------------------------------------------------------------------ */

function AccountPicker({
  accounts,
  selected,
  onSelect,
  showAvailable = false,
}: {
  accounts: AccountView[]
  selected: AccountView['id']
  onSelect: (id: AccountView['id']) => void
  showAvailable?: boolean
}) {
  return (
    <div className="account-picker" role="radiogroup" aria-label="Cuenta de ahorro">
      {accounts.map((account) => {
        const active = account.id === selected
        const amount = showAvailable ? account.available : account.balance
        return (
          <button
            key={account.id}
            type="button"
            role="radio"
            aria-checked={active}
            className={cn('account-option', `account-tone-${account.accent}`, active && 'is-selected')}
            onClick={() => onSelect(account.id)}
          >
            <span className="account-option-dot" aria-hidden="true" />
            <span className="account-option-copy">
              <b>{account.name}</b>
              <small>
                •••• {account.number} · {showAvailable ? 'Disponible' : 'Saldo'} {money(amount)}
              </small>
            </span>
            <span className="account-option-radio" aria-hidden="true">
              {active ? <Check size={13} strokeWidth={3} /> : null}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Modal: Registrar depósito                                           */
/* ------------------------------------------------------------------ */

function DepositModal({
  open,
  initialAccount,
  onClose,
  onDone,
}: {
  open: boolean
  initialAccount: AccountView['id']
  onClose: () => void
  onDone: (message: string) => void
}) {
  const formId = useId()
  const { accounts, memberId, savings, configuration, canManageSavings, invalidateAll, memberName } = useMember()
  const [accountId, setAccountId] = useState<AccountView['id']>(initialAccount)
  const [amount, setAmount] = useState('')
  const [concept, setConcept] = useState('')
  const [error, setError] = useState('')
  const [amountError, setAmountError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const planAmount = Number(savings?.plan?.amount ?? 0)
  const minVoluntary = Number(configuration?.montoMinimoFondoVoluntario ?? 0)

  useEffect(() => {
    if (!open) return
    const preferred = accounts.find((account) => account.id === initialAccount) ?? accounts[0]
    setAccountId(preferred?.id ?? 'ordinario')
    setAmount('')
    setConcept('')
    setError('')
    setAmountError('')
    setSubmitting(false)
  }, [open, initialAccount, accounts])

  const account = accounts.find((item) => item.id === accountId) ?? accounts[0]
  const numericAmount = parseAmount(amount)
  const preview = account ? round2(account.balance + numericAmount) : 0
  const quickValues =
    account?.id === 'certificado' && planAmount > 0
      ? Array.from(new Set([planAmount, round2(planAmount * 2), round2(planAmount * 3)]))
      : [25, 50, 100, 200]

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    setError('')
    if (!memberId) {
      setError('No hay un socio seleccionado.')
      return
    }
    if (!canManageSavings) {
      setError('Tu usuario no tiene permiso para registrar depósitos.')
      return
    }
    if (!account) {
      setError('Selecciona una cuenta válida.')
      return
    }
    if (!amount.trim() || numericAmount <= 0) {
      setAmountError('Ingresa un monto mayor a cero.')
      return
    }
    if (account.id === 'voluntario' && minVoluntary > 0 && numericAmount < minVoluntary) {
      setAmountError(`El depósito mínimo al Fondo Voluntario es de ${money(minVoluntary)}.`)
      return
    }
    setAmountError('')
    setSubmitting(true)
    try {
      const response = await savingsApi.createAccountMovement(
        {
          memberId,
          accountType: account.accountType,
          direction: 'deposit',
          amount: numericAmount.toFixed(2),
          method: 'cash',
          valueDate: toDateInput(new Date()),
          note: concept.trim() || undefined,
        },
        newIdempotencyKey('account-movement'),
      )
      invalidateAll()
      const receipt = response.data?.receiptNumber
      onDone(
        `Depósito registrado en ${account.name}${receipt ? ` · Comprobante ${receipt}` : ''}.`,
      )
      onClose()
    } catch (submitError) {
      setError(getErrorMessage(submitError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Registrar depósito"
      subtitle={memberName ? `Socio: ${memberName}` : 'Suma dinero a una de las cuentas de ahorro.'}
      icon={<ArrowDownToLine size={20} />}
      tone="green"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            icon={<ArrowDownToLine size={16} />}
            disabled={submitting || !account || !canManageSavings}
          >
            {submitting ? 'Procesando…' : 'Confirmar depósito'}
          </Button>
        </>
      }
    >
      <form id={formId} className="form-stack" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <span className="field-label">¿A qué cuenta quieres depositar?</span>
          <AccountPicker
            accounts={accounts}
            selected={account?.id ?? accountId}
            onSelect={(id) => {
              setAccountId(id)
              setAmountError('')
              setError('')
            }}
          />
        </div>

        <TextField
          id="deposit-amount"
          label="Monto del depósito"
          prefix="$"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          value={amount}
          onChange={(event) => {
            setAmount(event.target.value)
            setAmountError('')
            setError('')
          }}
          error={amountError}
          hint={
            account?.id === 'certificado' && planAmount > 0
              ? `Aporte mensual de tu plan: ${money(planAmount)}.`
              : account?.id === 'voluntario' && minVoluntary > 0
                ? `Depósito mínimo: ${money(minVoluntary)}.`
                : undefined
          }
          className="input-amount"
        />
        <div className="quick-amounts" aria-label="Montos sugeridos">
          {quickValues.map((chip) => (
            <button
              key={chip}
              type="button"
              className={cn('chip', numericAmount === chip && 'is-active')}
              onClick={() => {
                setAmount(String(chip))
                setAmountError('')
              }}
            >
              +{money(chip)}
            </button>
          ))}
        </div>

        <TextField
          id="deposit-concept"
          label="Concepto"
          optional
          placeholder="Ej. Ahorro extra de la semana"
          maxLength={120}
          value={concept}
          onChange={(event) => setConcept(event.target.value)}
        />

        {account ? (
          <div className="tx-preview" aria-live="polite">
            <div>
              <span>Saldo actual</span>
              <b>{money(account.balance)}</b>
            </div>
            <span className="tx-preview-arrow" aria-hidden="true">
              <ArrowRight size={16} />
            </span>
            <div className="is-highlight">
              <span>Nuevo saldo</span>
              <b>{money(preview)}</b>
            </div>
          </div>
        ) : null}

        {error ? (
          <div className="form-alert" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        ) : null}
      </form>
    </Modal>
  )
}

/* ------------------------------------------------------------------ */
/* Modal: Retiro de ahorro                                             */
/* ------------------------------------------------------------------ */

function WithdrawModal({
  open,
  initialAccount,
  onClose,
  onDone,
}: {
  open: boolean
  initialAccount: AccountView['id']
  onClose: () => void
  onDone: (message: string) => void
}) {
  const formId = useId()
  const { accounts, memberId, canManageSavings, invalidateAll, memberName } = useMember()
  const withdrawable = useMemo(() => accounts.filter((account) => account.canWithdraw), [accounts])
  const [accountId, setAccountId] = useState<AccountView['id']>(initialAccount)
  const [amount, setAmount] = useState('')
  const [concept, setConcept] = useState('')
  const [error, setError] = useState('')
  const [amountError, setAmountError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    const preferred = withdrawable.find((account) => account.id === initialAccount) ?? withdrawable[0]
    setAccountId(preferred?.id ?? 'ordinario')
    setAmount('')
    setConcept('')
    setError('')
    setAmountError('')
    setSubmitting(false)
  }, [open, initialAccount, withdrawable])

  const account = withdrawable.find((item) => item.id === accountId) ?? withdrawable[0]
  const numericAmount = parseAmount(amount)
  const preview = account ? Math.max(0, round2(account.balance - numericAmount)) : 0

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    setError('')
    if (!memberId) {
      setError('No hay un socio seleccionado.')
      return
    }
    if (!canManageSavings) {
      setError('Tu usuario no tiene permiso para registrar retiros.')
      return
    }
    if (!account) {
      setError('No hay una cuenta con retiro disponible.')
      return
    }
    if (!amount.trim() || numericAmount <= 0) {
      setAmountError('Ingresa un monto mayor a cero.')
      return
    }
    if (account.withdrawNote) {
      setError(account.withdrawNote)
      return
    }
    if (numericAmount > account.available) {
      setAmountError(
        account.available <= 0
          ? 'Esta cuenta no tiene saldo disponible para retiro en este momento.'
          : `El monto supera el saldo disponible para retiro (${money(account.available)}).`,
      )
      return
    }
    setAmountError('')
    setSubmitting(true)
    try {
      const response = await savingsApi.createAccountMovement(
        {
          memberId,
          accountType: account.accountType,
          direction: 'withdrawal',
          amount: numericAmount.toFixed(2),
          method: 'cash',
          valueDate: toDateInput(new Date()),
          note: concept.trim() || undefined,
        },
        newIdempotencyKey('account-movement'),
      )
      invalidateAll()
      const receipt = response.data?.receiptNumber
      onDone(`Retiro registrado de ${account.name}${receipt ? ` · Comprobante ${receipt}` : ''}.`)
      onClose()
    } catch (submitError) {
      setError(getErrorMessage(submitError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Retiro de ahorro"
      subtitle={memberName ? `Socio: ${memberName}` : 'Registra la entrega de dinero de una cuenta de ahorro.'}
      icon={<ArrowUpFromLine size={20} />}
      tone="orange"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="terracotta"
            icon={<ArrowUpFromLine size={16} />}
            disabled={submitting || !account || !canManageSavings}
          >
            {submitting ? 'Procesando…' : 'Confirmar retiro'}
          </Button>
        </>
      }
    >
      <form id={formId} className="form-stack" onSubmit={handleSubmit} noValidate>
        {withdrawable.length === 0 ? (
          <div className="form-alert" role="alert">
            <AlertCircle size={16} />
            <span>Ninguna cuenta de este socio admite retiros en este momento.</span>
          </div>
        ) : (
          <div className="field">
            <span className="field-label">¿De qué cuenta quieres retirar?</span>
            <AccountPicker
              accounts={withdrawable}
              selected={account?.id ?? accountId}
              onSelect={(id) => {
                setAccountId(id)
                setAmountError('')
                setError('')
              }}
              showAvailable
            />
          </div>
        )}

        <TextField
          id="withdraw-amount"
          label="Monto del retiro"
          prefix="$"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          value={amount}
          onChange={(event) => {
            setAmount(event.target.value)
            setAmountError('')
            setError('')
          }}
          error={amountError}
          hint={
            account
              ? `Disponible para retiro en ${account.name}: ${money(account.available)}${
                  account.withdrawNote ? ` · ${account.withdrawNote}` : ''
                }`
              : undefined
          }
          className="input-amount"
          disabled={!account}
        />
        <div className="quick-amounts" aria-label="Montos sugeridos">
          {[25, 50, 100].map((chip) => (
            <button
              key={chip}
              type="button"
              className={cn('chip', numericAmount === chip && 'is-active')}
              disabled={!account || account.available < chip || Boolean(account.withdrawNote)}
              onClick={() => {
                setAmount(String(chip))
                setAmountError('')
              }}
            >
              ${chip}
            </button>
          ))}
          {account && account.available > 0 ? (
            <button
              type="button"
              className={cn('chip', numericAmount === account.available && 'is-active')}
              disabled={Boolean(account.withdrawNote)}
              onClick={() => {
                setAmount(account.available.toFixed(2))
                setAmountError('')
              }}
            >
              Todo ({money(account.available)})
            </button>
          ) : null}
        </div>

        <TextField
          id="withdraw-concept"
          label="Concepto"
          optional
          placeholder="Ej. Compra de insumos"
          maxLength={120}
          value={concept}
          onChange={(event) => setConcept(event.target.value)}
        />

        {account ? (
          <div className="tx-preview" aria-live="polite">
            <div>
              <span>Saldo actual</span>
              <b>{money(account.balance)}</b>
            </div>
            <span className="tx-preview-arrow" aria-hidden="true">
              <ArrowRight size={16} />
            </span>
            <div className="is-highlight is-orange">
              <span>Nuevo saldo</span>
              <b>{money(preview)}</b>
            </div>
          </div>
        ) : null}

        {error ? (
          <div className="form-alert" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        ) : null}
      </form>
    </Modal>
  )
}

/* ------------------------------------------------------------------ */
/* Modal: Simular rendimiento                                          */
/* ------------------------------------------------------------------ */

const YEAR_OPTIONS = [1, 2, 3, 5, 8, 10]

function SimulatorModal({
  open,
  preset,
  onClose,
}: {
  open: boolean
  preset: SimulatorPreset
  onClose: () => void
}) {
  const total = useMember().accounts.reduce((sum, account) => sum + account.balance, 0)
  const planAmount = Number(useMember().savings?.plan?.amount ?? 0)

  const [initial, setInitial] = useState('')
  const [monthly, setMonthly] = useState('')
  const [rate, setRate] = useState('5.5')
  const [years, setYears] = useState('5')

  useEffect(() => {
    if (!open) return
    const initialValue = preset.initial ?? total
    const monthlyValue = preset.monthly ?? (planAmount > 0 ? planAmount : 50)
    setInitial(Math.max(0, initialValue).toFixed(2))
    setMonthly(String(monthlyValue))
    setRate(String(preset.annualRate ?? 5.5))
    setYears(String(preset.years && YEAR_OPTIONS.includes(preset.years) ? preset.years : 5))
  }, [open, preset, total, planAmount])

  const initialValue = Math.max(0, parseAmount(initial))
  const monthlyValue = Math.max(0, parseAmount(monthly))
  const rateValue = Math.min(30, Math.max(0, parseAmount(rate)))
  const yearsValue = Number(years) || 5
  const valid = initialValue + monthlyValue > 0

  const result = useMemo(() => {
    if (!valid) return { future: 0, contributed: 0, interest: 0 }
    const future = futureValue(initialValue, monthlyValue, rateValue, yearsValue)
    const contributed = round2(initialValue + monthlyValue * yearsValue * 12)
    return { future, contributed, interest: round2(future - contributed) }
  }, [valid, initialValue, monthlyValue, rateValue, yearsValue])

  const interestShare = result.future > 0 ? Math.max(0, Math.min(100, (result.interest / result.future) * 100)) : 0

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Simular rendimiento"
      subtitle="Herramienta referencial: calcula cuánto podría crecer un ahorro con el paso del tiempo."
      icon={<Calculator size={20} />}
      tone="gold"
      size="lg"
      footer={
        <Button variant="primary" onClick={onClose}>
          Cerrar
        </Button>
      }
    >
      <div className="sim-grid">
        <div className="form-stack">
          <TextField
            id="sim-initial"
            label="Monto inicial"
            prefix="$"
            inputMode="decimal"
            value={initial}
            onChange={(event) => setInitial(event.target.value)}
          />
          <TextField
            id="sim-monthly"
            label="Aporte mensual"
            prefix="$"
            inputMode="decimal"
            value={monthly}
            onChange={(event) => setMonthly(event.target.value)}
            hint="Puedes ajustar el monto para comparar escenarios."
          />
          <div className="form-grid-2">
            <TextField
              id="sim-rate"
              label="Tasa anual referencial"
              prefix="%"
              inputMode="decimal"
              value={rate}
              onChange={(event) => setRate(event.target.value)}
            />
            <SelectField id="sim-years" label="Plazo" value={years} onChange={(event) => setYears(event.target.value)}>
              {YEAR_OPTIONS.map((year) => (
                <option key={year} value={year}>
                  {year} {year === 1 ? 'año' : 'años'}
                </option>
              ))}
            </SelectField>
          </div>
        </div>

        <div className="sim-result" aria-live="polite">
          <span className="sim-result-kicker">
            <TrendingUp size={14} /> En {yearsValue} {yearsValue === 1 ? 'año' : 'años'} tendrías
          </span>
          <strong className="sim-result-value">{money(result.future)}</strong>
          <div className="sim-breakdown">
            <div>
              <span>Tus aportes</span>
              <b>{money(result.contributed)}</b>
            </div>
            <div>
              <span>Intereses estimados</span>
              <b className="sim-interest">{money(result.interest)}</b>
            </div>
          </div>
          <div className="sim-bar" aria-hidden="true">
            <span className="sim-bar-contrib" style={{ width: `${100 - interestShare}%` }} />
            <span className="sim-bar-interest" style={{ width: `${interestShare}%` }} />
          </div>
          <p className="sim-disclaimer">
            Cálculo referencial con capitalización mensual. No modifica tu plan de ahorro ni genera movimientos. Las tasas
            reales dependen de las condiciones vigentes de la Caja.
          </p>
        </div>
      </div>
    </Modal>
  )
}
