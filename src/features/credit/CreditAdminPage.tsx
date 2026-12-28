import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  Clock,
  FilePlus,
  FileText,
  HandCoins,
  MessageCircle,
  Paperclip,
  Pencil,
  Plus,
  Power,
  Receipt,
  ScrollText,
  Send,
  ShieldCheck,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react'
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  Field,
  FormGrid,
  Input,
  Modal,
  PageHeader,
  Pagination,
  Select,
  StatCard,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  Textarea,
  type Column,
} from '@/components/ui'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States'
import {
  useCommitteeApplications,
  useCommitteeReview,
  useCreateCreditPolicy,
  useCreditApplication,
  useCreditApplicationAction,
  useCreditLoan,
  useCreditPolicies,
  useCreditWindowApplications,
  useCreditWindowMembers,
  useLoanSchedule,
  useManagementApplications,
  useManagementReview,
  useNominaCuotas,
  useReceiveCreditWindowApplication,
  useSetCreditPolicyStatus,
  useUpdateCreditPolicy,
} from '@/features/credit/hooks'
import type {
  CreditAdminApplication,
  CreditAdminApplicationDetail,
  CreditApplicationDetail,
  CreditChecklistType,
  CreditLoanSummary,
  CreditPolicy,
  CreditWindowMember,
  LoanDetail,
  NominaCuota,
} from '@/features/credit/api'
import {
  creditRateLabel,
  dateOnly,
  dateTime,
  money,
  number,
  percent,
  ratePercent,
  statusLabel,
  statusTone,
  todayIso,
} from '@/lib/format'
import { getErrorMessage } from '@/lib/forms'
import {
  buildCreditApprovedWhatsAppMessage,
  creditModalityLabel,
  sendWhatsAppMessage,
} from '@/lib/whatsapp'
import { useAuthStore } from '@/stores/useAuthStore'
import CreditRequestForm from '@/features/credit/CreditRequestForm'

type AdminTab = 'solicitud' | 'ventanilla' | 'comite' | 'gerencia' | 'nomina' | 'catalogo'
type DetailMode = 'ventanilla' | 'comite' | 'gerencia'

function installmentStatusLabel(status: string): string {
  switch (status) {
    case 'paid':
      return 'Pagada'
    case 'overdue':
      return 'Vencida'
    case 'partial':
      return 'Parcial'
    case 'waived':
      return 'Exonerada'
    default:
      return 'Pendiente'
  }
}

function installmentStatusTone(status: string): 'green' | 'red' | 'amber' | 'gray' {
  if (status === 'paid') return 'green'
  if (status === 'overdue') return 'red'
  if (status === 'partial') return 'amber'
  if (status === 'waived') return 'gray'
  return 'amber'
}

const MODALITY_OPTIONS = [
  { value: 'CAPITAL_MAS_INTERES', label: 'Capital + interés sobre saldo' },
  { value: 'SOLO_INTERES', label: 'Interés mensual (capital al final)' },
] as const

const CHECKLIST_DEFS: Array<{ type: CreditChecklistType; label: string; hint: string }> = [
  {
    type: 'solicitud_credito',
    label: 'Solicitud firmada',
    hint: 'Solicitud física firmada por el socio (PDF o imagen).',
  },
  {
    type: 'cedula',
    label: 'Copia de cédula',
    hint: 'Copia legible de la cédula del socio (PDF o imagen).',
  },
  {
    type: 'planilla_luz',
    label: 'Planilla de luz',
    hint: 'Planilla de servicio eléctrico (PDF o imagen).',
  },
]

const WINDOW_STATUS_FILTERS = [
  'recibida_comite',
  'en_revision_gerencia',
  'aprobada_gerencia',
  'rechazada_comite',
  'rechazada_gerencia',
  'desembolsado',
  'rejected',
] as const

function modalityLabel(value: string | null | undefined): string {
  if (!value) return '—'
  return statusLabel(value)
}

function decisionStageLabel(stage: string): string {
  switch (stage) {
    case 'comite':
    case 'committee':
      return 'Comité de Crédito'
    case 'gerencia':
      return 'Gerencia'
    case 'presidency':
      return 'Presidencia (flujo anterior)'
    default:
      return 'Flujo anterior'
  }
}

function decisionResultLabel(decision: string): string {
  return decision === 'approved' ? 'Aprobado' : decision === 'rejected' ? 'Rechazado' : decision
}

function decisionTone(decision: string): 'green' | 'red' | 'gray' {
  return decision === 'approved' ? 'green' : decision === 'rejected' ? 'red' : 'gray'
}

function contextBadgeClass(value: string | null | undefined): string {
  return value === 'CAPITAL_MAS_INTERES' || value === 'SOLO_INTERES'
    ? 'inline-flex items-center rounded-full bg-[#f0eef8] px-2 py-0.5 text-[10.5px] font-semibold text-[#61508f] ring-1 ring-inset ring-[#e1dcf0]'
    : ''
}

