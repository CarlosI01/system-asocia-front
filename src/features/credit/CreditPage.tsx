import { useMemo, useState } from 'react'
import {
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  FileText,
  Gauge,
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
  TrendingUp,
  Upload,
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
import { ReceiptDetailModal } from '@/features/receipts/ReceiptDetailModal'
import { useAuthStore } from '@/stores/useAuthStore'
import { useMemberDetail, useMembers, useMyMember } from '@/features/members/hooks'
import {
  useCreateCreditApplication,
  useCreateCreditPolicy,
  useCreditApplication,
  useCreditApplicationAction,
  useCreditApplications,
  useCreditLoan,
  useCreditLoans,
  useCreditPolicies,
  useCreditSettings,
  useCreateExtensionRequest,
  useEvaluateEligibility,
  useExtensionRequests,
  useLoanAccruals,
  useLoanReceipts,
  useLoanSchedule,
  usePayLoan,
  useReviewExtensionRequest,
  useSetCreditPolicyStatus,
  useSimulateAccruals,
  useUpdateCreditPolicy,
} from '@/features/credit/hooks'
import type {
  CreditApplication,
  CreditApplicationDetail,
  CreditChecklistType,
  CreditLoan,
  CreditPolicy,
  EligibilityResult,
  LoanAccrual,
  LoanDetail,
  LoanInstallment,
  PaymentExtensionRequest,
} from '@/features/credit/api'
import {
  applicationSchema,
  eligibilitySchema,
  extensionRequestSchema,
  loanPaymentSchema,
  policySchema,
} from '@/features/credit/schemas'
import {
  creditRateLabel,
  currentPeriod,
  dateOnly,
  dateTime,
  money,
  number,
  percent,
  ratePercent,
  statusLabel,
  todayIso,
} from '@/lib/format'
import { getErrorMessage, useZodForm } from '@/lib/forms'
import { buildLoanReminderWhatsAppMessage, sendWhatsAppMessage } from '@/lib/whatsapp'

const tabs = [
  { key: 'policies', label: 'Políticas', icon: <ScrollText size={14} /> },
  { key: 'eligibility', label: 'Elegibilidad', icon: <Gauge size={14} /> },
  { key: 'applications', label: 'Solicitudes', icon: <FileText size={14} /> },
  { key: 'loans', label: 'Préstamos', icon: <CreditCard size={14} /> },
]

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

export default function CreditPage() {
  const [tab, setTab] = useState('policies')
  const [policyOpen, setPolicyOpen] = useState(false)
  const [editingPolicy, setEditingPolicy] = useState<CreditPolicy | null>(null)
  const [applicationOpen, setApplicationOpen] = useState(false)
  const [selectedApplication, setSelectedApplication] = useState<CreditApplicationDetail | null>(null)
  const [applicationDetailId, setApplicationDetailId] = useState<string | null>(null)
  const [selectedLoanId, setSelectedLoanId] = useState<string | null>(null)
  const [applicationStatus, setApplicationStatus] = useState('')
  const [loanStatus, setLoanStatus] = useState('')
  const [appPage, setAppPage] = useState(1)
  const [loanPage, setLoanPage] = useState(1)

  const canManagePolicies = useAuthStore((state) => state.can('loans.policy'))
  const canSeeAll = useAuthStore(
    (state) =>
      state.canAny(['loans.read', 'loans.collect', 'loans.disburse', 'loans.evaluate', 'loans.recommend', 'loans.decide', 'loans.committee_approve', 'loans.presidency_approve', 'loans.policy', 'members.manage']),
  )
  const me = useMyMember(!canSeeAll)
  const policies = useCreditPolicies()
  const settings = useCreditSettings()
  const applications = useCreditApplications({ page: appPage, limit: 20, status: applicationStatus || undefined })
  const loans = useCreditLoans({ page: loanPage, limit: 20, status: loanStatus || undefined })
  const applicationDetail = useCreditApplication(applicationDetailId)

  const applicationColumns: Array<Column<CreditApplication>> = [
    { key: 'code', header: 'Solicitud', cell: (row) => <div><p className="font-mono text-[11px] font-semibold">{row.applicationCode}</p><p className="text-[11px] text-[var(--muted-foreground)]">{row.product.name}</p></div> },
    { key: 'member', header: 'Socio', cell: (row) => <div><p className="font-medium">{row.member.name}</p><p className="text-[11px] text-[var(--muted-foreground)]">{row.member.memberCode}</p></div> },
    { key: 'amount', header: 'Monto', cell: (row) => <span className="tabular-nums">{money(row.amountRequested)}</span>, className: 'text-right', headerClassName: 'text-right' },
    { key: 'term', header: 'Plazo', cell: (row) => `${row.termMonths} meses` },
    { key: 'status', header: 'Estado', cell: (row) => <Badge tone={row.status === 'aprobado_presidencia' || row.status === 'desembolsado' ? 'green' : row.status === 'aprobado_comite' ? 'blue' : row.status === 'rejected' ? 'red' : 'amber'}>{statusLabel(row.status)}</Badge> },
    { key: 'date', header: 'Creada', cell: (row) => dateOnly(row.createdAt) },
    { key: 'action', header: '', cell: (row) => <Button size="sm" variant="secondary" onClick={() => setApplicationDetailId(row.id)}>Abrir</Button>, className: 'text-right', headerClassName: 'text-right' },
  ]

  const loanColumns: Array<Column<CreditLoan>> = [
    { key: 'number', header: 'Crédito', cell: (row) => <div><p className="font-mono text-[11px] font-semibold">{row.loanNumber}</p><p className="text-[11px] text-[var(--muted-foreground)]">{row.fund.name}</p></div> },
    { key: 'member', header: 'Socio', cell: (row) => <div><p className="font-medium">{row.member.name}</p><p className="text-[11px] text-[var(--muted-foreground)]">{row.member.memberCode}</p></div> },
    { key: 'principal', header: 'Capital', cell: (row) => <span className="tabular-nums">{money(row.principalOriginal)}</span>, className: 'text-right', headerClassName: 'text-right' },
    { key: 'outstanding', header: 'Pendiente', cell: (row) => <span className="font-semibold tabular-nums">{money(row.totalOutstanding)}</span>, className: 'text-right', headerClassName: 'text-right' },
    { key: 'rate', header: 'Tasa', cell: (row) => `${ratePercent(row.tasaInteresAplicada)} mensual` },
    { key: 'status', header: 'Estado', cell: (row) => <Badge tone={row.status === 'active' ? 'green' : row.status === 'overdue' ? 'red' : 'gray'}>{statusLabel(row.status)}</Badge> },
    { key: 'action', header: '', cell: (row) => <Button size="sm" variant="secondary" onClick={() => setSelectedLoanId(row.id)}>Ver</Button>, className: 'text-right', headerClassName: 'text-right' },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Crédito y cartera"
        title="Crédito"
        description="Catálogo configurable de productos, checklist documental, aprobación en 2 niveles (Comité y Presidencia), desembolsos, prórrogas, pagos y devengos."
        actions={
          <div className="flex flex-wrap gap-2">
            {canManagePolicies ? <Button icon={<Plus size={15} />} onClick={() => setPolicyOpen(true)}>Nueva política</Button> : null}
            <Button variant="secondary" icon={<Plus size={15} />} onClick={() => setApplicationOpen(true)}>Nueva solicitud</Button>
          </div>
        }
      />

      <Tabs items={tabs} value={tab} onChange={setTab} className="mb-4" />

      {tab === 'policies' ? (
        <PoliciesTab policies={policies} settings={settings} onCreate={() => { setEditingPolicy(null); setPolicyOpen(true) }} onEdit={(policy) => { setEditingPolicy(policy); setPolicyOpen(true) }} canManage={canManagePolicies} />
      ) : null}
      {tab === 'eligibility' ? <EligibilityTab policies={policies.data ?? []} canSeeAll={canSeeAll} ownMemberId={me.data?.member.id} /> : null}
      {tab === 'applications' ? (
        <div className="space-y-3">
          <div className="toolbar-surface">
            <Select className="w-auto min-w-44" value={applicationStatus} onChange={(event) => { setApplicationStatus(event.target.value); setAppPage(1) }}>
              <option value="">Todas las solicitudes</option>
              {['draft', 'documents_required', 'pendiente_comite', 'aprobado_comite', 'aprobado_presidencia', 'desembolsado', 'rejected', 'cancelled'].map((status) => (
                <option key={status} value={status}>{statusLabel(status)}</option>
              ))}
            </Select>
            <Badge tone="gray">{applications.data?.meta.total ?? 0} solicitudes</Badge>
          </div>
          <Card>
            {applications.isError ? <ErrorState message={getErrorMessage(applications.error)} onRetry={() => applications.refetch()} /> : (
              <>
                <DataTable columns={applicationColumns} rows={applications.data?.data ?? []} rowKey={(row) => row.id} loading={applications.isPending} emptyTitle="Sin solicitudes" emptyDescription="Crea una solicitud de crédito para iniciar el flujo." />
                <Pagination meta={applications.data?.meta} onChange={setAppPage} />
              </>
            )}
          </Card>
        </div>
      ) : null}
      {tab === 'loans' ? (
        <div className="space-y-3">
          <div className="toolbar-surface">
            <Select className="w-auto min-w-44" value={loanStatus} onChange={(event) => { setLoanStatus(event.target.value); setLoanPage(1) }}>
              <option value="">Todos los créditos</option>
              {['pending_disbursement', 'active', 'overdue', 'settled', 'cancelled', 'written_off'].map((status) => (
                <option key={status} value={status}>{statusLabel(status)}</option>
              ))}
            </Select>
            <Badge tone="gray">{loans.data?.meta.total ?? 0} créditos</Badge>
          </div>
          <Card>
            {loans.isError ? <ErrorState message={getErrorMessage(loans.error)} onRetry={() => loans.refetch()} /> : (
              <>
                <DataTable columns={loanColumns} rows={loans.data?.data ?? []} rowKey={(row) => row.id} loading={loans.isPending} emptyTitle="Sin créditos" emptyDescription="Los desembolsos aprobados aparecerán aquí." />
                <Pagination meta={loans.data?.meta} onChange={setLoanPage} />
              </>
            )}
          </Card>
        </div>
      ) : null}

      {policyOpen ? (
        <PolicyDialog
          key={editingPolicy?.policy.id ?? 'new-policy'}
          open={policyOpen}
          policy={editingPolicy}
          onClose={() => { setPolicyOpen(false); setEditingPolicy(null) }}
        />
      ) : null}
      {applicationOpen ? (
        <ApplicationDialog
          open={applicationOpen}
          onClose={() => setApplicationOpen(false)}
          policies={policies.data ?? []}
          canSeeAll={canSeeAll}
          ownMemberId={me.data?.member.id}
        />
      ) : null}
      {applicationDetailId ? (
        <ApplicationDetailModal
          application={applicationDetail.data ?? null}
          loading={applicationDetail.isPending}
          error={applicationDetail.error}
          onClose={() => setApplicationDetailId(null)}
        />
      ) : null}
      {selectedLoanId ? <LoanDetailModal loanId={selectedLoanId} onClose={() => setSelectedLoanId(null)} /> : null}
    </div>
  )
}

function PoliciesTab({
  policies,
  settings,
  onCreate,
  onEdit,
  canManage,
}: {
  policies: ReturnType<typeof useCreditPolicies>
  settings: ReturnType<typeof useCreditSettings>
  onCreate: () => void
  onEdit: (policy: CreditPolicy) => void
  canManage: boolean
}) {
  const statusMutation = useSetCreditPolicyStatus()
  return (
    <div className="space-y-4">
      {policies.isError ? <ErrorState message={getErrorMessage(policies.error)} onRetry={() => policies.refetch()} /> : null}
      {statusMutation.isError ? <Alert tone="error">{getErrorMessage(statusMutation.error)}</Alert> : null}
      {statusMutation.isSuccess ? <Alert tone="success">Estado del producto actualizado. Los créditos existentes no se modifican.</Alert> : null}
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Política activa" value={settings.data?.activePolicyCode ?? 'Sin política'} icon={<ShieldCheck size={15} />} hint={settings.data ? `Aportación mínima ${money(settings.data.minimumMonthlyContribution)}` : undefined} />
        <StatCard label="Antigüedad mínima" value={`${settings.data?.minimumMembershipMonths ?? 0} meses`} tone="blue" icon={<CalendarDays size={15} />} hint={`${settings.data?.minimumContributionMonths ?? 0} periodos completos`} />
        <StatCard label="Productos" value={number(policies.data?.length ?? 0)} tone="violet" icon={<CreditCard size={15} />} hint="Catálogo versionado" />
      </div>

      {policies.isPending ? <LoadingState /> : (policies.data?.length ?? 0) === 0 ? (
        <EmptyState title="Sin políticas de crédito" description="Crea la primera política para habilitar elegibilidad, solicitudes y desembolsos." action={canManage ? <Button icon={<Plus size={15} />} onClick={onCreate}>Crear política</Button> : undefined} />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {policies.data?.map((policy: CreditPolicy) => (
            <Card key={policy.id}>
              <CardHeader
                title={`${policy.name} · v${policy.policy.version}`}
                description={policy.description ?? `${policy.code} · ${percent(policy.policy.interestRatePercent, 2)} ${statusLabel(policy.policy.interestRatePeriod)}`}
                icon={<ScrollText size={16} />}
                actions={
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <Badge tone={policy.active ? 'green' : 'gray'}>{policy.active ? 'Activo' : 'Inactivo'}</Badge>
                    {canManage ? (
                      <>
                        <Button size="sm" variant="secondary" icon={<Pencil size={13} />} onClick={() => onEdit(policy)}>
                          Editar
                        </Button>
                        <Button
                          size="sm"
                          variant={policy.active ? 'ghost' : 'subtle'}
                          icon={<Power size={13} />}
                          loading={statusMutation.isPending}
                          onClick={() => statusMutation.mutate({ policyVersionId: policy.policy.id, input: { active: !policy.active, reason: policy.active ? 'Desactivado desde catálogo de créditos' : 'Reactivado desde catálogo de créditos' } })}
                        >
                          {policy.active ? 'Desactivar' : 'Activar'}
                        </Button>
                      </>
                    ) : null}
                  </div>
                }
              />
              <div className="grid grid-cols-2 gap-2 p-4 text-[11.5px] sm:grid-cols-3">
                <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Monto</p><p className="mt-1 font-semibold tabular-nums">{money(policy.policy.minAmount)} – {money(policy.policy.maxAmount)}</p></div>
                <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Plazo</p><p className="mt-1 font-semibold">{policy.policy.minTermMonths} – {policy.policy.maxTermMonths} meses</p></div>
                <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Método</p><p className="mt-1 font-semibold">{statusLabel(policy.policy.amortizationMethod)}</p></div>
                <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Frecuencia</p><p className="mt-1 font-semibold">Cada {policy.policy.paymentFrequencyMonths} mes(es)</p></div>
                <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Aportaciones</p><p className="mt-1 font-semibold">{policy.policy.minContributionMonths} periodos</p></div>
                <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Máx. créditos activos</p><p className="mt-1 font-semibold">{policy.policy.maxActiveLoans}</p></div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

function EligibilityTab({ policies, canSeeAll, ownMemberId }: { policies: CreditPolicy[]; canSeeAll: boolean; ownMemberId?: string }) {
  const members = useMembers({ page: 1, limit: 100, sort: 'memberCode:asc' }, canSeeAll)
  const mutation = useEvaluateEligibility()
  const [result, setResult] = useState<EligibilityResult | null>(null)
  const [apiError, setApiError] = useState('')
  const form = useZodForm(eligibilitySchema, {
    memberId: ownMemberId ?? '',
    policyId: policies[0]?.policy.id ?? '',
    termMonths: '12',
    amount: '100.00',
    monthlyIncome: '500.00',
    monthlyExpenses: '200.00',
    monthlyDebts: '0.00',
    cutoffDate: todayIso(),
  })

  function evaluate() {
    const parsed = form.validate()
    if (!parsed) return
    setApiError('')
    mutation.mutate(
      {
        memberId: parsed.memberId,
        policyId: parsed.policyId,
        termMonths: parsed.termMonths,
        amount: parsed.amount,
        monthlyIncome: parsed.monthlyIncome || undefined,
        monthlyExpenses: parsed.monthlyExpenses || undefined,
        monthlyDebts: parsed.monthlyDebts || undefined,
        cutoffDate: parsed.cutoffDate || undefined,
      },
      {
        onSuccess: (response) => setResult(response.data),
        onError: (error) => setApiError(getErrorMessage(error)),
      },
    )
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(320px,1fr)]">
      <Card>
        <CardHeader title="Evaluar elegibilidad" description="El sistema calcula límites, capacidad de pago e historial; aquí se muestra el resultado." icon={<Gauge size={16} />} />
        <div className="space-y-4 p-4">
          {apiError ? <Alert tone="error">{apiError}</Alert> : null}
          {policies.length === 0 ? <Alert tone="warning">No hay políticas disponibles. Crea una política primero.</Alert> : null}
          <FormGrid>
            <Field label="Socio" required error={form.errors.memberId}>
              {canSeeAll ? (
                <Select value={form.values.memberId} onChange={(event) => form.setValue('memberId', event.target.value)}>
                  <option value="">Selecciona…</option>
                  {(members.data?.data ?? []).map((member) => <option key={member.id} value={member.id}>{member.memberCode} · {member.name}</option>)}
                </Select>
              ) : <Input value={form.values.memberId} readOnly />}
            </Field>
            <Field label="Política" required error={form.errors.policyId}>
              <Select value={form.values.policyId} onChange={(event) => form.setValue('policyId', event.target.value)}>
                <option value="">Selecciona…</option>
                {policies.map((policy) => <option key={policy.policy.id} value={policy.policy.id}>{policy.code} · v{policy.policy.version}</option>)}
              </Select>
            </Field>
            <Field label="Monto solicitado" required error={form.errors.amount}><Input value={form.values.amount} onChange={(event) => form.setValue('amount', event.target.value)} /></Field>
            <Field label="Plazo (meses)" required error={form.errors.termMonths}><Input type="number" value={form.values.termMonths} onChange={(event) => form.setValue('termMonths', event.target.value)} /></Field>
            <Field label="Ingreso mensual" error={form.errors.monthlyIncome}><Input value={form.values.monthlyIncome} onChange={(event) => form.setValue('monthlyIncome', event.target.value)} /></Field>
            <Field label="Egresos mensuales" error={form.errors.monthlyExpenses}><Input value={form.values.monthlyExpenses} onChange={(event) => form.setValue('monthlyExpenses', event.target.value)} /></Field>
            <Field label="Deudas mensuales" error={form.errors.monthlyDebts}><Input value={form.values.monthlyDebts} onChange={(event) => form.setValue('monthlyDebts', event.target.value)} /></Field>
            <Field label="Fecha de corte" error={form.errors.cutoffDate}><Input type="date" value={form.values.cutoffDate} onChange={(event) => form.setValue('cutoffDate', event.target.value)} /></Field>
          </FormGrid>
          <Button loading={mutation.isPending} onClick={evaluate}>Evaluar elegibilidad</Button>
        </div>
      </Card>

      <Card>
        <CardHeader title="Resultado" description={result ? `${result.member.memberCode} · ${result.member.name}` : 'Completa la evaluación para ver el límite final.'} icon={<Gauge size={16} />} />
        <div className="p-4">
          {!result ? <EmptyState title="Sin evaluación" description="El resultado se calcula automáticamente y queda auditado." icon={<Gauge size={18} />} /> : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={result.eligible ? 'green' : 'red'}>{result.eligible ? 'Elegible' : 'No elegible'}</Badge>
                <Badge tone="blue">Límite final {money(result.limits.finalMaximum)}</Badge>
                <Badge tone="gray">{result.cutoffDate}</Badge>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11.5px]">
                <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Antigüedad</p><p className="mt-1 font-semibold">{result.metrics.membershipMonths} meses</p></div>
                <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Periodos pagados</p><p className="mt-1 font-semibold">{result.metrics.paidContributionPeriods}</p></div>
                <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Saldo de ahorro</p><p className="mt-1 font-semibold tabular-nums">{money(result.metrics.savingsBalance)}</p></div>
                <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Capacidad neta</p><p className="mt-1 font-semibold tabular-nums">{money(result.metrics.monthlyNetCapacity)}</p></div>
                <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Por ahorro</p><p className="mt-1 font-semibold tabular-nums">{money(result.limits.bySavings)}</p></div>
                <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Por capacidad</p><p className="mt-1 font-semibold tabular-nums">{money(result.limits.byCapacity)}</p></div>
              </div>
              {result.reasons.length > 0 ? (
                <div>
                  <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">Razones</p>
                  <ul className="space-y-1 text-xs text-[var(--muted-foreground)]">
                    {result.reasons.map((reason) => <li key={reason.code}>• {reason.message}</li>)}
                  </ul>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}

function ApplicationDetailModal({
  application,
  loading,
  error,
  onClose,
}: {
  application: CreditApplicationDetail | null
  loading: boolean
  error: unknown
  onClose: () => void
}) {
  const [action, setAction] = useState<string | null>(null)
  const actionMutation = useCreditApplicationAction(application?.id ?? '')

  if (loading) return <Modal open onClose={onClose} title="Solicitud de crédito"><LoadingState /></Modal>
  if (error) return <Modal open onClose={onClose} title="Solicitud de crédito"><ErrorState message={getErrorMessage(error)} /></Modal>
  if (!application) return null

  const can = (permission: string) => useAuthStore.getState().can(permission)
  const canManageDocs = canAnyPermission([
    'loans.evaluate',
    'loans.request-documents',
    'loans.collect',
    'members.manage',
  ])
  const docsEditable = ['draft', 'documents_required', 'pendiente_comite'].includes(application.status)
  const statusTone =
    application.status === 'aprobado_presidencia' || application.status === 'desembolsado'
      ? 'green'
      : application.status === 'aprobado_comite'
        ? 'blue'
        : application.status === 'rejected'
          ? 'red'
          : 'amber'

  const selectedChecklist = action?.startsWith('doc:')
    ? application.checklist.find((item) => `doc:${item.type}` === action) ?? null
    : null

  return (
    <Modal open onClose={onClose} title={`${application.applicationCode} · ${statusLabel(application.status)}`} description={`${application.member.name} · ${application.member.memberCode} · ${application.product.name}`} size="lg">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2 text-[11.5px] sm:grid-cols-4">
          <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Monto</p><p className="mt-1 font-semibold tabular-nums">{money(application.amountRequested)}</p></div>
          <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Plazo</p><p className="mt-1 font-semibold">{application.termMonths} meses</p></div>
          <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Aprobado / recomendado</p><p className="mt-1 font-semibold tabular-nums">{money(application.recommendedAmount)}</p></div>
          <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Estado</p><div className="mt-1"><Badge tone={statusTone}>{statusLabel(application.status)}</Badge></div></div>
        </div>

        <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">{application.purpose}</p>

        <div className="rounded-xl border border-[var(--border)] bg-white p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">Checklist documental obligatorio</p>
            <Badge tone={application.checklistComplete ? 'green' : 'amber'}>
              {application.checklistComplete ? 'Completo' : `${application.checklist.filter((item) => item.complete).length}/3 registrados`}
            </Badge>
          </div>
          <div className="space-y-1.5">
            {application.checklist.map((item) => (
              <div key={item.type} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[#fafbfa] px-2.5 py-2 text-xs">
                <div className="flex min-w-0 items-start gap-2">
                  {item.complete ? <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[var(--primary)]" /> : <XCircle size={15} className="mt-0.5 shrink-0 text-[#b7791f]" />}
                  <div>
                    <p className="font-semibold">{item.label}</p>
                    {item.document ? (
                      <p className="text-[10.5px] text-[var(--muted-foreground)]">
                        {item.document.fileId ? 'Archivo adjunto' : 'Registro documental'}
                        {item.document.reference ? ` · Ref. ${item.document.reference}` : ''}
                        {item.document.registeredAt ? ` · ${dateTime(item.document.registeredAt)}` : ''}
                      </p>
                    ) : <p className="text-[10.5px] text-[var(--muted-foreground)]">Pendiente de cargar o registrar.</p>}
                  </div>
                </div>
                {docsEditable && canManageDocs ? (
                  <Button size="sm" variant="secondary" icon={<Paperclip size={13} />} onClick={() => setAction(`doc:${item.type}`)}>
                    {item.complete ? 'Actualizar' : 'Cargar / registrar'}
                  </Button>
                ) : null}
              </div>
            ))}
          </div>
          {docsEditable && !application.checklistComplete ? (
            <p className="mt-2 text-[11px] text-[#8f6a2e]">La solicitud no puede presentarse al Comité hasta completar los tres documentos.</p>
          ) : null}
        </div>

        <div>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">Flujo de aprobación en 2 niveles</p>
          <div className="space-y-1.5">
            {application.events.length === 0 ? <p className="text-xs text-[var(--muted-foreground)]">Sin eventos.</p> : application.events.map((event) => (
              <div key={event.id} className="flex flex-wrap items-center justify-between gap-1 rounded bg-[var(--muted)] px-2.5 py-1.5 text-xs">
                <span>{statusLabel(event.fromStatus)} → <b>{statusLabel(event.toStatus)}</b> · {event.action}</span>
                <span className="text-[var(--muted-foreground)]">{dateTime(event.occurredAt)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {['draft', 'documents_required'].includes(application.status) ? (
            <Button
              size="sm"
              icon={<Send size={14} />}
              disabled={!application.checklistComplete}
              title={!application.checklistComplete ? 'Completa primero el checklist documental' : 'Presentar al Comité de Crédito'}
              onClick={() => actionMutation.mutate({ type: 'submit' })}
              loading={actionMutation.isPending}
            >
              Presentar a Comité
            </Button>
          ) : null}
          {application.status === 'pendiente_comite' && can('loans.committee_approve') ? (
            <Button size="sm" icon={<ShieldCheck size={14} />} onClick={() => setAction('committee-decision')}>
              Decisión de Comité
            </Button>
          ) : null}
          {application.status === 'pendiente_comite' ? (
            <Badge tone="amber">Comité de Crédito · revisa de lunes a jueves</Badge>
          ) : null}
          {application.status === 'aprobado_comite' && can('loans.presidency_approve') ? (
            <Button size="sm" icon={<BadgeCheck size={14} />} onClick={() => setAction('presidency-decision')}>
              Aprobación de Presidencia
            </Button>
          ) : null}
          {application.status === 'aprobado_comite' ? (
            <Badge tone="blue">Pendiente de aprobación final de Presidencia</Badge>
          ) : null}
          {application.status === 'aprobado_presidencia' && can('loans.disburse') ? (
            <Button size="sm" icon={<HandCoins size={14} />} onClick={() => setAction('disburse')}>
              Desembolsar
            </Button>
          ) : null}
        </div>

        {actionMutation.isError ? <Alert tone="error">{getErrorMessage(actionMutation.error)}</Alert> : null}
        {actionMutation.isSuccess ? <Alert tone="success">Acción aplicada. El detalle se actualizó.</Alert> : null}

        {action ? (
          <ApplicationActionForm
            action={action}
            loading={actionMutation.isPending}
            suggestedAmount={application.recommendedAmount ?? application.amountRequested}
            checklistItem={selectedChecklist}
            onCancel={() => setAction(null)}
            onSubmit={(input) => { actionMutation.mutate({ type: action, input }, { onSuccess: () => setAction(null) }) }}
          />
        ) : null}
      </div>
    </Modal>
  )
}

function canAnyPermission(permissions: string[]): boolean {
  return permissions.some((permission) => useAuthStore.getState().can(permission))
}

function ApplicationActionForm({
  action,
  loading,
  suggestedAmount,
  checklistItem,
  onCancel,
  onSubmit,
}: {
  action: string
  loading: boolean
  suggestedAmount: string
  checklistItem: { type: CreditChecklistType; label: string } | null
  onCancel: () => void
  onSubmit: (input: Record<string, unknown>) => void
}) {
  const [note, setNote] = useState('')
  const [amount, setAmount] = useState(suggestedAmount)
  const [recommendation, setRecommendation] = useState('favorable')
  const [decision, setDecision] = useState('approve')
  const [documents, setDocuments] = useState('')
  const [method, setMethod] = useState('cash')
  const [date, setDate] = useState(todayIso())
  const [docReference, setDocReference] = useState('')
  const [docNotes, setDocNotes] = useState('')
  const [fileName, setFileName] = useState('')
  const [contentType, setContentType] = useState('')
  const [contentBase64, setContentBase64] = useState('')
  const [fileError, setFileError] = useState('')

  const isDocument = action.startsWith('doc:')
  const isCommittee = action === 'committee-decision'
  const isPresidency = action === 'presidency-decision'
  const isDecision = isCommittee || isPresidency || action === 'decision'

  function handleFile(file: File | undefined) {
    setFileError('')
    if (!file) {
      setFileName('')
      setContentType('')
      setContentBase64('')
      return
    }
    if (file.size > 700 * 1024) {
      setFileError('El archivo supera 700 KB. Usa un PDF o imagen más liviano o registra una referencia.')
      return
    }
    if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFileError('Formato no permitido. Usa PDF, JPG, PNG o WEBP.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setFileName(file.name)
      setContentType(file.type)
      setContentBase64(String(reader.result ?? ''))
    }
    reader.readAsDataURL(file)
  }

  function submit() {
    if (isDocument) {
      const documentType = action.slice(4)
      if (fileError) return
      if (!contentBase64 && !docReference.trim() && !docNotes.trim()) {
        setFileError('Adjunta un archivo o registra una referencia/nota del documento.')
        return
      }
      onSubmit({
        documentType,
        reference: docReference.trim() || undefined,
        notes: docNotes.trim() || undefined,
        fileName: contentBase64 ? fileName : undefined,
        contentType: contentBase64 ? contentType : undefined,
        contentBase64: contentBase64 || undefined,
      })
      return
    }

    if (isCommittee || isPresidency) {
      if (note.trim().length < 3) {
        setFileError('Registra una nota de al menos 3 caracteres.')
        return
      }
      onSubmit({
        decision,
        note: note.trim(),
        amountApproved: decision === 'approve' && amount.trim() ? amount.trim() : undefined,
      })
      return
    }

    const input: Record<string, unknown> = { note: note || undefined }
    if (action === 'request-documents') input.documents = documents.split(',').map((item) => item.trim()).filter(Boolean)
    if (action === 'recommendation') { input.recommendation = recommendation; input.recommendedAmount = amount || undefined }
    if (action === 'decision') { input.decision = decision; input.amountApproved = amount || undefined }
    if (action === 'disburse') { input.disbursementDate = date; input.method = method }
    onSubmit(input)
  }

  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--muted)] p-3">
      <p className="mb-2 text-xs font-semibold">
        {isDocument ? `Documento: ${checklistItem?.label ?? action.slice(4)}` : isCommittee ? 'Decisión del Comité de Crédito (nivel 1)' : isPresidency ? 'Aprobación final de Presidencia (nivel 2)' : `Completar acción: ${statusLabel(action)}`}
      </p>

      {isDocument ? (
        <div className="space-y-2">
          <FormGrid>
            <Field label="Referencia del documento" hint="Ej. N° de comprobante, folio o entrega física.">
              <Input value={docReference} onChange={(event) => setDocReference(event.target.value)} placeholder="Opcional si adjuntas archivo" />
            </Field>
            <Field label="Adjuntar archivo" hint="PDF, JPG, PNG o WEBP hasta 700 KB.">
              <input
                type="file"
                accept=".pdf,image/jpeg,image/png,image/webp"
                className="block w-full rounded-lg border border-[var(--input)] bg-white px-3 py-2 text-xs"
                onChange={(event) => handleFile(event.target.files?.[0])}
              />
            </Field>
          </FormGrid>
          {fileName ? <p className="text-[11px] text-[var(--primary)]">Archivo listo: {fileName}</p> : null}
          <Field label="Observaciones del documento">
            <Textarea rows={2} value={docNotes} onChange={(event) => setDocNotes(event.target.value)} placeholder="Opcional" />
          </Field>
        </div>
      ) : null}

      {isCommittee || isPresidency ? (
        <div className="space-y-2">
          <Alert tone={isCommittee ? 'info' : 'warning'} title={isCommittee ? 'Comité de Crédito: lunes a jueves' : 'Decisión final de Presidencia'}>
            {isCommittee
              ? 'El backend valida que la decisión se registre de lunes a jueves (hora de Ecuador). Al aprobar, la solicitud pasa a Aprobado por Comité.'
              : 'Presidencia revisa la aprobación del Comité y emite la aprobación final o el rechazo. El monto no puede superar lo aprobado por el Comité.'}
          </Alert>
          <div className="grid gap-2 sm:grid-cols-2">
            <Field label="Decisión" required>
              <Select value={decision} onChange={(event) => setDecision(event.target.value)}>
                <option value="approve">Aprobar</option>
                <option value="reject">Rechazar</option>
              </Select>
            </Field>
            {decision === 'approve' ? (
              <Field label="Monto aprobado (USD)" required>
                <Input value={amount} onChange={(event) => setAmount(event.target.value)} />
              </Field>
            ) : null}
          </div>
        </div>
      ) : null}

      {!isDocument ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {action === 'request-documents' ? <Field label="Documentos" hint="Separados por coma"><Input value={documents} onChange={(event) => setDocuments(event.target.value)} /></Field> : null}
          {action === 'recommendation' ? (
            <>
              <Field label="Recomendación"><Select value={recommendation} onChange={(event) => setRecommendation(event.target.value)}><option value="favorable">Favorable</option><option value="unfavorable">Desfavorable</option></Select></Field>
              <Field label="Monto recomendado"><Input value={amount} onChange={(event) => setAmount(event.target.value)} /></Field>
            </>
          ) : null}
          {action === 'decision' ? (
            <>
              <Field label="Decisión"><Select value={decision} onChange={(event) => setDecision(event.target.value)}><option value="approve">Aprobar</option><option value="reject">Rechazar</option></Select></Field>
              <Field label="Monto aprobado"><Input value={amount} onChange={(event) => setAmount(event.target.value)} /></Field>
            </>
          ) : null}
          {action === 'disburse' ? (
            <>
              <Field label="Fecha de desembolso"><Input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field>
              <Field label="Método"><Select value={method} onChange={(event) => setMethod(event.target.value)}><option value="cash">Efectivo</option><option value="bank_transfer">Transferencia</option></Select></Field>
            </>
          ) : null}
        </div>
      ) : null}

      {!isDocument ? (
        <Field label={isCommittee || isPresidency ? 'Nota / sustento de la decisión' : 'Nota'} className="mt-2" required={isCommittee || isPresidency}>
          <Textarea rows={2} value={note} onChange={(event) => setNote(event.target.value)} placeholder={isCommittee ? 'Ej. Aprobado con informe favorable…' : isPresidency ? 'Ej. Aprobación final conforme al acta…' : undefined} />
        </Field>
      ) : null}

      {fileError ? <p className="mt-2 text-xs font-medium text-[var(--destructive)]">{fileError}</p> : null}

      <div className="mt-2 flex justify-end gap-2">
        <Button size="sm" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button size="sm" loading={loading} onClick={submit}>Confirmar</Button>
      </div>
    </div>
  )
}

function ApplicationDialog({
  open,
  onClose,
  policies,
  canSeeAll,
  ownMemberId,
}: {
  open: boolean
  onClose: () => void
  policies: CreditPolicy[]
  canSeeAll: boolean
  ownMemberId?: string
}) {
  const members = useMembers({ page: 1, limit: 100, sort: 'memberCode:asc' }, canSeeAll)
  const mutation = useCreateCreditApplication()
  const form = useZodForm(applicationSchema, {
    memberId: ownMemberId ?? '',
    policyId: policies[0]?.policy.id ?? '',
    amount: policies[0]?.policy.minAmount ?? '400.00',
    termMonths: String(policies[0]?.policy.minTermMonths ?? 4),
    purpose: '',
    monthlyIncome: '',
    monthlyExpenses: '',
    monthlyDebts: '',
    observations: '',
    submit: false,
  })

  function submit() {
    const parsed = form.validate()
    if (!parsed) return
    mutation.mutate(
      {
        memberId: parsed.memberId,
        policyId: parsed.policyId,
        amount: parsed.amount,
        termMonths: parsed.termMonths,
        purpose: parsed.purpose,
        monthlyIncome: parsed.monthlyIncome || undefined,
        monthlyExpenses: parsed.monthlyExpenses || undefined,
        monthlyDebts: parsed.monthlyDebts || undefined,
        observations: parsed.observations || undefined,
        submit: false,
        documentIds: [],
      },
      { onSuccess: onClose },
    )
  }

  return (
    <Modal open={open} onClose={onClose} title="Nueva solicitud de crédito" description="La solicitud se crea en borrador para cargar el checklist (Solicitud, Cédula y Planilla de luz) y luego presentarla al Comité." size="lg" footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button loading={mutation.isPending} onClick={submit}>Crear solicitud</Button></>}>
      <div className="space-y-4">
        {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
        <FormGrid>
          <Field label="Socio" required error={form.errors.memberId}>
            {canSeeAll ? <Select value={form.values.memberId} onChange={(event) => form.setValue('memberId', event.target.value)}><option value="">Selecciona…</option>{(members.data?.data ?? []).map((member) => <option key={member.id} value={member.id}>{member.memberCode} · {member.name}</option>)}</Select> : <Input value={form.values.memberId} readOnly />}
          </Field>
          <Field label="Política" required error={form.errors.policyId}><Select value={form.values.policyId} onChange={(event) => form.setValue('policyId', event.target.value)}><option value="">Selecciona…</option>{policies.map((policy) => <option key={policy.policy.id} value={policy.policy.id}>{policy.code} · v{policy.policy.version}</option>)}</Select></Field>
          <Field label="Monto" required error={form.errors.amount}><Input value={form.values.amount} onChange={(event) => form.setValue('amount', event.target.value)} /></Field>
          <Field label="Plazo (meses)" required error={form.errors.termMonths}><Input type="number" value={form.values.termMonths} onChange={(event) => form.setValue('termMonths', event.target.value)} /></Field>
          <Field label="Ingreso mensual"><Input value={form.values.monthlyIncome} onChange={(event) => form.setValue('monthlyIncome', event.target.value)} /></Field>
          <Field label="Egresos mensuales"><Input value={form.values.monthlyExpenses} onChange={(event) => form.setValue('monthlyExpenses', event.target.value)} /></Field>
          <Field label="Deudas mensuales"><Input value={form.values.monthlyDebts} onChange={(event) => form.setValue('monthlyDebts', event.target.value)} /></Field>
          <Field label="Estado inicial" hint="La solicitud nace en borrador. Luego registra el checklist documental y preséntala al Comité.">
            <Input value="Borrador · checklist documental pendiente" readOnly className="bg-[var(--muted)]" />
          </Field>
        </FormGrid>
        <Field label="Destino del crédito" required error={form.errors.purpose}><Textarea rows={2} value={form.values.purpose} onChange={(event) => form.setValue('purpose', event.target.value)} /></Field>
        <Field label="Observaciones" error={form.errors.observations}><Textarea rows={2} value={form.values.observations} onChange={(event) => form.setValue('observations', event.target.value)} /></Field>
      </div>
    </Modal>
  )
}

function LoanDetailModal({ loanId, onClose }: { loanId: string; onClose: () => void }) {
  const loan = useCreditLoan(loanId)
  const member = useMemberDetail(loan.data?.member.id ?? null)
  const schedule = useLoanSchedule(loanId)
  const accruals = useLoanAccruals(loanId)
  const receipts = useLoanReceipts(loanId)
  const pay = usePayLoan(loanId)
  const simulate = useSimulateAccruals(loanId)
  const extensions = useExtensionRequests({ page: 1, limit: 20, loanId })
  const createExtension = useCreateExtensionRequest()
  const reviewExtension = useReviewExtensionRequest()
  const [payOpen, setPayOpen] = useState(false)
  const [extensionInstallment, setExtensionInstallment] = useState<LoanInstallment | null>(null)
  const [reviewingExtension, setReviewingExtension] = useState<PaymentExtensionRequest | null>(null)
  const [receiptDetailId, setReceiptDetailId] = useState<string | null>(null)
  const [cutoff, setCutoff] = useState(todayIso())
  const canRequestExtension = useAuthStore((state) =>
    state.canAny(['loans.collect', 'loans.evaluate', 'loans.request-documents', 'members.manage']),
  )
  const canReviewExtension = useAuthStore((state) =>
    state.canAny(['loans.committee_approve', 'loans.presidency_approve', 'loans.collect', 'members.manage']),
  )
  const phone =
    member.data?.contacts.find(
      (contact) => contact.kind === 'phone' || contact.kind === 'mobile',
    )?.value ?? null

  return (
    <Modal open onClose={onClose} title={loan.data ? `${loan.data.loanNumber} · ${statusLabel(loan.data.status)}` : 'Crédito'} description={loan.data ? `${loan.data.member.name} · ${loan.data.member.memberCode} · ${creditRateLabel(loan.data.modalidadPago, loan.data.tasaInteresAplicada)}` : undefined} size="xl">
      {loan.isPending ? <LoadingState /> : loan.isError ? <ErrorState message={getErrorMessage(loan.error)} onRetry={() => loan.refetch()} /> : loan.data ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 text-[11.5px] sm:grid-cols-4">
            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Total prestado</p><p className="mt-1 font-semibold tabular-nums">{money(loan.data.principalOriginal)}</p></div>
            <div className="rounded-lg border border-[#cfe6da] bg-[#f2f9f5] p-3"><p className="text-[10.5px] text-[#3f6b58]">Total intereses proyectados</p><p className="mt-1 font-semibold text-[#1b6b4a] tabular-nums">{money(loan.data.summary.totalInterest)}</p></div>
            <div className="rounded-lg border border-[#cfe6da] bg-[#f2f9f5] p-3"><p className="text-[10.5px] text-[#3f6b58]">Total ya pagado (capital + interés)</p><p className="mt-1 font-semibold text-[#1b6b4a] tabular-nums">{money(loan.data.summary.totalPaid)}</p></div>
            <div className="rounded-lg border border-[#eeddbe] bg-[#fbf3e5] p-3"><p className="text-[10.5px] text-[#8f6a2e]">Saldo restante pendiente</p><p className="mt-1 font-semibold text-[#94651f] tabular-nums">{money(loan.data.summary.remainingPayable ?? loan.data.totalOutstanding)}</p></div>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11.5px] sm:grid-cols-4">
            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Socio</p><p className="mt-1 font-semibold">{loan.data.member.name} · {loan.data.member.memberCode}</p></div>
            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Modalidad</p><p className="mt-1 font-semibold">{statusLabel(loan.data.modalidadPago)}</p><p className="text-[10.5px] text-[var(--muted-foreground)]">Tasa: {ratePercent(loan.data.tasaInteresAplicada)} mensual</p></div>
            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Capital pendiente</p><p className="mt-1 font-semibold tabular-nums">{money(loan.data.principalOutstanding)}</p></div>
            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Interés pendiente proyectado</p><p className="mt-1 font-semibold tabular-nums">{money(loan.data.summary.remainingInterest)}</p></div>
          </div>
          <p className="text-xs text-[var(--muted-foreground)]">Cuotas: {loan.data.summary.paidInstallments}/{loan.data.summary.installments} pagadas · Próximo vencimiento {dateOnly(loan.data.summary.nextDueOn)} · Método: {statusLabel(loan.data.amortizationMethod)}</p>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" icon={<HandCoins size={14} />} onClick={() => setPayOpen(true)}>Registrar pago</Button>
            <Button size="sm" variant="secondary" loading={simulate.isPending} onClick={() => simulate.mutate({ cutoffDate: cutoff })}>Generar devengos</Button>
            <Input className="h-8 w-40" type="date" value={cutoff} onChange={(event) => setCutoff(event.target.value)} aria-label="Fecha de corte" />
          </div>

          {simulate.isError ? <Alert tone="error">{getErrorMessage(simulate.error)}</Alert> : null}
          {simulate.isSuccess ? <Alert tone="success">Devengos generados hasta {cutoff}.</Alert> : null}
          {pay.isError ? <Alert tone="error">{getErrorMessage(pay.error)}</Alert> : null}

          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-700">
              Cronograma · Socio: {loan.data.member.name} ({loan.data.member.memberCode}) · Tasa:{' '}
              {ratePercent(loan.data.tasaInteresAplicada)} mensual ·{' '}
              {creditRateLabel(loan.data.modalidadPago, loan.data.tasaInteresAplicada)} · Plazo:{' '}
              {loan.data.termMonths} cuotas
            </p>
            <LoanTable
              items={schedule.data?.data ?? []}
              loanNumber={loan.data.loanNumber}
              memberName={loan.data.member.name}
              memberCode={loan.data.member.memberCode}
              phone={phone}
              canRequestExtension={canRequestExtension}
              onRequestExtension={(installment) => setExtensionInstallment(installment)}
            />
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-white p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">Solicitudes de justificación de no pago / prórroga</p>
                <p className="text-[11px] text-[var(--muted-foreground)]">Se registran sobre cuotas vencidas o por vencer antes de ejecutar cualquier descuento automático contra ahorros o garantías.</p>
              </div>
              <Badge tone="gray">{extensions.data?.meta.total ?? 0} solicitud(es)</Badge>
            </div>
            {extensions.isError ? <Alert tone="error">{getErrorMessage(extensions.error)}</Alert> : null}
            {(extensions.data?.data ?? []).length === 0 ? (
              <p className="text-xs text-[var(--muted-foreground)]">Sin solicitudes de prórroga para este crédito. Usa el botón “Prórroga” en una cuota del cronograma.</p>
            ) : (
              <div className="max-h-56 space-y-2 overflow-auto">
                {(extensions.data?.data ?? []).map((request) => (
                  <div key={request.id} className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-[var(--border)] bg-[#fafbfa] px-2.5 py-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold">Cuota #{request.installmentNo} · vence {dateOnly(request.dueOn)}</p>
                      <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">{request.reason}</p>
                      <p className="mt-0.5 text-[10.5px] text-[var(--muted-foreground)]">
                        {request.requestedDueOn ? `Nueva fecha solicitada: ${dateOnly(request.requestedDueOn)} · ` : ''}
                        {request.documentReference ? `Ref. ${request.documentReference} · ` : ''}
                        Registrada {dateTime(request.requestedAt)}
                        {request.reviewNote ? ` · Revisión: ${request.reviewNote}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge tone={request.status === 'aprobada' ? 'green' : request.status === 'rechazada' ? 'red' : 'amber'}>{statusLabel(request.status)}</Badge>
                      {request.status === 'pendiente' && canReviewExtension ? (
                        <Button size="sm" variant="secondary" onClick={() => setReviewingExtension(request)}>Revisar</Button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">Devengos</p>
            <div className="max-h-48 overflow-auto rounded-lg border border-[var(--border)]">
              {(accruals.data?.data ?? []).length === 0 ? <p className="p-3 text-xs text-[var(--muted-foreground)]">Sin devengos.</p> : (accruals.data?.data ?? []).map((item: LoanAccrual) => (
                <div key={item.id} className="flex items-center justify-between border-b border-[var(--border)] px-2.5 py-1.5 text-xs last:border-0">
                  <span>{item.periodStart} → {item.periodEnd} · {money(item.accruedAmount)}</span>
                  <Badge tone={item.status === 'paid' ? 'green' : item.status === 'overdue' ? 'red' : 'amber'}>{statusLabel(item.status)}</Badge>
                </div>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">Comprobantes</p>
            {(receipts.data?.data ?? []).length === 0 ? <p className="text-xs text-[var(--muted-foreground)]">Sin pagos registrados.</p> : (receipts.data?.data ?? []).map((receipt) => (
              <button
                key={receipt.id}
                type="button"
                className="flex w-full items-center justify-between border-b border-[var(--border)] py-1.5 text-left text-xs last:border-0 hover:bg-[var(--muted)]"
                onClick={() => setReceiptDetailId(receipt.id)}
              >
                <span className="font-mono font-semibold text-[var(--primary)]">{receipt.receiptNumber}</span>
                <span>{money(receipt.amount)}</span>
                <span className="text-[var(--muted-foreground)]">{dateOnly(receipt.receivedOn)}</span>
              </button>
            ))}
          </div>

          {payOpen ? <PayLoanForm loading={pay.isPending} onClose={() => setPayOpen(false)} onSubmit={(input) => pay.mutate(input, { onSuccess: () => setPayOpen(false) })} /> : null}
          {extensionInstallment ? (
            <Modal open onClose={() => setExtensionInstallment(null)} title={`Solicitud de prórroga · Cuota #${extensionInstallment.installmentNo}`} description={`Vence ${dateOnly(extensionInstallment.dueOn)} · cuota ${money(extensionInstallment.plannedPayment)}. Adjunta el motivo y una referencia o documento.`} size="md">
              <ExtensionRequestForm
                loading={createExtension.isPending}
                error={createExtension.isError ? getErrorMessage(createExtension.error) : ''}
                onCancel={() => setExtensionInstallment(null)}
                onSubmit={(input) => createExtension.mutate({ loanId, installmentId: extensionInstallment.id, input }, { onSuccess: () => setExtensionInstallment(null) })}
              />
            </Modal>
          ) : null}
          {reviewingExtension ? (
            <Modal open onClose={() => setReviewingExtension(null)} title={`Revisar prórroga · Cuota #${reviewingExtension.installmentNo}`} description={`${reviewingExtension.member.name} · ${reviewingExtension.loanNumber}`} size="md">
              <ReviewExtensionForm
                loading={reviewExtension.isPending}
                error={reviewExtension.isError ? getErrorMessage(reviewExtension.error) : ''}
                reason={reviewingExtension.reason}
                onCancel={() => setReviewingExtension(null)}
                onSubmit={(input) => reviewExtension.mutate({ requestId: reviewingExtension.id, input }, { onSuccess: () => setReviewingExtension(null) })}
              />
            </Modal>
          ) : null}
          <ReceiptDetailModal receiptId={receiptDetailId} onClose={() => setReceiptDetailId(null)} />
        </div>
      ) : null}
    </Modal>
  )
}

function LoanTable({
  items,
  loanNumber,
  memberName,
  memberCode,
  phone,
  canRequestExtension,
  onRequestExtension,
}: {
  items: LoanInstallment[]
  loanNumber: string
  memberName: string
  memberCode: string
  phone: string | null
  canRequestExtension: boolean
  onRequestExtension: (installment: LoanInstallment) => void
}) {
  if (items.length === 0) return <p className="text-xs text-[var(--muted-foreground)]">Sin cronograma.</p>

  function remindInstallment(item: LoanInstallment) {
    sendWhatsAppMessage({
      phone,
      memberName,
      message: buildLoanReminderWhatsAppMessage({
        memberName,
        memberCode,
        loanNumber,
        installmentNo: item.installmentNo,
        dueOn: dateOnly(item.dueOn),
        principal: money(item.plannedPrincipal),
        interest: money(item.plannedInterest),
        penalty:
          item.status === 'overdue'
            ? 'Aplicable según la política vigente (no registrada en el cronograma)'
            : 'No aplica',
        total: money(item.plannedPayment),
        status: installmentStatusLabel(item.status),
      }),
    })
  }

  return (
    <div className="max-h-64 overflow-y-auto overflow-x-hidden rounded-xl border border-[var(--border)]">
      <div className="hidden md:block">
        <Table className="table-fixed">
          <TableHeader className="sticky top-0 z-10 shadow-[inset_0_-1px_0_var(--border)]">
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-[7%] px-2">#</TableHead>
              <TableHead className="w-[17%] px-2">Fecha</TableHead>
              <TableHead className="w-[14%] px-2 text-right">Capital</TableHead>
              <TableHead className="w-[13%] px-2 text-right">Interés</TableHead>
              <TableHead className="w-[14%] px-2 text-right">Cuota</TableHead>
              <TableHead className="w-[15%] px-2 text-right">Saldo</TableHead>
              <TableHead className="w-[12%] px-2">Estado</TableHead>
              <TableHead className="w-[8%] px-2 text-right" aria-label="Acciones" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="px-2 py-2 font-semibold text-slate-950">
                  {item.installmentNo}
                </TableCell>
                <TableCell className="px-2 py-2 text-[11.5px] text-slate-800">
                  {dateOnly(item.dueOn)}
                </TableCell>
                <TableCell className="px-2 py-2 text-right tabular-nums text-slate-950">
                  {money(item.plannedPrincipal)}
                </TableCell>
                <TableCell className="px-2 py-2 text-right tabular-nums text-slate-950">
                  {money(item.plannedInterest)}
                </TableCell>
                <TableCell className="px-2 py-2 text-right font-semibold tabular-nums text-slate-950">
                  {money(item.plannedPayment)}
                </TableCell>
                <TableCell className="px-2 py-2 text-right font-semibold tabular-nums text-[var(--green-dark)]">
                  {money(item.closingPrincipal)}
                </TableCell>
                <TableCell className="px-2 py-2">
                  <div className="flex flex-col items-start gap-1">
                    <Badge
                      tone={
                        item.status === 'paid'
                          ? 'green'
                          : item.status === 'overdue'
                            ? 'red'
                            : 'amber'
                      }
                    >
                      {installmentStatusLabel(item.status)}
                    </Badge>
                    {item.extensionRequest ? (
                      <span className="text-[10px] leading-tight text-slate-600">
                        Prórroga: {statusLabel(item.extensionRequest.status)}
                      </span>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell className="px-2 py-2 text-right">
                  {item.status !== 'paid' ? (
                    <div className="flex items-center justify-end gap-1">
                      {canRequestExtension && item.status !== 'waived' ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          className="h-7 w-7 px-0"
                          icon={<Paperclip size={13} />}
                          title="Registrar solicitud de justificación de no pago o prórroga"
                          aria-label="Registrar solicitud de prórroga"
                          onClick={() => onRequestExtension(item)}
                        />
                      ) : null}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 w-7 px-0"
                        icon={<MessageCircle size={13} />}
                        title="Recordar cuota por WhatsApp"
                        aria-label="Recordar cuota por WhatsApp"
                        onClick={() => remindInstallment(item)}
                      />
                    </div>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="space-y-2 p-3 md:hidden">
        {items.map((item) => (
          <div
            key={item.id}
            className="rounded-lg border border-[var(--border)] bg-white p-3 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-slate-950">
                Cuota {item.installmentNo} · {dateOnly(item.dueOn)}
              </p>
              <Badge
                tone={
                  item.status === 'paid'
                    ? 'green'
                    : item.status === 'overdue'
                      ? 'red'
                      : 'amber'
                }
              >
                {installmentStatusLabel(item.status)}
              </Badge>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 tabular-nums">
              <span className="text-slate-600">Capital</span>
              <span className="text-right font-medium text-slate-950">
                {money(item.plannedPrincipal)}
              </span>
              <span className="text-slate-600">Interés</span>
              <span className="text-right font-medium text-slate-950">
                {money(item.plannedInterest)}
              </span>
              <span className="text-slate-600">Cuota</span>
              <span className="text-right font-semibold text-slate-950">
                {money(item.plannedPayment)}
              </span>
              <span className="text-slate-600">Saldo</span>
              <span className="text-right font-semibold text-[var(--green-dark)]">
                {money(item.closingPrincipal)}
              </span>
            </div>
            {item.extensionRequest ? (
              <p className="mt-2 text-[10.5px] text-slate-600">
                Prórroga: {statusLabel(item.extensionRequest.status)}
              </p>
            ) : null}
            {item.status !== 'paid' ? (
              <div className="mt-3 flex flex-wrap justify-end gap-2">
                {canRequestExtension && item.status !== 'waived' ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Paperclip size={13} />}
                    onClick={() => onRequestExtension(item)}
                  >
                    Prórroga
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="ghost"
                  icon={<MessageCircle size={13} />}
                  onClick={() => remindInstallment(item)}
                >
                  Recordar cuota
                </Button>
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  )
}

function ExtensionRequestForm({
  loading,
  error,
  onCancel,
  onSubmit,
}: {
  loading: boolean
  error: string
  onCancel: () => void
  onSubmit: (input: Record<string, unknown>) => void
}) {
  const form = useZodForm(extensionRequestSchema, {
    reason: '',
    requestedDueOn: '',
    documentReference: '',
  })
  const [fileData, setFileData] = useState<{ fileName: string; contentType: string; contentBase64: string } | null>(null)
  const [fileError, setFileError] = useState('')

  function handleFile(file: File | undefined) {
    setFileError('')
    if (!file) {
      setFileData(null)
      return
    }
    if (file.size > 700 * 1024) {
      setFileError('El archivo supera 700 KB.')
      return
    }
    if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFileError('Formato no permitido. Usa PDF, JPG, PNG o WEBP.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setFileData({
        fileName: file.name,
        contentType: file.type,
        contentBase64: String(reader.result ?? ''),
      })
    }
    reader.readAsDataURL(file)
  }

  function submit() {
    const parsed = form.validate()
    if (!parsed) return
    onSubmit({
      reason: parsed.reason,
      requestedDueOn: parsed.requestedDueOn || undefined,
      documentReference: parsed.documentReference || undefined,
      ...(fileData ?? {}),
    })
  }

  return (
    <div className="space-y-3">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <Field label="Motivo / justificación de no pago" required error={form.errors.reason}>
        <Textarea rows={3} value={form.values.reason} onChange={(event) => form.setValue('reason', event.target.value)} placeholder="Explica la situación y el compromiso de pago…" />
      </Field>
      <FormGrid>
        <Field label="Nueva fecha de pago solicitada" error={form.errors.requestedDueOn}>
          <Input type="date" value={form.values.requestedDueOn} onChange={(event) => form.setValue('requestedDueOn', event.target.value)} />
        </Field>
        <Field label="Referencia del documento" error={form.errors.documentReference}>
          <Input value={form.values.documentReference} onChange={(event) => form.setValue('documentReference', event.target.value)} placeholder="Ej. solicitud manuscrita, certificado médico…" />
        </Field>
      </FormGrid>
      <Field label="Adjuntar documento" hint="Opcional. PDF o imagen hasta 700 KB.">
        <input
          type="file"
          accept=".pdf,image/jpeg,image/png,image/webp"
          className="block w-full rounded-lg border border-[var(--input)] bg-white px-3 py-2 text-xs"
          onChange={(event) => handleFile(event.target.files?.[0])}
        />
      </Field>
      {fileData ? <p className="text-[11px] text-[var(--primary)]">Archivo listo: {fileData.fileName}</p> : null}
      {fileError ? <p className="text-xs font-medium text-[var(--destructive)]">{fileError}</p> : null}
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button size="sm" loading={loading} onClick={submit}>Registrar solicitud</Button>
      </div>
    </div>
  )
}

function ReviewExtensionForm({
  loading,
  error,
  reason,
  onCancel,
  onSubmit,
}: {
  loading: boolean
  error: string
  reason: string
  onCancel: () => void
  onSubmit: (input: Record<string, unknown>) => void
}) {
  const [decision, setDecision] = useState('approve')
  const [note, setNote] = useState('')
  return (
    <div className="space-y-3">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="rounded-lg bg-[var(--muted)] p-3 text-xs">{reason}</div>
      <FormGrid>
        <Field label="Decisión" required>
          <Select value={decision} onChange={(event) => setDecision(event.target.value)}>
            <option value="approve">Aprobar prórroga</option>
            <option value="reject">Rechazar prórroga</option>
          </Select>
        </Field>
      </FormGrid>
      <Field label="Nota de revisión" required>
        <Textarea rows={2} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Sustento de la decisión…" />
      </Field>
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button
          size="sm"
          loading={loading}
          disabled={note.trim().length < 3}
          onClick={() => onSubmit({ decision, note: note.trim() })}
        >
          Registrar decisión
        </Button>
      </div>
    </div>
  )
}

function PayLoanForm({ loading, onClose, onSubmit }: { loading: boolean; onClose: () => void; onSubmit: (input: Record<string, unknown>) => void }) {
  const form = useZodForm(loanPaymentSchema, {
    amount: '10.00',
    method: 'cash',
    paidAt: todayIso(),
    externalReference: '',
    note: '',
  })

  function submit() {
    const parsed = form.validate()
    if (!parsed) return
    onSubmit({
      amount: parsed.amount,
      method: parsed.method,
      paidAt: parsed.paidAt || undefined,
      externalReference: parsed.externalReference || undefined,
      note: parsed.note || undefined,
    })
  }

  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--muted)] p-3">
      <FormGrid>
        <Field label="Monto" required error={form.errors.amount}><Input value={form.values.amount} onChange={(event) => form.setValue('amount', event.target.value)} /></Field>
        <Field label="Método"><Select value={form.values.method} onChange={(event) => form.setValue('method', event.target.value)}>{['cash', 'bank_transfer', 'bank_deposit', 'card', 'check', 'other'].map((method) => <option key={method} value={method}>{statusLabel(method)}</option>)}</Select></Field>
        <Field label="Fecha de pago"><Input type="date" value={form.values.paidAt} onChange={(event) => form.setValue('paidAt', event.target.value)} /></Field>
        <Field label="Referencia"><Input value={form.values.externalReference} onChange={(event) => form.setValue('externalReference', event.target.value)} /></Field>
      </FormGrid>
      <div className="mt-2 flex justify-end gap-2"><Button size="sm" variant="secondary" onClick={onClose}>Cancelar</Button><Button size="sm" loading={loading} onClick={submit}>Pagar</Button></div>
    </div>
  )
}

function PolicyDialog({ open, policy, onClose }: { open: boolean; policy?: CreditPolicy | null; onClose: () => void }) {
  const createMutation = useCreateCreditPolicy()
  const updateMutation = useUpdateCreditPolicy()
  const editing = Boolean(policy)
  const mutation = editing ? updateMutation : createMutation
  const source = policy?.policy
  const form = useZodForm(policySchema, {
    code: policy?.code ?? '',
    name: policy?.name ?? '',
    description: policy?.description ?? '',
    minAmount: source?.minAmount ?? '400.00',
    maxAmount: source?.maxAmount ?? '400.00',
    minTermMonths: String(source?.minTermMonths ?? 4),
    maxTermMonths: String(source?.maxTermMonths ?? 4),
    interestRatePercent: source?.interestRatePercent ?? '16.000000',
    interestRatePeriod: (source?.interestRatePeriod as 'annual' | 'monthly') ?? 'annual',
    amortizationMethod: (source?.amortizationMethod as 'french' | 'constant_principal' | 'simple_interest' | 'outstanding_balance') ?? 'french',
    paymentFrequencyMonths: String(source?.paymentFrequencyMonths ?? 1),
    minMembershipMonths: String(source?.minMembershipMonths ?? 0),
    minContributionMonths: String(source?.minContributionMonths ?? 0),
    contributionLookbackMonths: String(source?.contributionLookbackMonths ?? 12),
    maxActiveLoans: String(source?.maxActiveLoans ?? 2),
    requireGuarantor: source?.requireGuarantor ?? false,
    limitBySavings: source?.limitBySavings ?? false,
    savingsMultiplier: source?.savingsMultiplier ?? '',
    limitByPaymentCapacity: source?.limitByPaymentCapacity ?? false,
    paymentCapacityRatio: source?.paymentCapacityRatio ?? '0.300000',
  })

  function submit() {
    const parsed = form.validate()
    if (!parsed) return
    const payload = {
      ...parsed,
      description: parsed.description || undefined,
      savingsMultiplier: parsed.savingsMultiplier || null,
      allowedTermMonths: null,
      effectiveFrom: todayIso(),
    }
    if (policy) {
      updateMutation.mutate(
        { policyVersionId: policy.policy.id, input: { ...payload, active: policy.active } },
        { onSuccess: onClose },
      )
    } else {
      createMutation.mutate({ ...payload, active: true }, { onSuccess: onClose })
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Editar tipo de crédito' : 'Nuevo tipo de crédito'} description={editing ? 'Se crea una nueva versión de la política. Los créditos y solicitudes existentes conservan su versión original.' : 'Se crea el producto y la versión 1 de la política. Podrás editarlo o desactivarlo cuando lo necesites.'} size="lg" footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button loading={mutation.isPending} onClick={submit}>{editing ? 'Guardar nueva versión' : 'Crear tipo de crédito'}</Button></>}>
      <div className="space-y-4">
        {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
        <FormGrid>
          <Field label="Código" required error={form.errors.code}><Input value={form.values.code} onChange={(event) => form.setValue('code', event.target.value)} /></Field>
          <Field label="Nombre" required error={form.errors.name}><Input value={form.values.name} onChange={(event) => form.setValue('name', event.target.value)} /></Field>
          <Field label="Monto mínimo" required error={form.errors.minAmount}><Input value={form.values.minAmount} onChange={(event) => form.setValue('minAmount', event.target.value)} /></Field>
          <Field label="Monto máximo" required error={form.errors.maxAmount}><Input value={form.values.maxAmount} onChange={(event) => form.setValue('maxAmount', event.target.value)} /></Field>
          <Field label="Plazo mínimo" required error={form.errors.minTermMonths}><Input type="number" value={form.values.minTermMonths} onChange={(event) => form.setValue('minTermMonths', event.target.value)} /></Field>
          <Field label="Plazo máximo" required error={form.errors.maxTermMonths}><Input type="number" value={form.values.maxTermMonths} onChange={(event) => form.setValue('maxTermMonths', event.target.value)} /></Field>
          <Field label="Tasa (%)" required error={form.errors.interestRatePercent}><Input value={form.values.interestRatePercent} onChange={(event) => form.setValue('interestRatePercent', event.target.value)} /></Field>
          <Field label="Periodo de tasa"><Select value={form.values.interestRatePeriod} onChange={(event) => form.setValue('interestRatePeriod', event.target.value as 'monthly' | 'annual')}><option value="monthly">Mensual</option><option value="annual">Anual</option></Select></Field>
          <Field label="Amortización"><Select value={form.values.amortizationMethod} onChange={(event) => form.setValue('amortizationMethod', event.target.value as 'french' | 'constant_principal' | 'simple_interest' | 'outstanding_balance')}>{['french', 'constant_principal', 'simple_interest', 'outstanding_balance'].map((method) => <option key={method} value={method}>{statusLabel(method)}</option>)}</Select></Field>
          <Field label="Frecuencia (meses)"><Select value={form.values.paymentFrequencyMonths} onChange={(event) => form.setValue('paymentFrequencyMonths', event.target.value)}>{[1, 2, 3, 6, 12].map((months) => <option key={months} value={months}>{months}</option>)}</Select></Field>
          <Field label="Antigüedad mínima"><Input type="number" value={form.values.minMembershipMonths} onChange={(event) => form.setValue('minMembershipMonths', event.target.value)} /></Field>
          <Field label="Periodos completos"><Input type="number" value={form.values.minContributionMonths} onChange={(event) => form.setValue('minContributionMonths', event.target.value)} /></Field>
          <Field label="Lookback (meses)"><Input type="number" value={form.values.contributionLookbackMonths} onChange={(event) => form.setValue('contributionLookbackMonths', event.target.value)} /></Field>
          <Field label="Máx. créditos activos"><Input type="number" value={form.values.maxActiveLoans} onChange={(event) => form.setValue('maxActiveLoans', event.target.value)} /></Field>
          <Field label="Factor capacidad"><Input value={form.values.paymentCapacityRatio} onChange={(event) => form.setValue('paymentCapacityRatio', event.target.value)} /></Field>
          <Field label="Requiere garante"><Select value={form.values.requireGuarantor ? 'true' : 'false'} onChange={(event) => form.setValue('requireGuarantor', event.target.value === 'true')}><option value="false">No</option><option value="true">Sí</option></Select></Field>
        </FormGrid>
        <Field label="Descripción"><Textarea rows={2} value={form.values.description} onChange={(event) => form.setValue('description', event.target.value)} /></Field>
      </div>
    </Modal>
  )
}