export default function CreditAdminPage() {
  const canWindow = useAuthStore((state) => state.can('loans.window'))
  const canCommittee = useAuthStore((state) => state.can('loans.committee_approve'))
  const canManagement = useAuthStore((state) =>
    state.canAny(['loans.presidency_approve', 'loans.disburse']),
  )
  const canNomina = useAuthStore((state) =>
    state.canAny(['loans.read', 'loans.collect', 'loans.apply']),
  )
  const canCatalog = useAuthStore((state) => state.can('loans.policy'))

  const tabs = useMemo<Array<{ key: AdminTab; label: string; icon: ReactNode }>>(() => {
    const items: Array<{ key: AdminTab; label: string; icon: ReactNode }> = [
      {
        key: 'solicitud',
        label: 'Solicitud de crédito',
        icon: <FilePlus size={14} />,
      },
    ]
    if (canWindow) {
      items.push({ key: 'ventanilla', label: '1. Solicitudes (Ventanilla)', icon: <FileText size={14} /> })
    }
    if (canCommittee) {
      items.push({ key: 'comite', label: '2. Comité / Mesa de Crédito', icon: <Users size={14} /> })
    }
    if (canManagement) {
      items.push({ key: 'gerencia', label: '3. Gerencia y Desembolso', icon: <HandCoins size={14} /> })
    }
    if (canNomina) {
      items.push({ key: 'nomina', label: 'Nómina de cobros', icon: <Receipt size={14} /> })
    }
    if (canCatalog) {
      items.push({ key: 'catalogo', label: '4. Catálogo de Créditos', icon: <ScrollText size={14} /> })
    }
    return items
  }, [canWindow, canCommittee, canManagement, canNomina, canCatalog])

  const [requestedTab, setRequestedTab] = useState<AdminTab>('ventanilla')
  const activeTab = tabs.some((item) => item.key === requestedTab) ? requestedTab : tabs[0]?.key ?? null

  if (tabs.length === 0 || !activeTab) {
    return (
      <div>
        <PageHeader
          eyebrow="Panel administrativo · Crédito y cartera"
          title="Créditos"
          description="Módulo de créditos con separación de roles: Ventanilla, Comité, Gerencia/Desembolso y Catálogo."
        />
        <Alert tone="warning" title="Sin permisos de crédito">
          Tu usuario no tiene permisos para gestionar el módulo de créditos.
        </Alert>
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        eyebrow="Panel administrativo · Crédito y cartera"
        title="Créditos"
        description="Flujo separado por responsabilidad: Ventanilla recibe la solicitud física, Comité dictamina, Gerencia aprueba y contabilidad desembolsa. Catálogo dinámico de productos."
      />

      <Tabs
        items={tabs}
        value={activeTab}
        onChange={(key) => setRequestedTab(key as AdminTab)}
        className="mb-4"
      />

      {activeTab === 'solicitud' ? <CreditRequestForm /> : null}
      {activeTab === 'ventanilla' ? <WindowTab /> : null}
      {activeTab === 'comite' ? <CommitteeTab /> : null}
      {activeTab === 'gerencia' ? <ManagementTab /> : null}
      {activeTab === 'nomina' ? <NominaTab /> : null}
      {activeTab === 'catalogo' ? <CatalogTab /> : null}
    </div>
  )
}

/* ======================================================================== */
/* 1. Solicitudes — Ventanilla                                              */
/* ======================================================================== */

function WindowTab() {
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const applications = useCreditWindowApplications({
    page,
    limit: 20,
    status: status || undefined,
  })

  const columns: Array<Column<CreditAdminApplication>> = [
    {
      key: 'code',
      header: 'Solicitud',
      cell: (row) => (
        <div>
          <p className="font-mono text-[11px] font-semibold">{row.applicationCode}</p>
          <p className="text-[11px] text-[var(--muted-foreground)]">{row.product.name}</p>
        </div>
      ),
    },
    {
      key: 'member',
      header: 'Socio',
      cell: (row) => (
        <div>
          <p className="font-medium">{row.member.name}</p>
          <p className="text-[11px] text-[var(--muted-foreground)]">{row.member.memberCode}</p>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Monto',
      cell: (row) => <span className="tabular-nums">{money(row.amountRequested)}</span>,
      className: 'text-right',
      headerClassName: 'text-right',
    },
    {
      key: 'term',
      header: 'Plazo / Modalidad',
      cell: (row) => (
        <div>
          <span>{row.termMonths} meses</span>
          <p className="text-[11px] text-[var(--muted-foreground)]">{modalityLabel(row.modalidadPago)}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Estado',
      cell: (row) => <Badge tone={statusTone(row.status)}>{statusLabel(row.status)}</Badge>,
    },
    { key: 'date', header: 'Recibida', cell: (row) => dateOnly(row.createdAt) },
    {
      key: 'action',
      header: '',
      cell: (row) => (
        <Button size="sm" variant="secondary" onClick={() => setDetailId(row.id)}>
          Ver
        </Button>
      ),
      className: 'text-right',
      headerClassName: 'text-right',
    },
  ]

  return (
    <div className="space-y-4">
      <Alert tone="warning">
        <div className="flex items-start gap-2">
          <CalendarDays size={16} className="mt-0.5 shrink-0" />
          <span>
            <strong>Horario de recepción de solicitudes físicas: lunes a jueves.</strong> En ventanilla se
            recibe la solicitud con la Solicitud firmada, Copia de cédula y Planilla de luz (PDF o imagen).
            La solicitud nace en estado <strong>RECIBIDA_COMITE</strong> y pasa automáticamente al Comité.
          </span>
        </div>
      </Alert>

      {notice ? <Alert tone="success">{notice}</Alert> : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="toolbar-surface">
          <Select
            className="w-auto min-w-48"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value)
              setPage(1)
            }}
            aria-label="Filtrar por estado"
          >
            <option value="">Todos los estados</option>
            {WINDOW_STATUS_FILTERS.map((value) => (
              <option key={value} value={value}>
                {statusLabel(value)}
              </option>
            ))}
          </Select>
          <Badge tone="gray">{applications.data?.meta.total ?? 0} solicitudes</Badge>
        </div>
        <Button icon={<Plus size={15} />} onClick={() => setDialogOpen(true)}>
          Recibir solicitud
        </Button>
      </div>

      <Card>
        {applications.isError ? (
          <ErrorState message={getErrorMessage(applications.error)} onRetry={() => applications.refetch()} />
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={applications.data?.data ?? []}
              rowKey={(row) => row.id}
              loading={applications.isPending}
              emptyTitle="Sin solicitudes recibidas"
              emptyDescription="Usa “Recibir solicitud” para registrar la primera solicitud física con su checklist documental."
            />
            <Pagination meta={applications.data?.meta} onChange={setPage} />
          </>
        )}
      </Card>

      {dialogOpen ? (
        <WindowApplicationDialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          onCreated={(code) => {
            setDialogOpen(false)
            setNotice(`Solicitud ${code} recibida en ventanilla y remitida al Comité (estado RECIBIDA_COMITE).`)
          }}
        />
      ) : null}

      {detailId ? (
        <ApplicationDetailModal
          applicationId={detailId}
          mode="ventanilla"
          onClose={() => setDetailId(null)}
        />
      ) : null}
    </div>
  )
}

type UploadedWindowDocument = {
  fileName: string
  contentType: 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp'
  contentBase64: string
}

function WindowApplicationDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  onCreated: (applicationCode: string) => void
}) {
  const membersQuery = useCreditWindowMembers()
  const policiesQuery = useCreditPolicies()
  const mutation = useReceiveCreditWindowApplication()

  const [memberId, setMemberId] = useState('')
  const [productId, setProductId] = useState('')
  const [amount, setAmount] = useState('')
  const [termMonths, setTermMonths] = useState('')
  const [modality, setModality] = useState<'CAPITAL_MAS_INTERES' | 'SOLO_INTERES'>('CAPITAL_MAS_INTERES')
  const [purpose, setPurpose] = useState('')
  const [docs, setDocs] = useState<Partial<Record<CreditChecklistType, UploadedWindowDocument>>>({})
  const [docErrors, setDocErrors] = useState<Partial<Record<CreditChecklistType, string>>>({})
  const [formError, setFormError] = useState('')

  const products = useMemo(
    () => (policiesQuery.data ?? []).filter((policy) => policy.active),
    [policiesQuery.data],
  )
  const members = (membersQuery.data ?? []) as CreditWindowMember[]
  const selectedProduct = products.find((item) => item.id === productId) ?? null

  useEffect(() => {
    if (productId || products.length === 0) return
    const first = products[0]!
    setProductId(first.id)
    setAmount(first.policy.minAmount)
    setTermMonths(String(first.policy.minTermMonths))
    setModality(first.policy.modalidadPago === 'SOLO_INTERES' ? 'SOLO_INTERES' : 'CAPITAL_MAS_INTERES')
  }, [productId, products])

  function selectProduct(nextId: string) {
    setProductId(nextId)
    const product = products.find((item) => item.id === nextId)
    if (!product) return
    setAmount(product.policy.minAmount)
    setTermMonths(String(product.policy.minTermMonths))
    setModality(product.policy.modalidadPago === 'SOLO_INTERES' ? 'SOLO_INTERES' : 'CAPITAL_MAS_INTERES')
  }

  function handleDocument(type: CreditChecklistType, file: File | undefined) {
    setDocErrors((current) => ({ ...current, [type]: '' }))
    if (!file) {
      setDocs((current) => {
        const next = { ...current }
        delete next[type]
        return next
      })
      return
    }
    if (file.size > 700 * 1024) {
      setDocErrors((current) => ({
        ...current,
        [type]: 'El archivo supera 700 KB. Usa un PDF o imagen más liviano.',
      }))
      return
    }
    if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setDocErrors((current) => ({
        ...current,
        [type]: 'Formato no permitido. Usa PDF, JPG, PNG o WEBP.',
      }))
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setDocs((current) => ({
        ...current,
        [type]: {
          fileName: file.name,
          contentType: file.type as UploadedWindowDocument['contentType'],
          contentBase64: String(reader.result ?? ''),
        },
      }))
    }
    reader.readAsDataURL(file)
  }

  function submit() {
    setFormError('')
    if (!memberId) return setFormError('Selecciona un socio activo.')
    if (!selectedProduct) return setFormError('Selecciona un producto del catálogo.')
    const numericAmount = Number(amount)
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return setFormError('Ingresa un monto solicitado válido (mayor a cero).')
    }
    if (!/^\d+(\.\d{1,2})?$/.test(amount.trim())) {
      return setFormError('El monto debe tener hasta dos decimales.')
    }
    const minAmount = Number(selectedProduct.policy.minAmount)
    if (numericAmount < minAmount) {
      return setFormError(`El monto mínimo del producto es ${money(selectedProduct.policy.minAmount)}.`)
    }
    if (
      selectedProduct.policy.maxAmount !== null &&
      numericAmount > Number(selectedProduct.policy.maxAmount)
    ) {
      return setFormError(`El monto máximo del producto es ${money(selectedProduct.policy.maxAmount)}.`)
    }
    const numericTerm = Number(termMonths)
    if (
      !Number.isInteger(numericTerm) ||
      numericTerm < selectedProduct.policy.minTermMonths ||
      numericTerm > selectedProduct.policy.maxTermMonths
    ) {
      return setFormError(
        `El plazo debe estar entre ${selectedProduct.policy.minTermMonths} y ${selectedProduct.policy.maxTermMonths} meses.`,
      )
    }
    if (purpose.trim().length < 3) {
      return setFormError('Describe el motivo o destino del crédito.')
    }
    for (const def of CHECKLIST_DEFS) {
      if (!docs[def.type]) {
        return setFormError(`Adjunta el documento obligatorio: ${def.label}.`)
      }
    }

    mutation.mutate(
      {
        memberId,
        productId: selectedProduct.id,
        amount: numericAmount.toFixed(2),
        termMonths: numericTerm,
        modalidadPago: modality,
        purpose: purpose.trim(),
        checklist: CHECKLIST_DEFS.map((def) => ({
          documentType: def.type,
          ...docs[def.type]!,
        })),
      },
      {
        onSuccess: (response) => onCreated(response.data.applicationCode),
        onError: (error) => setFormError(getErrorMessage(error)),
      },
    )
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Recibir solicitud en ventanilla"
      description="Recepción de solicitudes físicas: lunes a jueves. La solicitud nace en estado RECIBIDA_COMITE."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Cancelar
          </Button>
          <Button icon={<Send size={14} />} loading={mutation.isPending} onClick={submit}>
            Recibir solicitud
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {formError ? <Alert tone="error">{formError}</Alert> : null}
        {membersQuery.isError ? (
          <Alert tone="error">{getErrorMessage(membersQuery.error)}</Alert>
        ) : null}
        {policiesQuery.isError ? (
          <Alert tone="error">{getErrorMessage(policiesQuery.error)}</Alert>
        ) : null}

        <FormGrid>
          <Field label="Socio activo" required>
            <Select
              value={memberId}
              onChange={(event) => setMemberId(event.target.value)}
              disabled={membersQuery.isPending}
            >
              <option value="">
                {membersQuery.isPending ? 'Cargando socios…' : 'Selecciona un socio…'}
              </option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.memberCode} · {member.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Producto de crédito" required hint="Catálogo dinámico de productos activos.">
            <Select
              value={productId}
              onChange={(event) => selectProduct(event.target.value)}
              disabled={policiesQuery.isPending}
            >
              <option value="">
                {policiesQuery.isPending ? 'Cargando catálogo…' : 'Selecciona un producto…'}
              </option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} · {product.code}
                </option>
              ))}
            </Select>
          </Field>
        </FormGrid>

        {selectedProduct ? (
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--border)] bg-[#fafbfa] p-3 text-[11.5px] sm:grid-cols-4">
            <div>
              <p className="text-[10.5px] text-[var(--muted-foreground)]">Rango del producto</p>
              <p className="mt-1 font-semibold tabular-nums">
                {money(selectedProduct.policy.minAmount)} –{' '}
                {selectedProduct.policy.maxAmount === null
                  ? 'Sin límite'
                  : money(selectedProduct.policy.maxAmount)}
              </p>
            </div>
            <div>
              <p className="text-[10.5px] text-[var(--muted-foreground)]">Plazo</p>
              <p className="mt-1 font-semibold">
                {selectedProduct.policy.minTermMonths === selectedProduct.policy.maxTermMonths
                  ? `${selectedProduct.policy.minTermMonths} meses`
                  : `${selectedProduct.policy.minTermMonths} – ${selectedProduct.policy.maxTermMonths} meses`}
              </p>
            </div>
            <div>
              <p className="text-[10.5px] text-[var(--muted-foreground)]">Modalidad del producto</p>
              <p className="mt-1 font-semibold">{modalityLabel(selectedProduct.policy.modalidadPago)}</p>
            </div>
            <div>
              <p className="text-[10.5px] text-[var(--muted-foreground)]">Tasa anual</p>
              <p className="mt-1 font-semibold">
                {percent(selectedProduct.policy.interestRatePercent, 2)}
              </p>
            </div>
          </div>
        ) : null}

        <FormGrid cols={3}>
          <Field label="Monto solicitado (USD)" required>
            <Input
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="0.00"
            />
          </Field>
          <Field label="Plazo (meses)" required hint="Precargado según el producto.">
            <Input
              type="number"
              min={1}
              value={termMonths}
              onChange={(event) => setTermMonths(event.target.value)}
            />
          </Field>
          <Field label="Modalidad de pago" required>
            <Select
              value={modality}
              onChange={(event) =>
                setModality(event.target.value as 'CAPITAL_MAS_INTERES' | 'SOLO_INTERES')
              }
            >
              {MODALITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
        </FormGrid>

        <Field label="Motivo o destino del crédito" required>
          <Textarea
            rows={2}
            value={purpose}
            onChange={(event) => setPurpose(event.target.value)}
            placeholder="Ej. Compra de insumos y semilla para cultivo de cacao"
          />
        </Field>

        <div className="rounded-xl border border-[var(--border)] bg-white p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
                Checklist documental obligatorio
              </p>
              <p className="text-[11px] text-[var(--muted-foreground)]">
                Solicitud firmada, Copia de cédula y Planilla de luz en PDF o imagen (máximo 700 KB cada uno).
              </p>
            </div>
            <Badge tone={Object.keys(docs).length === 3 ? 'green' : 'amber'}>
              {Object.values(docs).filter(Boolean).length}/3 cargados
            </Badge>
          </div>
          <div className="space-y-2">
            {CHECKLIST_DEFS.map((def) => {
              const uploaded = docs[def.type]
              const error = docErrors[def.type]
              return (
                <div
                  key={def.type}
                  className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-xs font-semibold">
                        {uploaded ? (
                          <CheckCircle2 size={14} className="text-[var(--primary)]" />
                        ) : (
                          <XCircle size={14} className="text-[#b7791f]" />
                        )}
                        {def.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">
                        {uploaded ? `Archivo listo: ${uploaded.fileName}` : def.hint}
                      </p>
                    </div>
                    <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] bg-white px-3 text-xs font-semibold text-[var(--foreground)] transition hover:border-[#cfd6d1] hover:bg-[#f5f7f5]">
                      <Paperclip size={13} />
                      {uploaded ? 'Cambiar archivo' : 'Adjuntar archivo'}
                      <input
                        type="file"
                        className="hidden"
                        accept=".pdf,application/pdf,image/jpeg,image/png,image/webp"
                        onChange={(event) => handleDocument(def.type, event.target.files?.[0])}
                      />
                    </label>
                  </div>
                  {error ? (
                    <p className="mt-1.5 text-[11px] font-medium text-[var(--destructive)]">{error}</p>
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </Modal>
  )
}

/* ======================================================================== */
/* 2. Comité / Mesa de Crédito                                              */
/* ======================================================================== */

function CommitteeTab() {
  const query = useCommitteeApplications()
  const [detailId, setDetailId] = useState<string | null>(null)
  const pendientes = query.data?.pendientes ?? []
  const historial = query.data?.historial ?? []

  const pendingColumns: Array<Column<CreditAdminApplication>> = [
    {
      key: 'code',
      header: 'Solicitud',
      cell: (row) => (
        <div>
          <p className="font-mono text-[11px] font-semibold">{row.applicationCode}</p>
          <p className="text-[11px] text-[var(--muted-foreground)]">{row.product.name}</p>
        </div>
      ),
    },
    {
      key: 'member',
      header: 'Socio',
      cell: (row) => (
        <div>
          <p className="font-medium">{row.member.name}</p>
          <p className="text-[11px] text-[var(--muted-foreground)]">{row.member.memberCode}</p>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Monto',
      cell: (row) => <span className="tabular-nums">{money(row.amountRequested)}</span>,
      className: 'text-right',
      headerClassName: 'text-right',
    },
    {
      key: 'term',
      header: 'Plazo / Modalidad',
      cell: (row) => (
        <div>
          <span>{row.termMonths} meses</span>
          <p className="text-[11px] text-[var(--muted-foreground)]">
            {modalityLabel(row.modalidadPago)}
          </p>
        </div>
      ),
    },
    { key: 'date', header: 'Recibida', cell: (row) => dateOnly(row.createdAt) },
    {
      key: 'action',
      header: '',
      cell: (row) => (
        <Button size="sm" icon={<ShieldCheck size={13} />} onClick={() => setDetailId(row.id)}>
          Dictaminar
        </Button>
      ),
      className: 'text-right',
      headerClassName: 'text-right',
    },
  ]

  const historyColumns: Array<Column<CreditAdminApplication>> = [
    {
      key: 'code',
      header: 'Solicitud',
      cell: (row) => (
        <div>
          <p className="font-mono text-[11px] font-semibold">{row.applicationCode}</p>
          <p className="text-[11px] text-[var(--muted-foreground)]">{row.product.name}</p>
        </div>
      ),
    },
    {
      key: 'member',
      header: 'Socio',
      cell: (row) => (
        <div>
          <p className="font-medium">{row.member.name}</p>
          <p className="text-[11px] text-[var(--muted-foreground)]">{row.member.memberCode}</p>
        </div>
      ),
    },
    {
      key: 'committee',
      header: 'Dictamen del Comité',
      cell: (row) => {
        const decision = row.committeeDecision
        if (!decision) return <span className="text-[11px] text-[var(--muted-foreground)]">—</span>
        return (
          <div className="max-w-[260px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone={decisionTone(decision.decision)}>
                {decisionResultLabel(decision.decision)}
              </Badge>
              {decision.amountApproved ? (
                <span className="text-[11px] tabular-nums">{money(decision.amountApproved)}</span>
              ) : null}
            </div>
            <p className="mt-1 line-clamp-2 text-[11px] text-[var(--muted-foreground)]">
              {decision.reason}
            </p>
            <p className="text-[10.5px] text-[var(--muted-foreground)]">
              {decision.decidedAt ? dateTime(decision.decidedAt) : '—'}
              {decision.actorRole ? ` · ${decision.actorRole}` : ''}
            </p>
          </div>
        )
      },
    },
    {
      key: 'status',
      header: 'Estado actual',
      cell: (row) => <Badge tone={statusTone(row.status)}>{statusLabel(row.status)}</Badge>,
    },
    {
      key: 'action',
      header: '',
      cell: (row) => (
        <Button size="sm" variant="secondary" onClick={() => setDetailId(row.id)}>
          Ver
        </Button>
      ),
      className: 'text-right',
      headerClassName: 'text-right',
    },
  ]

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Pendientes de Comité"
          value={number(pendientes.length)}
          tone="amber"
          icon={<Clock size={15} />}
          hint="Solicitudes en estado RECIBIDA_COMITE"
        />
        <StatCard
          label="Dictaminadas por Comité"
          value={number(historial.length)}
          tone="blue"
          icon={<BadgeCheck size={15} />}
          hint="Historial aprobado o rechazado en Comité"
        />
        <StatCard
          label="Separación de funciones"
          value="Solo Comité"
          tone="green"
          icon={<ShieldCheck size={15} />}
          hint="Sin botones de desembolso ni contabilidad"
        />
      </div>

      {query.isError ? (
        <ErrorState message={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : query.isPending ? (
        <Card>
          <LoadingState label="Cargando bandeja del Comité…" />
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader
              title="Solicitudes recibidas · pendientes de dictamen"
              description="Solo solicitudes en estado RECIBIDA_COMITE. Al aprobar, se remiten a Gerencia; al rechazar, requieren motivo obligatorio."
              icon={<ShieldCheck size={16} />}
              actions={<Badge tone="amber">{pendientes.length} pendientes</Badge>}
            />
            <DataTable
              columns={pendingColumns}
              rows={pendientes}
              rowKey={(row) => row.id}
              emptyTitle="Sin solicitudes pendientes de Comité"
              emptyDescription="Cuando Ventanilla reciba una solicitud física, aparecerá aquí en estado RECIBIDA_COMITE."
            />
          </Card>

          <Card>
            <CardHeader
              title="Historial dictaminado por el Comité"
              description="Solicitudes que ya recibieron dictamen del Comité (aprobadas y remitidas a Gerencia o rechazadas)."
              icon={<ScrollText size={16} />}
              actions={<Badge tone="gray">{historial.length} registros</Badge>}
            />
            <DataTable
              columns={historyColumns}
              rows={historial}
              rowKey={(row) => row.id}
              emptyTitle="Sin historial del Comité"
              emptyDescription="Los dictámenes del Comité quedarán registrados aquí con usuario, rol, fecha y observación."
            />
          </Card>
        </>
      )}

      {detailId ? (
        <ApplicationDetailModal
          applicationId={detailId}
          mode="comite"
          onClose={() => setDetailId(null)}
        />
      ) : null}
    </div>
  )
}

/* ======================================================================== */
/* Nómina de cobros: cuotas por cobrar y saldo de capital pendiente         */
/* ======================================================================== */

function NominaTab() {
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<'por_cobrar' | 'overdue' | 'paid' | 'all'>('por_cobrar')
  const [loanModalId, setLoanModalId] = useState<string | null>(null)
  const [detailRow, setDetailRow] = useState<NominaCuota | null>(null)
  const query = useNominaCuotas({ page, limit: 25, status })
  const rows = query.data?.data ?? []
  const meta = query.data?.meta

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Total por cobrar"
          value={meta ? money(meta.pendingAmount) : '…'}
          tone="green"
          icon={<Wallet size={15} />}
          hint="Capital + interés pendiente en las cuotas filtradas"
        />
        <StatCard
          label="Cuotas vencidas"
          value={meta ? number(meta.overdueCount) : '…'}
          tone={meta && meta.overdueCount > 0 ? 'red' : 'green'}
          icon={<CalendarDays size={15} />}
          hint={meta ? `Monto vencido: ${money(meta.overdueAmount)}` : undefined}
        />
        <StatCard
          label="Cuotas listadas"
          value={meta ? number(meta.total) : '…'}
          tone="blue"
          icon={<Receipt size={15} />}
          hint="Nómina de cuotas según el filtro seleccionado"
        />
      </div>

      <Card>
        <CardHeader
          title="Nómina de cuotas por cobrar"
          description="Resumen compacto por cuota. Abre “Ver detalle” para consultar fechas exactas, pagos e historial del crédito."
          icon={<Receipt size={16} />}
          actions={<Badge tone="gray">{meta ? `${number(meta.total)} cuotas` : '…'}</Badge>}
        />
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4">
          <Select
            className="w-auto min-w-48"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as typeof status)
              setPage(1)
            }}
            aria-label="Filtrar nómina por estado"
          >
            <option value="por_cobrar">Por cobrar (pendientes y vencidas)</option>
            <option value="overdue">Solo vencidas</option>
            <option value="paid">Pagadas</option>
            <option value="all">Todas las cuotas</option>
          </Select>
          <span className="text-[11.5px] text-slate-600">
            El saldo restante es el capital pendiente después de esa cuota.
          </span>
        </div>

        {query.isError ? (
          <ErrorState message={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
        ) : query.isPending ? (
          <LoadingState label="Cargando nómina de cuotas…" />
        ) : rows.length === 0 ? (
          <EmptyState
            title="Sin cuotas en la nómina"
            description="Cuando existan créditos desembolsados, aquí verás sus cuotas por cobrar y saldos pendientes."
          />
        ) : (
          <>
            <div className="hidden p-4 md:block">
              <div className="overflow-hidden rounded-xl border border-[var(--border)]">
                <Table className="table-fixed">
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-[26%]">Socio</TableHead>
                      <TableHead className="w-[9%]">Cuota</TableHead>
                      <TableHead className="w-[25%] text-right">Total a pagar</TableHead>
                      <TableHead className="w-[16%] whitespace-normal text-right">Saldo restante</TableHead>
                      <TableHead className="w-[12%]">Estado</TableHead>
                      <TableHead className="w-[12%] text-right">Acción</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="py-3">
                          <p className="break-words font-semibold leading-snug text-slate-950">
                            {row.member.name}
                          </p>
                          <p className="mt-0.5 break-words text-[11px] leading-snug text-slate-600">
                            {row.member.memberCode} ·{' '}
                            {creditRateLabel(row.modalidadPago, row.tasaInteresAplicada)}
                          </p>
                        </TableCell>
                        <TableCell className="py-3 font-semibold text-slate-950">
                          {row.installmentNo}/{row.termMonths}
                        </TableCell>
                        <TableCell className="py-3 text-right">
                          <p className="font-bold tabular-nums text-slate-950">
                            {money(row.plannedPayment)}
                          </p>
                          <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                            Cap. {money(row.plannedPrincipal)} · Int. {money(row.plannedInterest)}
                          </p>
                          {Number(row.paidPayment) > 0 && row.status !== 'paid' ? (
                            <p className="mt-0.5 text-[11px] font-medium text-amber-700">
                              Pendiente: {money(row.pendingPayment)}
                            </p>
                          ) : null}
                        </TableCell>
                        <TableCell className="py-3 text-right font-semibold text-[var(--green-dark)]">
                          {money(row.closingPrincipal)}
                        </TableCell>
                        <TableCell className="py-3">
                          <Badge tone={installmentStatusTone(row.status)}>
                            {installmentStatusLabel(row.status)}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-3 text-right">
                          <Button
                            size="sm"
                            variant="secondary"
                            className="px-2"
                            onClick={() => setDetailRow(row)}
                          >
                            Detalle
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            <div className="space-y-3 p-4 md:hidden">
              {rows.map((row) => (
                <Card key={row.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold text-slate-950">
                        {row.member.name}
                      </p>
                      <p className="mt-0.5 break-words text-[11px] text-slate-600">
                        {row.member.memberCode} ·{' '}
                        {creditRateLabel(row.modalidadPago, row.tasaInteresAplicada)}
                      </p>
                    </div>
                    <Badge tone={installmentStatusTone(row.status)}>
                      {installmentStatusLabel(row.status)}
                    </Badge>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-[10.5px] uppercase tracking-wide text-slate-600">Cuota</p>
                      <p className="mt-0.5 font-semibold text-slate-950">
                        {row.installmentNo}/{row.termMonths}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10.5px] uppercase tracking-wide text-slate-600">
                        Total a pagar
                      </p>
                      <p className="mt-0.5 font-bold tabular-nums text-slate-950">
                        {money(row.plannedPayment)}
                      </p>
                      <p className="mt-0.5 text-[10.5px] text-slate-600">
                        Cap. {money(row.plannedPrincipal)} · Int. {money(row.plannedInterest)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10.5px] uppercase tracking-wide text-slate-600">
                        Saldo restante
                      </p>
                      <p className="mt-0.5 font-semibold text-[var(--green-dark)]">
                        {money(row.closingPrincipal)}
                      </p>
                    </div>
                    <div className="flex items-end justify-end">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setDetailRow(row)}
                      >
                        Detalle
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
            <Pagination meta={meta} onChange={setPage} />
          </>
        )}
      </Card>

      {detailRow ? (
        <Modal
          open
          onClose={() => setDetailRow(null)}
          title={`Cuota ${detailRow.installmentNo}/${detailRow.termMonths} · ${detailRow.member.name}`}
          description={`${detailRow.member.memberCode} · ${detailRow.loanNumber} · ${creditRateLabel(detailRow.modalidadPago, detailRow.tasaInteresAplicada)}`}
          size="lg"
          footer={
            <>
              <Button variant="secondary" onClick={() => setDetailRow(null)}>
                Cerrar
              </Button>
              <Button
                onClick={() => {
                  const id = detailRow.loanId
                  setDetailRow(null)
                  setLoanModalId(id)
                }}
              >
                Ver cronograma del crédito
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge tone={installmentStatusTone(detailRow.status)}>
                {installmentStatusLabel(detailRow.status)}
              </Badge>
              <span className="text-xs font-medium text-slate-700">
                Vencimiento: {dateOnly(detailRow.dueOn)}
                {typeof detailRow.daysUntilDue === 'number'
                  ? detailRow.daysUntilDue < 0
                    ? ` · ${Math.abs(detailRow.daysUntilDue)} día(s) vencida`
                    : ` · faltan ${detailRow.daysUntilDue} día(s)`
                  : ''}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
              <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
                <p className="text-[10.5px] text-slate-600">Socio</p>
                <p className="mt-1 font-semibold text-slate-950">{detailRow.member.name}</p>
                <p className="text-[10.5px] text-slate-600">{detailRow.member.memberCode}</p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
                <p className="text-[10.5px] text-slate-600">Crédito</p>
                <p className="mt-1 font-semibold text-slate-950">{detailRow.loanNumber}</p>
                <p className="text-[10.5px] text-slate-600">
                  {creditRateLabel(detailRow.modalidadPago, detailRow.tasaInteresAplicada)}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
                <p className="text-[10.5px] text-slate-600">Tasa aplicada congelada</p>
                <p className="mt-1 font-semibold text-slate-950">
                  {ratePercent(detailRow.tasaInteresAplicada)} mensual
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
                <p className="text-[10.5px] text-slate-600">Cuota / Plazo</p>
                <p className="mt-1 font-semibold text-slate-950">
                  {detailRow.installmentNo} de {detailRow.termMonths}
                </p>
                <p className="text-[10.5px] text-slate-600">{dateOnly(detailRow.dueOn)}</p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
                <p className="text-[10.5px] text-slate-600">Capital de la cuota</p>
                <p className="mt-1 font-semibold tabular-nums text-slate-950">
                  {money(detailRow.plannedPrincipal)}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
                <p className="text-[10.5px] text-slate-600">Interés de la cuota</p>
                <p className="mt-1 font-semibold tabular-nums text-slate-950">
                  {money(detailRow.plannedInterest)}
                </p>
              </div>
              <div className="rounded-lg border border-[#eeddbe] bg-[#fbf3e5] p-3">
                <p className="text-[10.5px] text-[#8f6a2e]">Total a pagar este mes</p>
                <p className="mt-1 font-bold tabular-nums text-[#94651f]">
                  {money(detailRow.plannedPayment)}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
                <p className="text-[10.5px] text-slate-600">Capital pagado</p>
                <p className="mt-1 font-semibold tabular-nums text-slate-950">
                  {money(detailRow.paidPrincipal)}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
                <p className="text-[10.5px] text-slate-600">Interés pagado</p>
                <p className="mt-1 font-semibold tabular-nums text-slate-950">
                  {money(detailRow.paidInterest)}
                </p>
              </div>
              <div className="rounded-lg border border-[#cfe6da] bg-[#f2f9f5] p-3">
                <p className="text-[10.5px] text-[#3f6b58]">Saldo de capital restante</p>
                <p className="mt-1 font-semibold tabular-nums text-[#1b6b4a]">
                  {money(detailRow.closingPrincipal)}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
                <p className="text-[10.5px] text-slate-600">Pagado en esta cuota</p>
                <p className="mt-1 font-semibold tabular-nums text-slate-950">
                  {money(detailRow.paidPayment)}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
                <p className="text-[10.5px] text-slate-600">Pendiente en esta cuota</p>
                <p className="mt-1 font-semibold tabular-nums text-amber-700">
                  {money(detailRow.pendingPayment)}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
                <p className="text-[10.5px] text-slate-600">Capital pendiente del crédito</p>
                <p className="mt-1 font-semibold tabular-nums text-slate-950">
                  {money(detailRow.loanPrincipalOutstanding)}
                </p>
              </div>
            </div>
          </div>
        </Modal>
      ) : null}

      {loanModalId ? (
        <LoanScheduleModal loanId={loanModalId} onClose={() => setLoanModalId(null)} />
      ) : null}
    </div>
  )
}

/* ======================================================================== */
/* 3. Gerencia y Desembolso                                                 */
/* ======================================================================== */

function ManagementTab() {
  const query = useManagementApplications()
  const [detailId, setDetailId] = useState<string | null>(null)
  const [waNotice, setWaNotice] = useState<{ tone: 'success' | 'warning'; text: string } | null>(null)

  const enRevision = query.data?.enRevision ?? []
  const aprobadas = query.data?.aprobadas ?? []
  const desembolsadas = query.data?.desembolsadas ?? []

  function sendRowWhatsApp(row: CreditAdminApplication) {
    const message = buildCreditApprovedWhatsAppMessage({
      memberName: row.member.name,
      productName: row.product.name,
      amount: row.recommendedAmount ?? row.amountRequested,
      termMonths: row.termMonths,
      modality: row.modalidadPago,
    })
    const result = sendWhatsAppMessage({
      phone: row.memberPhone,
      message,
      memberName: row.member.name,
      onIssue: (issue) => setWaNotice({ tone: 'warning', text: issue.message }),
    })
    if (result.status === 'opened') {
      setWaNotice({ tone: 'success', text: `Se abrió WhatsApp con el mensaje para ${row.member.name}.` })
    }
  }

  function buildColumns(onOpen: (row: CreditAdminApplication) => void): Array<Column<CreditAdminApplication>> {
    return [
      {
        key: 'code',
        header: 'Solicitud',
        cell: (row) => (
          <div>
            <p className="font-mono text-[11px] font-semibold">{row.applicationCode}</p>
            <p className="text-[11px] text-[var(--muted-foreground)]">{row.product.name}</p>
          </div>
        ),
      },
      {
        key: 'member',
        header: 'Socio',
        cell: (row) => (
          <div>
            <p className="font-medium">{row.member.name}</p>
            <p className="text-[11px] text-[var(--muted-foreground)]">
              {row.member.memberCode}
              {row.memberPhone ? ` · ${row.memberPhone}` : ' · Sin teléfono'}
            </p>
          </div>
        ),
      },
      {
        key: 'amount',
        header: 'Monto aprobado',
        cell: (row) => (
          <div className="text-right">
            <p className="font-semibold tabular-nums">
              {money(row.recommendedAmount ?? row.amountRequested)}
            </p>
            {row.recommendedAmount && row.recommendedAmount !== row.amountRequested ? (
              <p className="text-[11px] text-[var(--muted-foreground)]">
                Solicitado: {money(row.amountRequested)}
              </p>
            ) : null}
          </div>
        ),
        className: 'text-right',
        headerClassName: 'text-right',
      },
      {
        key: 'term',
        header: 'Plazo / Modalidad',
        cell: (row) => (
          <div>
            <span>{row.termMonths} meses</span>
            <p className="text-[11px] text-[var(--muted-foreground)]">
              {modalityLabel(row.modalidadPago)}
            </p>
          </div>
        ),
      },
      {
        key: 'status',
        header: 'Estado',
        cell: (row) => <Badge tone={statusTone(row.status)}>{statusLabel(row.status)}</Badge>,
      },
      {
        key: 'action',
        header: '',
        cell: (row) => {
          const canWa = ['aprobada_gerencia', 'desembolsado'].includes(row.status)
          return (
            <div className="flex flex-wrap justify-end gap-1.5">
              {canWa ? (
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<MessageCircle size={13} />}
                  onClick={(event) => {
                    event.stopPropagation()
                    sendRowWhatsApp(row)
                  }}
                >
                  WhatsApp
                </Button>
              ) : null}
              <Button size="sm" variant="secondary" onClick={() => onOpen(row)}>
                {row.status === 'en_revision_gerencia'
                  ? 'Revisar'
                  : row.status === 'aprobada_gerencia'
                    ? 'Desembolsar'
                    : 'Ver'}
              </Button>
            </div>
          )
        },
        className: 'text-right',
        headerClassName: 'text-right',
      },
    ]
  }

  return (
    <div className="space-y-4">
      <Alert tone="info">
        Esta pestaña es exclusiva de <strong>Gerencia y Contabilidad/Desembolso</strong>. Solo muestra
        solicitudes remitidas por el Comité (<strong>EN_REVISION_GERENCIA</strong>), aprobadas por Gerencia
        (<strong>APROBADA_GERENCIA</strong>) y desembolsadas (<strong>DESEMBOLSADO</strong>). No permite saltar
        la etapa del Comité.
      </Alert>

      {waNotice ? (
        <Alert tone={waNotice.tone === 'success' ? 'success' : 'warning'}>{waNotice.text}</Alert>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="En revisión de Gerencia"
          value={number(enRevision.length)}
          tone="blue"
          icon={<Clock size={15} />}
          hint="Aprobadas por Comité, pendientes de Gerencia"
        />
        <StatCard
          label="Aprobadas por Gerencia"
          value={number(aprobadas.length)}
          tone="green"
          icon={<BadgeCheck size={15} />}
          hint="Listas para registrar contabilidad y desembolsar"
        />
        <StatCard
          label="Desembolsadas"
          value={number(desembolsadas.length)}
          tone="violet"
          icon={<HandCoins size={15} />}
          hint="Créditos con cronograma y comprobante"
        />
      </div>

      {query.isError ? (
        <ErrorState message={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : query.isPending ? (
        <Card>
          <LoadingState label="Cargando bandeja de Gerencia…" />
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader
              title="En revisión de Gerencia"
              description="Solicitudes aprobadas por el Comité. Gerencia puede aprobar con criterio propio o rechazar con motivo obligatorio."
              icon={<ShieldCheck size={16} />}
              actions={<Badge tone="blue">{enRevision.length}</Badge>}
            />
            <DataTable
              columns={buildColumns((row) => setDetailId(row.id))}
              rows={enRevision}
              rowKey={(row) => row.id}
              emptyTitle="Sin solicitudes en revisión de Gerencia"
              emptyDescription="Las solicitudes aprobadas por el Comité aparecerán aquí para la decisión de Gerencia."
            />
          </Card>

          <Card>
            <CardHeader
              title="Aprobadas por Gerencia · pendientes de desembolso"
              description="Ya cuentan con aprobación de Gerencia. Contabilidad/Tesorería registra el desembolso, el cronograma y el comprobante."
              icon={<Wallet size={16} />}
              actions={<Badge tone="green">{aprobadas.length}</Badge>}
            />
            <DataTable
              columns={buildColumns((row) => setDetailId(row.id))}
              rows={aprobadas}
              rowKey={(row) => row.id}
              emptyTitle="Sin créditos aprobados pendientes de desembolso"
              emptyDescription="Cuando Gerencia apruebe una solicitud aparecerá aquí para registrar contabilidad y desembolsar."
            />
          </Card>

          <Card>
            <CardHeader
              title="Desembolsados"
              description="Créditos desembolsados con cronograma de cuotas generado según la modalidad de pago."
              icon={<Receipt size={16} />}
              actions={<Badge tone="gray">{desembolsadas.length}</Badge>}
            />
            <DataTable
              columns={buildColumns((row) => setDetailId(row.id))}
              rows={desembolsadas}
              rowKey={(row) => row.id}
              emptyTitle="Sin créditos desembolsados"
              emptyDescription="Los desembolsos registrados quedarán aquí con su resumen y cronograma."
            />
          </Card>
        </>
      )}

      {detailId ? (
        <ApplicationDetailModal
          applicationId={detailId}
          mode="gerencia"
          onClose={() => setDetailId(null)}
        />
      ) : null}
    </div>
  )
}

/* ======================================================================== */
/* Detalle de solicitud (acciones separadas por pestaña/modo)               */
/* ======================================================================== */

type ActionPanel = 'committee-approve' | 'committee-reject' | 'management-approve' | 'management-reject' | 'disburse' | null

function ApplicationDetailModal({
  applicationId,
  mode,
  onClose,
}: {
  applicationId: string
  mode: DetailMode
  onClose: () => void
}) {
  const detail = useCreditApplication(applicationId)
  const canCommittee = useAuthStore((state) => state.can('loans.committee_approve'))
  const canManagementReview = useAuthStore((state) => state.can('loans.presidency_approve'))
  const canDisburse = useAuthStore((state) => state.can('loans.disburse'))

  const committeeReview = useCommitteeReview()
  const managementReview = useManagementReview()
  const disbursement = useCreditApplicationAction(applicationId)

  const [panel, setPanel] = useState<ActionPanel>(null)
  const [feedback, setFeedback] = useState('')
  const [waNotice, setWaNotice] = useState<{ tone: 'success' | 'warning'; text: string } | null>(null)
  const [loanModalOpen, setLoanModalOpen] = useState(false)

  const application = detail.data ?? null
  const loanId = application?.loan?.id ?? null
  const loanDetail = useCreditLoan(loanId)

  if (detail.isPending) {
    return (
      <Modal open onClose={onClose} title="Solicitud de crédito" size="xl">
        <LoadingState label="Cargando solicitud…" />
      </Modal>
    )
  }
  if (detail.isError) {
    return (
      <Modal open onClose={onClose} title="Solicitud de crédito" size="xl">
        <ErrorState message={getErrorMessage(detail.error)} onRetry={() => detail.refetch()} />
      </Modal>
    )
  }
  if (!application) return null

  const isPendingCommittee =
    mode === 'comite' && application.status === 'recibida_comite' && canCommittee
  const isPendingManagement =
    mode === 'gerencia' &&
    application.status === 'en_revision_gerencia' &&
    canManagementReview
  const canDisburseNow =
    mode === 'gerencia' && application.status === 'aprobada_gerencia' && canDisburse
  const showWhatsApp =
    mode === 'gerencia' && ['aprobada_gerencia', 'desembolsado'].includes(application.status)
  const showLoan = mode === 'gerencia' && Boolean(application.loan)

  const mutationError =
    committeeReview.error ?? managementReview.error ?? disbursement.error ?? null
  const mutationPending =
    committeeReview.isPending || managementReview.isPending || disbursement.isPending

  function sendWhatsApp() {
    if (!application) return
    setWaNotice(null)
    const message = buildCreditApprovedWhatsAppMessage({
      memberName: application.member.name,
      productName: application.product.name,
      amount: application.recommendedAmount ?? application.amountRequested,
      termMonths: application.termMonths,
      modality: application.modalidadPago,
    })
    const result = sendWhatsAppMessage({
      phone: application.memberPhone,
      message,
      memberName: application.member.name,
      onIssue: (issue) => setWaNotice({ tone: 'warning', text: issue.message }),
    })
    if (result.status === 'opened') {
      setWaNotice({
        tone: 'success',
        text: `Se abrió WhatsApp con el mensaje de aprobación para ${application.member.name}.`,
      })
    }
  }

  function submitCommittee(decision: 'approve' | 'reject', observation: string, amountApproved?: string) {
    committeeReview.mutate(
      {
        applicationId,
        input: {
          decision,
          observation: observation.trim(),
          amountApproved: decision === 'approve' && amountApproved?.trim() ? amountApproved.trim() : undefined,
        },
      },
      {
        onSuccess: () => {
          setPanel(null)
          setFeedback(
            decision === 'approve'
              ? 'Solicitud aprobada en Comité y remitida a Gerencia (EN_REVISION_GERENCIA).'
              : 'Solicitud rechazada en Comité con el motivo registrado (RECHAZADA_COMITE).',
          )
        },
      },
    )
  }

  function submitManagement(decision: 'approve' | 'reject', observation: string, amountApproved?: string) {
    managementReview.mutate(
      {
        applicationId,
        input: {
          decision,
          observation: observation.trim(),
          amountApproved: decision === 'approve' && amountApproved?.trim() ? amountApproved.trim() : undefined,
        },
      },
      {
        onSuccess: () => {
          setPanel(null)
          setFeedback(
            decision === 'approve'
              ? 'Solicitud aprobada por Gerencia (APROBADA_GERENCIA). Ya puede desembolsarse y notificarse por WhatsApp.'
              : 'Solicitud rechazada por Gerencia con el motivo registrado (RECHAZADA_GERENCIA).',
          )
        },
      },
    )
  }

  function submitDisbursement(input: {
    disbursementDate: string
    method: string
    destinationMasked?: string
  }) {
    disbursement.mutate(
      { type: 'disburse', input },
      {
        onSuccess: () => {
          setPanel(null)
          setFeedback('Desembolso registrado (DESEMBOLSADO): cronograma generado y comprobante contable emitido.')
        },
      },
    )
  }

  const checklistComplete = application.checklist.every((item) => item.complete)

  return (
    <>
      <Modal
        open
        onClose={onClose}
        title={`${application.applicationCode} · ${statusLabel(application.status)}`}
        description={`${application.member.name} · ${application.member.memberCode} · ${application.product.name}`}
        size="xl"
      >
        <div className="space-y-4">
          {feedback ? <Alert tone="success">{feedback}</Alert> : null}
          {mutationError ? <Alert tone="error">{getErrorMessage(mutationError)}</Alert> : null}
          {waNotice ? (
            <Alert tone={waNotice.tone === 'success' ? 'success' : 'warning'}>{waNotice.text}</Alert>
          ) : null}

          <div className="grid grid-cols-2 gap-2 text-[11.5px] sm:grid-cols-4">
            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
              <p className="text-[10.5px] text-[var(--muted-foreground)]">Monto solicitado</p>
              <p className="mt-1 font-semibold tabular-nums">{money(application.amountRequested)}</p>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
              <p className="text-[10.5px] text-[var(--muted-foreground)]">Monto aprobado / recomendado</p>
              <p className="mt-1 font-semibold tabular-nums">{money(application.recommendedAmount)}</p>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
              <p className="text-[10.5px] text-[var(--muted-foreground)]">Plazo</p>
              <p className="mt-1 font-semibold">{application.termMonths} meses</p>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
              <p className="text-[10.5px] text-[var(--muted-foreground)]">Modalidad de pago</p>
              <p className="mt-1">
                <span className={contextBadgeClass(application.modalidadPago)}>
                  {creditModalityLabel(application.modalidadPago)}
                </span>
              </p>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
              <p className="text-[10.5px] text-[var(--muted-foreground)]">Estado</p>
              <div className="mt-1">
                <Badge tone={statusTone(application.status)}>{statusLabel(application.status)}</Badge>
              </div>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
              <p className="text-[10.5px] text-[var(--muted-foreground)]">Teléfono del socio</p>
              <p className="mt-1 font-semibold">{application.memberPhone ?? 'Sin teléfono registrado'}</p>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
              <p className="text-[10.5px] text-[var(--muted-foreground)]">Recibida / creada</p>
              <p className="mt-1 font-semibold">{dateTime(application.submittedAt ?? application.createdAt)}</p>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
              <p className="text-[10.5px] text-[var(--muted-foreground)]">Producto</p>
              <p className="mt-1 font-semibold">{application.product.name}</p>
            </div>
          </div>

          <div className="rounded-lg border border-[var(--border)] bg-white p-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
              Motivo o destino
            </p>
            <p className="mt-1 text-xs leading-relaxed">{application.purpose}</p>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-white p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
                Checklist documental obligatorio
              </p>
              <Badge tone={checklistComplete ? 'green' : 'amber'}>
                {checklistComplete
                  ? 'Completo'
                  : `${application.checklist.filter((item) => item.complete).length}/3 registrados`}
              </Badge>
            </div>
            <div className="space-y-1.5">
              {application.checklist.map((item) => (
                <div
                  key={item.type}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[#fafbfa] px-2.5 py-2 text-xs"
                >
                  <div className="flex min-w-0 items-start gap-2">
                    {item.complete ? (
                      <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[var(--primary)]" />
                    ) : (
                      <XCircle size={15} className="mt-0.5 shrink-0 text-[#b7791f]" />
                    )}
                    <div>
                      <p className="font-semibold">{item.label}</p>
                      {item.document ? (
                        <p className="text-[10.5px] text-[var(--muted-foreground)]">
                          {item.document.fileId ? 'Archivo adjunto' : 'Registro documental'}
                          {item.document.reference ? ` · Ref. ${item.document.reference}` : ''}
                          {item.document.registeredAt
                            ? ` · ${dateTime(item.document.registeredAt)}`
                            : ''}
                        </p>
                      ) : (
                        <p className="text-[10.5px] text-[var(--muted-foreground)]">
                          Pendiente de cargar o registrar.
                        </p>
                      )}
                    </div>
                  </div>
                  {item.document?.fileId ? (
                    <Badge tone="blue">
                      <Paperclip size={11} className="mr-1" /> PDF/imagen
                    </Badge>
                  ) : null}
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-[var(--border)] bg-white p-3">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
                Dictamen y decisiones (auditoría por etapa)
              </p>
              {application.decisions.length === 0 ? (
                <p className="text-xs text-[var(--muted-foreground)]">Sin decisiones registradas.</p>
              ) : (
                <div className="space-y-2">
                  {application.decisions.map((decision) => (
                    <div
                      key={decision.id}
                      className="rounded-lg border border-[var(--border)] bg-[#fafbfa] px-3 py-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold">
                          {decisionStageLabel(decision.stage)} ·{' '}
                          <Badge tone={decisionTone(decision.decision)}>
                            {decisionResultLabel(decision.decision)}
                          </Badge>
                        </span>
                        <span className="text-[10.5px] text-[var(--muted-foreground)]">
                          {decision.decidedAt ? dateTime(decision.decidedAt) : '—'}
                        </span>
                      </div>
                      {decision.amountApproved ? (
                        <p className="mt-1 text-[11px] tabular-nums">
                          Monto: <strong>{money(decision.amountApproved)}</strong>
                        </p>
                      ) : null}
                      <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">
                        {decision.actorName ?? 'Usuario'} · Rol: {decision.actorRole ?? '—'}
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed">{decision.reason}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-white p-3">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
                Historial de estados
              </p>
              {application.events.length === 0 ? (
                <p className="text-xs text-[var(--muted-foreground)]">Sin eventos registrados.</p>
              ) : (
                <div className="space-y-1.5">
                  {application.events.map((event) => (
                    <div key={event.id} className="rounded bg-[var(--muted)] px-2.5 py-1.5 text-[11px]">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span>
                          {statusLabel(event.fromStatus)} → <b>{statusLabel(event.toStatus)}</b> ·{' '}
                          {event.action}
                        </span>
                        <span className="text-[10.5px] text-[var(--muted-foreground)]">
                          {dateTime(event.occurredAt)}
                        </span>
                      </div>
                      <p className="text-[10.5px] text-[var(--muted-foreground)]">
                        {event.actorName ?? 'Sistema'}
                        {event.actorRole ? ` · ${event.actorRole}` : ''}
                      </p>
                      {event.note ? <p className="mt-0.5 text-[10.5px]">{event.note}</p> : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {showLoan ? (
            <div className="rounded-xl border border-[var(--border)] bg-white p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
                    Resumen del crédito desembolsado
                  </p>
                  <p className="text-[11px] text-[var(--muted-foreground)]">
                    {application.loan?.loanNumber} · {modalityLabel(application.loan?.modalidadPago)}
                  </p>
                </div>
                <Button size="sm" variant="secondary" icon={<Receipt size={13} />} onClick={() => setLoanModalOpen(true)}>
                  Ver cronograma
                </Button>
              </div>
              {loanDetail.data ? (
                <LoanSummaryCards loan={loanDetail.data} />
              ) : (
                <SummaryFromList loan={application.loan ?? null} />
              )}
            </div>
          ) : null}

          {(isPendingCommittee || isPendingManagement) && !panel ? (
            <div className="flex flex-wrap gap-2">
              {isPendingCommittee ? (
                <>
                  <Button icon={<ShieldCheck size={14} />} onClick={() => setPanel('committee-approve')}>
                    Aprobar y remitir a Gerencia
                  </Button>
                  <Button
                    variant="danger"
                    icon={<XCircle size={14} />}
                    onClick={() => setPanel('committee-reject')}
                  >
                    Rechazar en Comité
                  </Button>
                </>
              ) : null}
              {isPendingManagement ? (
                <>
                  <Button icon={<BadgeCheck size={14} />} onClick={() => setPanel('management-approve')}>
                    Aprobar en Gerencia
                  </Button>
                  <Button
                    variant="danger"
                    icon={<XCircle size={14} />}
                    onClick={() => setPanel('management-reject')}
                  >
                    Rechazar en Gerencia
                  </Button>
                </>
              ) : null}
            </div>
          ) : null}

          {canDisburseNow && !panel ? (
            <div className="flex flex-wrap gap-2">
              <Button icon={<HandCoins size={14} />} onClick={() => setPanel('disburse')}>
                Registrar contabilidad y desembolsar
              </Button>
            </div>
          ) : null}

          {showWhatsApp ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" icon={<MessageCircle size={14} />} onClick={sendWhatsApp}>
                Enviar WhatsApp al socio
              </Button>
              <span className="text-[11px] text-[var(--muted-foreground)]">
                Deep-link gratuito wa.me con la plantilla de aprobación de Gerencia.
              </span>
            </div>
          ) : null}

          {panel === 'committee-approve' ? (
            <ReviewActionForm
              title="Aprobación en Comité (Nivel 1)"
              description="La solicitud pasará a EN_REVISION_GERENCIA. Se guardará el usuario, su rol, la fecha y la observación."
              confirmLabel="Aprobar y remitir a Gerencia"
              decision="approve"
              suggestedAmount={application.amountRequested}
              loading={mutationPending}
              defaultObservation="Aprobado en Comité y remitido a Gerencia."
              onCancel={() => setPanel(null)}
              onSubmit={(observation, amountApproved) =>
                submitCommittee('approve', observation, amountApproved)
              }
            />
          ) : null}

          {panel === 'committee-reject' ? (
            <ReviewActionForm
              title="Rechazo en Comité (Nivel 1)"
              description="La solicitud pasará a RECHAZADA_COMITE. El motivo es obligatorio y queda en la auditoría."
              confirmLabel="Rechazar en Comité"
              decision="reject"
              tone="danger"
              loading={mutationPending}
              onCancel={() => setPanel(null)}
              onSubmit={(observation) => submitCommittee('reject', observation)}
            />
          ) : null}

          {panel === 'management-approve' ? (
            <ReviewActionForm
              title="Aprobación de Gerencia"
              description="La solicitud pasará a APROBADA_GERENCIA. Gerencia aprueba con criterio propio y queda registrado usuario, rol, fecha y observación."
              confirmLabel="Aprobar en Gerencia"
              decision="approve"
              suggestedAmount={application.recommendedAmount ?? application.amountRequested}
              loading={mutationPending}
              defaultObservation="Aprobado por Gerencia."
              onCancel={() => setPanel(null)}
              onSubmit={(observation, amountApproved) =>
                submitManagement('approve', observation, amountApproved)
              }
            />
          ) : null}

          {panel === 'management-reject' ? (
            <ReviewActionForm
              title="Rechazo de Gerencia"
              description="La solicitud pasará a RECHAZADA_GERENCIA. El motivo es obligatorio y queda en la auditoría."
              confirmLabel="Rechazar en Gerencia"
              decision="reject"
              tone="danger"
              loading={mutationPending}
              onCancel={() => setPanel(null)}
              onSubmit={(observation) => submitManagement('reject', observation)}
            />
          ) : null}

          {panel === 'disburse' ? (
            <DisburseActionForm
              modality={application.modalidadPago}
              amountApproved={application.recommendedAmount ?? application.amountRequested}
              loading={mutationPending}
              onCancel={() => setPanel(null)}
              onSubmit={submitDisbursement}
            />
          ) : null}
        </div>
      </Modal>

      {loanModalOpen && loanId ? (
        <LoanScheduleModal loanId={loanId} onClose={() => setLoanModalOpen(false)} />
      ) : null}
    </>
  )
}

function LoanSummaryCards({ loan }: { loan: LoanDetail }) {
  const totalPaid =
    loan.summary.totalPaid ??
    money(Number(loan.summary.paidPrincipal) + Number(loan.summary.paidInterest))
  return (
    <div className="space-y-2 text-[11.5px]">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <SummaryTile label="Total prestado" value={money(loan.principalOriginal)} />
        <SummaryTile
          label="Total intereses proyectados"
          value={money(loan.summary.totalInterest)}
          tone="green"
        />
        <SummaryTile
          label="Total ya pagado (capital + interés)"
          value={money(totalPaid)}
          tone="green"
        />
        <SummaryTile
          label="Saldo restante pendiente"
          value={money(loan.summary.remainingPayable ?? loan.totalOutstanding)}
          tone="amber"
        />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <SummaryTile label="Capital pendiente" value={money(loan.principalOutstanding)} />
        <SummaryTile
          label="Interés pendiente proyectado"
          value={money(loan.summary.remainingInterest)}
        />
        <SummaryTile
          label="Cuotas pagadas"
          value={`${loan.summary.paidInstallments}/${loan.summary.installments}`}
        />
        <SummaryTile
          label="Cuotas vencidas"
          value={number(loan.summary.overdueInstallments)}
          tone={loan.summary.overdueInstallments > 0 ? 'red' : 'green'}
        />
      </div>
    </div>
  )
}

function SummaryFromList({ loan }: { loan: CreditLoanSummary | null }) {
  if (!loan) return null
  const paidTotal =
    loan.totalPaid ??
    money(Number(loan.paidPrincipal ?? 0) + Number(loan.paidInterest ?? 0))
  return (
    <div className="grid grid-cols-2 gap-2 text-[11.5px] sm:grid-cols-3 lg:grid-cols-6">
      <SummaryTile label="Total prestado" value={money(loan.principalOriginal)} />
      <SummaryTile label="Capital pagado" value={money(loan.paidPrincipal ?? '0.00')} />
      <SummaryTile label="Interés pagado" value={money(loan.paidInterest ?? '0.00')} />
      <SummaryTile label="Total pagado" value={money(paidTotal)} tone="green" />
      <SummaryTile label="Saldo pendiente" value={money(loan.totalOutstanding)} tone="amber" />
      <SummaryTile
        label="Cuotas pagadas"
        value={`${loan.paidInstallments ?? 0}/${loan.installments ?? 0}`}
      />
    </div>
  )
}

function SummaryTile({
  label,
  value,
  tone = 'default',
}: {
  label: string
  value: string
  tone?: 'default' | 'amber' | 'green' | 'red'
}) {
  const base = 'rounded-lg border p-3'
  const styles: Record<'default' | 'amber' | 'green' | 'red', string> = {
    default: 'border-[var(--border)] bg-[#fafbfa]',
    amber: 'border-[#eeddbe] bg-[#fbf3e5]',
    green: 'border-[#cfe6da] bg-[#f2f9f5]',
    red: 'border-[#f0d2d1] bg-[#fbeceb]',
  }
  return (
    <div className={`${base} ${styles[tone]}`}>
      <p className="text-[10.5px] text-[var(--muted-foreground)]">{label}</p>
      <p className="mt-1 font-semibold tabular-nums">{value}</p>
    </div>
  )
}

function ReviewActionForm({
  title,
  description,
  confirmLabel,
  decision,
  tone = 'primary',
  suggestedAmount,
  defaultObservation,
  loading,
  onCancel,
  onSubmit,
}: {
  title: string
  description: string
  confirmLabel: string
  decision: 'approve' | 'reject'
  tone?: 'primary' | 'danger'
  suggestedAmount?: string
  defaultObservation?: string
  loading: boolean
  onCancel: () => void
  onSubmit: (observation: string, amountApproved?: string) => void
}) {
  const [observation, setObservation] = useState(defaultObservation ?? '')
  const [amount, setAmount] = useState(suggestedAmount ?? '')
  const [error, setError] = useState('')

  function submit() {
    setError('')
    if (decision === 'reject' && observation.trim().length < 3) {
      setError('Para rechazar debes registrar el motivo (mínimo 3 caracteres).')
      return
    }
    if (decision === 'approve' && !/^\d+(\.\d{1,2})?$/.test(amount.trim())) {
      setError('Ingresa un monto aprobado válido (hasta dos decimales).')
      return
    }
    onSubmit(observation, decision === 'approve' ? amount.trim() : undefined)
  }

  return (
    <div className="rounded-lg border border-[var(--border)] bg-white p-3">
      <p className="text-xs font-semibold">{title}</p>
      <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">{description}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {decision === 'approve' ? (
          <Field label="Monto aprobado (USD)" required>
            <Input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" />
          </Field>
        ) : null}
        <Field
          label={decision === 'approve' ? 'Observación' : 'Motivo del rechazo'}
          required={decision === 'reject'}
          className={decision === 'approve' ? undefined : 'sm:col-span-2'}
        >
          <Textarea
            rows={2}
            value={observation}
            onChange={(event) => setObservation(event.target.value)}
            placeholder={
              decision === 'reject'
                ? 'Describe el motivo del rechazo (obligatorio)…'
                : 'Observación de la revisión…'
            }
          />
        </Field>
      </div>
      {error ? <p className="mt-2 text-[11px] font-medium text-[var(--destructive)]">{error}</p> : null}
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <Button size="sm" variant="secondary" onClick={onCancel} disabled={loading}>
          Cancelar
        </Button>
        <Button size="sm" variant={tone} loading={loading} onClick={submit}>
          {confirmLabel}
        </Button>
      </div>
    </div>
  )
}

function DisburseActionForm({
  modality,
  amountApproved,
  loading,
  onCancel,
  onSubmit,
}: {
  modality: string
  amountApproved: string
  loading: boolean
  onCancel: () => void
  onSubmit: (input: { disbursementDate: string; method: string; destinationMasked?: string }) => void
}) {
  const [disbursementDate, setDisbursementDate] = useState(todayIso())
  const [method, setMethod] = useState('cash')
  const [destinationMasked, setDestinationMasked] = useState('')
  const [error, setError] = useState('')

  function submit() {
    setError('')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(disbursementDate)) {
      setError('Selecciona una fecha de desembolso válida.')
      return
    }
    onSubmit({
      disbursementDate,
      method,
      destinationMasked: destinationMasked.trim() || undefined,
    })
  }

  return (
    <div className="rounded-lg border border-[var(--border)] bg-white p-3">
      <p className="text-xs font-semibold">Registrar contabilidad y desembolso</p>
      <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">
        Se registrará el egreso contable (débito cartera / crédito caja), el comprobante de desembolso y el
        cronograma de cuotas por <strong>{money(amountApproved)}</strong> según la modalidad{' '}
        <strong>{modalityLabel(modality)}</strong>
        {modality === 'SOLO_INTERES'
          ? ' (cuotas mensuales solo de interés y capital en la última cuota).'
          : ' (cada cuota incluye abono a capital + interés).'}
      </p>
      <FormGrid cols={3}>
        <Field label="Fecha de desembolso" required>
          <Input
            type="date"
            value={disbursementDate}
            onChange={(event) => setDisbursementDate(event.target.value)}
          />
        </Field>
        <Field label="Método de desembolso" required>
          <Select value={method} onChange={(event) => setMethod(event.target.value)}>
            <option value="cash">Efectivo</option>
            <option value="bank_transfer">Transferencia bancaria</option>
            <option value="bank_deposit">Depósito bancario</option>
            <option value="check">Cheque</option>
            <option value="other">Otro</option>
          </Select>
        </Field>
        <Field label="Referencia / destino" hint="Opcional. Ej. **** 4821 o N° de transferencia.">
          <Input
            value={destinationMasked}
            onChange={(event) => setDestinationMasked(event.target.value)}
            placeholder="Opcional"
          />
        </Field>
      </FormGrid>
      {error ? <p className="mt-2 text-[11px] font-medium text-[var(--destructive)]">{error}</p> : null}
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <Button size="sm" variant="secondary" onClick={onCancel} disabled={loading}>
          Cancelar
        </Button>
        <Button size="sm" icon={<HandCoins size={14} />} loading={loading} onClick={submit}>
          Registrar y desembolsar
        </Button>
      </div>
    </div>
  )
}

function LoanScheduleModal({ loanId, onClose }: { loanId: string; onClose: () => void }) {
  const loan = useCreditLoan(loanId)
  const schedule = useLoanSchedule(loanId)

  const termMonths = loan.data?.termMonths ?? schedule.data?.data.length ?? 0
  const scheduleRows = schedule.data?.data ?? []

  return (
    <Modal
      open
      onClose={onClose}
      title={loan.data ? `${loan.data.loanNumber} · ${statusLabel(loan.data.status)}` : 'Crédito'}
      description={
        loan.data
          ? `${loan.data.member.name} · ${loan.data.member.memberCode} · ${creditRateLabel(loan.data.modalidadPago, loan.data.tasaInteresAplicada)}`
          : undefined
      }
      size="xl"
    >
      {loan.isPending ? (
        <LoadingState label="Cargando crédito…" />
      ) : loan.isError ? (
        <ErrorState message={getErrorMessage(loan.error)} onRetry={() => loan.refetch()} />
      ) : loan.data ? (
        <div className="space-y-4">
          <LoanSummaryCards loan={loan.data} />

          <div className="grid gap-2 text-[11.5px] sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
              <p className="text-[10.5px] text-[var(--muted-foreground)]">Socio</p>
              <p className="mt-1 font-semibold">{loan.data.member.name}</p>
              <p className="text-[10.5px] text-[var(--muted-foreground)]">
                {loan.data.member.memberCode}
              </p>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
              <p className="text-[10.5px] text-[var(--muted-foreground)]">Modalidad</p>
              <p className="mt-1 font-semibold">{modalityLabel(loan.data.modalidadPago)}</p>
              <p className="text-[10.5px] text-[var(--muted-foreground)]">
                {loan.data.termMonths} meses
              </p>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
              <p className="text-[10.5px] text-[var(--muted-foreground)]">Desembolsado el</p>
              <p className="mt-1 font-semibold">{dateOnly(loan.data.disbursedOn)}</p>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
              <p className="text-[10.5px] text-[var(--muted-foreground)]">Vencimiento</p>
              <p className="mt-1 font-semibold">{dateOnly(loan.data.maturityOn)}</p>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
              <p className="text-[10.5px] text-[var(--muted-foreground)]">Tasa / Método</p>
              <p className="mt-1 font-semibold">
                {ratePercent(loan.data.tasaInteresAplicada)} mensual ·{' '}
                {statusLabel(loan.data.amortizationMethod)}
              </p>
            </div>
          </div>

          {loan.data.disbursement ? (
            <div className="rounded-xl border border-[var(--border)] bg-white p-3">
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
                <Receipt size={13} /> Comprobante de desembolso
              </p>
              <div className="grid grid-cols-2 gap-2 text-[11.5px] sm:grid-cols-4">
                <div>
                  <p className="text-[10.5px] text-[var(--muted-foreground)]">Referencia</p>
                  <p className="mt-0.5 font-semibold">{loan.data.disbursement.reference ?? '—'}</p>
                </div>
                <div>
                  <p className="text-[10.5px] text-[var(--muted-foreground)]">Asiento contable</p>
                  <p className="mt-0.5 font-semibold">
                    {loan.data.disbursement.entryNumber ?? '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] text-[var(--muted-foreground)]">Monto</p>
                  <p className="mt-0.5 font-semibold tabular-nums">
                    {money(loan.data.disbursement.amount)}
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] text-[var(--muted-foreground)]">Fecha / Método</p>
                  <p className="mt-0.5 font-semibold">
                    {dateOnly(loan.data.disbursement.executedAt)} ·{' '}
                    {statusLabel(loan.data.disbursement.method)}
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          <div className="rounded-xl border border-[var(--border)] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-700">
                Cronograma de pagos
              </p>
              <span className="text-[11px] text-slate-600">
                Socio: {loan.data.member.name} · Tasa: {ratePercent(loan.data.tasaInteresAplicada)} mensual ·{' '}
                {modalityLabel(loan.data.modalidadPago)}
              </span>
            </div>

            {schedule.isPending ? (
              <LoadingState label="Cargando cronograma…" />
            ) : schedule.isError ? (
              <ErrorState
                message={getErrorMessage(schedule.error)}
                onRetry={() => schedule.refetch()}
              />
            ) : scheduleRows.length === 0 ? (
              <EmptyState
                title="Sin cuotas registradas"
                description="El cronograma se genera al registrar el desembolso."
              />
            ) : (
              <>
                <div className="hidden p-4 md:block">
                  <div className="overflow-hidden rounded-lg border border-[var(--border)]">
                    <Table className="table-fixed">
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="w-[8%]">#</TableHead>
                          <TableHead className="w-[17%]">Fecha</TableHead>
                          <TableHead className="w-[14%] text-right">Capital</TableHead>
                          <TableHead className="w-[13%] text-right">Interés</TableHead>
                          <TableHead className="w-[14%] text-right">Cuota</TableHead>
                          <TableHead className="w-[16%] text-right">Saldo</TableHead>
                          <TableHead className="w-[18%]">Estado</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {scheduleRows.map((row) => (
                          <TableRow key={row.id}>
                            <TableCell className="font-semibold text-slate-950">
                              {row.installmentNo}/{termMonths}
                            </TableCell>
                            <TableCell className="text-[11.5px] text-slate-800">
                              {dateOnly(row.dueOn)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums text-slate-950">
                              {money(row.plannedPrincipal)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums text-slate-950">
                              {money(row.plannedInterest)}
                            </TableCell>
                            <TableCell className="text-right font-semibold tabular-nums text-slate-950">
                              {money(row.plannedPayment)}
                            </TableCell>
                            <TableCell className="text-right font-semibold tabular-nums text-[var(--green-dark)]">
                              {money(row.closingPrincipal)}
                            </TableCell>
                            <TableCell>
                              <Badge tone={installmentStatusTone(row.status)}>
                                {installmentStatusLabel(row.status)}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>

                <div className="space-y-2 p-4 md:hidden">
                  {scheduleRows.map((row) => (
                    <div
                      key={row.id}
                      className="rounded-lg border border-[var(--border)] bg-white p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-slate-950">
                          Cuota {row.installmentNo}/{termMonths} · {dateOnly(row.dueOn)}
                        </p>
                        <Badge tone={installmentStatusTone(row.status)}>
                          {installmentStatusLabel(row.status)}
                        </Badge>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 tabular-nums">
                        <span className="text-slate-600">Capital</span>
                        <span className="text-right font-medium text-slate-950">
                          {money(row.plannedPrincipal)}
                        </span>
                        <span className="text-slate-600">Interés</span>
                        <span className="text-right font-medium text-slate-950">
                          {money(row.plannedInterest)}
                        </span>
                        <span className="text-slate-600">Cuota</span>
                        <span className="text-right font-semibold text-slate-950">
                          {money(row.plannedPayment)}
                        </span>
                        <span className="text-slate-600">Saldo</span>
                        <span className="text-right font-semibold text-[var(--green-dark)]">
                          {money(row.closingPrincipal)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <p className="text-[11px] text-[var(--muted-foreground)]">
            Total programado: {money(loan.data.summary.totalPayable)} · Interés total:{' '}
            {money(loan.data.summary.totalInterest)} · Próximo vencimiento:{' '}
            {dateOnly(loan.data.summary.nextDueOn)}
          </p>
        </div>
      ) : null}
    </Modal>
  )
}

/* ======================================================================== */
/* 4. Catálogo de Créditos                                                  */
/* ======================================================================== */

function generateProductCode(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30)
  return `CR-${base || 'PRODUCTO'}`
}

function CatalogTab() {
  const policies = useCreditPolicies()
  const statusMutation = useSetCreditPolicyStatus()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<CreditPolicy | null>(null)
  const [notice, setNotice] = useState('')

  const items = policies.data ?? []

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">Catálogo dinámico de productos de crédito</p>
          <p className="text-[11.5px] text-[var(--muted-foreground)]">
            Crea, edita (nueva versión de política) y activa o desactiva productos sin tocar código. Los
            créditos ya otorgados no se modifican.
          </p>
        </div>
        <Button
          icon={<Plus size={15} />}
          onClick={() => {
            setEditing(null)
            setDialogOpen(true)
          }}
        >
          Nuevo producto
        </Button>
      </div>

      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {statusMutation.isError ? (
        <Alert tone="error">{getErrorMessage(statusMutation.error)}</Alert>
      ) : null}
      {policies.isError ? (
        <ErrorState message={getErrorMessage(policies.error)} onRetry={() => policies.refetch()} />
      ) : null}

      {policies.isPending ? (
        <Card>
          <LoadingState label="Cargando catálogo de créditos…" />
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            title="Sin productos de crédito"
            description="Crea el primer producto para habilitar la recepción de solicitudes en Ventanilla."
            action={
              <Button
                icon={<Plus size={15} />}
                onClick={() => {
                  setEditing(null)
                  setDialogOpen(true)
                }}
              >
                Crear producto
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {items.map((item) => (
            <Card key={item.id}>
              <CardHeader
                title={`${item.name} · v${item.policy.version}`}
                description={item.description ?? item.code}
                icon={<ScrollText size={16} />}
                actions={
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <Badge tone={item.active ? 'green' : 'gray'}>
                      {item.active ? 'Activo' : 'Inactivo'}
                    </Badge>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<Pencil size={13} />}
                      onClick={() => {
                        setEditing(item)
                        setDialogOpen(true)
                      }}
                    >
                      Editar
                    </Button>
                    <Button
                      size="sm"
                      variant={item.active ? 'ghost' : 'subtle'}
                      icon={<Power size={13} />}
                      loading={statusMutation.isPending}
                      onClick={() =>
                        statusMutation.mutate(
                          {
                            policyVersionId: item.policy.id,
                            input: {
                              active: !item.active,
                              reason: item.active
                                ? 'Desactivado desde catálogo de créditos'
                                : 'Reactivado desde catálogo de créditos',
                            },
                          },
                          {
                            onSuccess: () =>
                              setNotice(
                                `Producto ${item.name} ${item.active ? 'desactivado' : 'activado'}.`,
                              ),
                          },
                        )
                      }
                    >
                      {item.active ? 'Desactivar' : 'Activar'}
                    </Button>
                  </div>
                }
              />
              <div className="grid grid-cols-2 gap-2 p-4 text-[11.5px] sm:grid-cols-3">
                <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
                  <p className="text-[10.5px] text-[var(--muted-foreground)]">Monto mínimo</p>
                  <p className="mt-1 font-semibold tabular-nums">{money(item.policy.minAmount)}</p>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
                  <p className="text-[10.5px] text-[var(--muted-foreground)]">Monto máximo</p>
                  <p className="mt-1 font-semibold tabular-nums">
                    {item.policy.maxAmount === null ? 'Sin límite' : money(item.policy.maxAmount)}
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
                  <p className="text-[10.5px] text-[var(--muted-foreground)]">Plazo</p>
                  <p className="mt-1 font-semibold">
                    {item.policy.minTermMonths === item.policy.maxTermMonths
                      ? `${item.policy.minTermMonths} meses`
                      : `${item.policy.minTermMonths} – ${item.policy.maxTermMonths} meses`}
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
                  <p className="text-[10.5px] text-[var(--muted-foreground)]">Modalidad de pago</p>
                  <p className="mt-1 font-semibold">{creditModalityLabel(item.policy.modalidadPago)}</p>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
                  <p className="text-[10.5px] text-[var(--muted-foreground)]">Tasa de interés</p>
                  <p className="mt-1 font-semibold">
                    {percent(item.policy.interestRatePercent, 2)}{' '}
                    {statusLabel(item.policy.interestRatePeriod)}
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
                  <p className="text-[10.5px] text-[var(--muted-foreground)]">Código</p>
                  <p className="mt-1 font-mono text-[11px] font-semibold">{item.code}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {dialogOpen ? (
        <CatalogProductDialog
          key={editing?.policy.id ?? 'new-product'}
          open={dialogOpen}
          product={editing}
          onClose={() => {
            setDialogOpen(false)
            setEditing(null)
          }}
          onSaved={(message) => {
            setNotice(message)
            setDialogOpen(false)
            setEditing(null)
          }}
        />
      ) : null}
    </div>
  )
}

function CatalogProductDialog({
  open,
  product,
  onClose,
  onSaved,
}: {
  open: boolean
  product: CreditPolicy | null
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const createMutation = useCreateCreditPolicy()
  const updateMutation = useUpdateCreditPolicy()
  const pending = createMutation.isPending || updateMutation.isPending
  const mutationError = createMutation.error ?? updateMutation.error ?? null

  const [name, setName] = useState(product?.name ?? '')
  const [description, setDescription] = useState(product?.description ?? '')
  const [minAmount, setMinAmount] = useState(product?.policy.minAmount ?? '')
  const [maxAmount, setMaxAmount] = useState(product?.policy.maxAmount ?? '')
  const [termMonths, setTermMonths] = useState(
    product ? String(product.policy.minTermMonths) : '4',
  )
  const [modality, setModality] = useState<'CAPITAL_MAS_INTERES' | 'SOLO_INTERES'>(
    product?.policy.modalidadPago === 'SOLO_INTERES' ? 'SOLO_INTERES' : 'CAPITAL_MAS_INTERES',
  )
  const [rate, setRate] = useState(product?.policy.interestRatePercent ?? '16.000000')
  const [formError, setFormError] = useState('')

  function submit() {
    setFormError('')
    const trimmedName = name.trim()
    if (trimmedName.length < 3) return setFormError('Ingresa un nombre de producto (mínimo 3 caracteres).')
    const minText = minAmount.trim()
    const maxText = maxAmount.trim()
    if (!/^\d+(\.\d{1,2})?$/.test(minText) || Number(minText) <= 0) {
      return setFormError('Ingresa un monto mínimo válido (mayor a cero, hasta dos decimales).')
    }
    if (maxText && (!/^\d+(\.\d{1,2})?$/.test(maxText) || Number(maxText) < Number(minText))) {
      return setFormError('El monto máximo debe ser mayor o igual al mínimo (o déjalo vacío para sin límite).')
    }
    const numericTerm = Number(termMonths)
    if (!Number.isInteger(numericTerm) || numericTerm < 1 || numericTerm > 600) {
      return setFormError('El plazo debe ser un número entero de meses entre 1 y 600.')
    }
    if (!/^\d+(\.\d{1,6})?$/.test(rate.trim()) || Number(rate) > 1000) {
      return setFormError('Ingresa una tasa de interés anual válida (0 a 1000, hasta 6 decimales).')
    }

    const baseFields = {
      name: trimmedName,
      description: description.trim(),
      minAmount: Number(minText).toFixed(2),
      maxAmount: maxText ? Number(maxText).toFixed(2) : null,
      minTermMonths: numericTerm,
      maxTermMonths: numericTerm,
      allowedTermMonths: [numericTerm],
      interestRatePercent: rate.trim(),
      interestRatePeriod: 'annual',
      rateConvention: 'nominal',
      amortizationMethod: 'french',
      paymentFrequencyMonths: 1,
      modalidadPago: modality,
      minMembershipMonths: product?.policy.minMembershipMonths ?? 0,
      minContributionMonths: product?.policy.minContributionMonths ?? 0,
      contributionLookbackMonths: product?.policy.contributionLookbackMonths ?? 12,
      maxPendingContributionPeriods: product?.policy.maxPendingContributionPeriods ?? 12,
      maxMissedContributionPeriods: product?.policy.maxMissedContributionPeriods ?? 12,
      maxActiveLoans: product?.policy.maxActiveLoans ?? 2,
      limitBySavings: product?.policy.limitBySavings ?? false,
      limitByPaymentCapacity: product?.policy.limitByPaymentCapacity ?? false,
      limitByHistory: product?.policy.limitByHistory ?? false,
      requireGuarantor: product?.policy.requireGuarantor ?? false,
      allowPrepayment: product?.policy.allowPrepayment ?? true,
      blockIfLoanOverdue: product?.policy.blockIfLoanOverdue ?? true,
      requiresSeparateApproval: product?.policy.requiresSeparateApproval ?? true,
    }

    if (product) {
      updateMutation.mutate(
        { policyVersionId: product.policy.id, input: baseFields },
        {
          onSuccess: () =>
            onSaved(`Producto “${trimmedName}” actualizado. Se generó una nueva versión de política.`),
          onError: (error) => setFormError(getErrorMessage(error)),
        },
      )
      return
    }

    createMutation.mutate(
      { ...baseFields, code: generateProductCode(trimmedName), active: true },
      {
        onSuccess: () => onSaved(`Producto “${trimmedName}” creado y disponible en el catálogo.`),
        onError: (error) => setFormError(getErrorMessage(error)),
      },
    )
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={product ? `Editar producto · ${product.name}` : 'Nuevo producto de crédito'}
      description={
        product
          ? 'Al guardar se crea una nueva versión de la política; los créditos existentes no se modifican.'
          : 'El código del producto se genera automáticamente a partir del nombre.'
      }
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button loading={pending} onClick={submit}>
            {product ? 'Guardar nueva versión' : 'Crear producto'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {formError ? <Alert tone="error">{formError}</Alert> : null}
        {mutationError && !formError ? (
          <Alert tone="error">{getErrorMessage(mutationError)}</Alert>
        ) : null}

        <FormGrid>
          <Field label="Nombre del producto" required>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ej. Crédito Productivo"
            />
          </Field>
          <Field label="Código" hint={product ? 'El código no cambia al editar.' : 'Generado automáticamente.'}>
            <Input
              value={product ? product.code : name.trim() ? generateProductCode(name) : 'CR-…'}
              readOnly
              className="bg-[var(--muted)]"
            />
          </Field>
        </FormGrid>

        <FormGrid cols={3}>
          <Field label="Monto mínimo (USD)" required>
            <Input
              inputMode="decimal"
              value={minAmount}
              onChange={(event) => setMinAmount(event.target.value)}
              placeholder="400.00"
            />
          </Field>
          <Field label="Monto máximo (USD)" hint="Déjalo vacío para sin límite máximo.">
            <Input
              inputMode="decimal"
              value={maxAmount}
              onChange={(event) => setMaxAmount(event.target.value)}
              placeholder="Sin límite"
            />
          </Field>
          <Field label="Plazo (meses)" required>
            <Input
              type="number"
              min={1}
              max={600}
              value={termMonths}
              onChange={(event) => setTermMonths(event.target.value)}
            />
          </Field>
        </FormGrid>

        <FormGrid>
          <Field label="Modalidad de pago" required>
            <Select
              value={modality}
              onChange={(event) =>
                setModality(event.target.value as 'CAPITAL_MAS_INTERES' | 'SOLO_INTERES')
              }
            >
              {MODALITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Tasa de interés anual (%)" required hint="Base para el cálculo del cronograma de cuotas.">
            <Input value={rate} onChange={(event) => setRate(event.target.value)} inputMode="decimal" />
          </Field>
        </FormGrid>

        <Field label="Descripción">
          <Textarea
            rows={2}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Descripción opcional del producto"
          />
        </Field>
      </div>
    </Modal>
  )
}
