import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  FilePlus,
  HandCoins,
  MessageCircle,
  Paperclip,
  Pencil,
  Plus,
  Power,
  Receipt,
  ScrollText,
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
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FormGrid,
  Input,
  Label,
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
  useLoanSchedule,
  useManagementApplications,
  useManagementReview,
  useNominaCuotas,
  useSetCreditPolicyStatus,
  useUpdateCreditPolicy,
} from '@/features/credit/hooks'
import type {
  CreditAdminApplication,
  CreditApplicationDetail,
  CreditCommitteeVote,
  CreditCommitteeVoteValue,
  CreditLoanSummary,
  CreditPolicy,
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
import { cn } from '@/lib/utils'
import {
  buildCreditApprovedWhatsAppMessage,
  creditModalityLabel,
  sendWhatsAppMessage,
} from '@/lib/whatsapp'
import { useAuthStore } from '@/stores/useAuthStore'
import CreditRequestForm from '@/features/credit/CreditRequestForm'
import { useConfiguration } from '@/features/configuration/hooks'
import type { CommitteeMember, SystemConfiguration } from '@/features/configuration/api'
import {
  SignedDocumentPanel,
  downloadApplicationPdf,
} from '@/features/credit/CreditWorkflow'
import { SupportDocumentsCard } from '@/features/credit/SupportDocumentsCard'
import { MemberStandingCard } from '@/features/credit/MemberStandingCard'
import { CreditRequestPdfActions } from '@/features/credit/CreditRequestPdfActions'
import {
  downloadCommitteeDocuments,
  type CommitteeDocumentKind,
} from '@/features/credit/creditDocuments'
import { amountToSpanishWords } from '@/features/credit/committeeDocumentsPdf'

type AdminTab = 'solicitud' | 'comite' | 'gerencia' | 'nomina' | 'catalogo'
type DetailMode = 'comite' | 'gerencia'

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

function ViabilityBadge({
  viability,
}: {
  viability: CreditAdminApplication['viability']
}) {
  if (!viability) return <Badge tone="gray">Sin dictamen</Badge>
  return (
    <div className="flex flex-col items-start gap-1" title={viability.reasons.join(' ')}>
      <Badge tone={viability.viable ? 'green' : 'red'}>
        {viability.viable ? 'Viable' : 'No viable'}
      </Badge>
      <span className="text-[10.5px] font-medium text-slate-600">
        Antigüedad: {viability.monthsAsMember}/{viability.minMembershipMonths} meses
      </span>
    </div>
  )
}

export default function CreditAdminPage() {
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
    if (canCommittee) {
      items.push({ key: 'comite', label: 'Comité / Mesa de Crédito', icon: <Users size={14} /> })
    }
    if (canManagement) {
      items.push({ key: 'gerencia', label: 'Gerencia y Desembolso', icon: <HandCoins size={14} /> })
    }
    if (canNomina) {
      items.push({ key: 'nomina', label: 'Nómina de cobros', icon: <Receipt size={14} /> })
    }
    if (canCatalog) {
      items.push({ key: 'catalogo', label: 'Catálogo de Créditos', icon: <ScrollText size={14} /> })
    }
    return items
  }, [canCommittee, canManagement, canNomina, canCatalog])

  const [requestedTab, setRequestedTab] = useState<AdminTab>('solicitud')
  const activeTab = tabs.some((item) => item.key === requestedTab) ? requestedTab : tabs[0]?.key ?? null

  if (tabs.length === 0 || !activeTab) {
    return (
      <div>
        <PageHeader
          eyebrow="Panel administrativo · Crédito y cartera"
          title="Créditos"
          description="Módulo de créditos con separación de roles: Comité, Gerencia/Desembolso, Nómina y Catálogo."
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
        description="Solicitud de crédito oficial, Comité dictamina, Gerencia aprueba y contabilidad desembolsa. Catálogo dinámico de productos."
      />

      <Tabs
        items={tabs}
        value={activeTab}
        onChange={(key) => setRequestedTab(key as AdminTab)}
        className="mb-4"
      />

      {activeTab === 'solicitud' ? <CreditRequestForm /> : null}
      {activeTab === 'comite' ? <CommitteeTab /> : null}
      {activeTab === 'gerencia' ? <ManagementTab /> : null}
      {activeTab === 'nomina' ? <NominaTab /> : null}
      {activeTab === 'catalogo' ? <CatalogTab /> : null}
    </div>
  )
}

/* ======================================================================== */
/* Comité / Mesa de Crédito                                                 */
/* ======================================================================== */

function WorkflowApplicationsTable({
  rows,
  emptyTitle,
  emptyDescription,
  actionLabel,
  onAction,
  actionIcon,
  actionVariant = () => 'secondary',
  showViability = false,
  showDecision = false,
}: {
  rows: CreditAdminApplication[]
  emptyTitle: string
  emptyDescription: string
  actionLabel: (row: CreditAdminApplication) => string
  onAction: (row: CreditAdminApplication) => void
  actionIcon?: (row: CreditAdminApplication) => ReactNode
  actionVariant?: (row: CreditAdminApplication) => 'primary' | 'secondary'
  showViability?: boolean
  showDecision?: boolean
}) {
  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />
  }

  return (
    <>
      <div className="hidden p-4 md:block">
        <div className="overflow-hidden rounded-xl border border-[var(--border)]">
          <Table className="table-fixed">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-[21%]">Solicitud</TableHead>
                <TableHead className="w-[25%]">Socio</TableHead>
                <TableHead className="w-[17%] text-right">Monto</TableHead>
                <TableHead className="w-[19%]">Estado</TableHead>
                <TableHead className="w-[18%] text-right">Acción</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="py-3">
                    <p className="break-words font-mono text-[11px] font-semibold text-slate-950">
                      {row.applicationCode}
                    </p>
                    <p className="break-words text-[11px] leading-snug text-slate-600">
                      {row.product.name}
                    </p>
                  </TableCell>
                  <TableCell className="py-3">
                    <p className="break-words font-semibold leading-snug text-slate-950">
                      {row.member.name}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      {row.member.memberCode} · {dateOnly(row.createdAt)}
                    </p>
                    {showViability ? (
                      <div className="mt-1">
                        <ViabilityBadge viability={row.viability ?? null} />
                      </div>
                    ) : null}
                    {showDecision && row.committeeDecision ? (
                      <p className="mt-1 line-clamp-2 text-[10.5px] leading-snug text-slate-600">
                        {decisionResultLabel(row.committeeDecision.decision)} ·{' '}
                        {row.committeeDecision.reason}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell className="py-3 text-right">
                    <p className="font-semibold tabular-nums text-slate-950">
                      {money(row.recommendedAmount ?? row.amountRequested)}
                    </p>
                    <p className="text-[11px] leading-snug text-slate-600">
                      {row.termMonths} meses · {modalityLabel(row.modalidadPago)}
                    </p>
                  </TableCell>
                  <TableCell className="py-3">
                    <div className="flex flex-col items-start gap-1">
                      <Badge tone={statusTone(row.status)}>{statusLabel(row.status)}</Badge>
                      {row.signedDocument ? (
                        <Badge tone="green">Documento firmado</Badge>
                      ) : row.status === 'pendiente_firma' ? (
                        <Badge tone="amber">Falta documento firmado</Badge>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell className="py-3 text-right">
                    <Button
                      size="sm"
                      variant={actionVariant(row)}
                      icon={actionIcon?.(row)}
                      className="max-w-full whitespace-normal px-2 py-1 text-left"
                      onClick={() => onAction(row)}
                    >
                      {actionLabel(row)}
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
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="break-words font-mono text-[11px] font-semibold text-slate-950">
                  {row.applicationCode}
                </p>
                <p className="break-words text-sm font-semibold leading-snug text-slate-950">
                  {row.member.name}
                </p>
                <p className="text-[11px] text-slate-600">
                  {row.member.memberCode} · {row.product.name}
                </p>
              </div>
              <Badge tone={statusTone(row.status)}>{statusLabel(row.status)}</Badge>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div>
                <p className="text-[10.5px] font-medium text-slate-600">Monto</p>
                <p className="font-semibold tabular-nums text-slate-950">
                  {money(row.recommendedAmount ?? row.amountRequested)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10.5px] font-medium text-slate-600">Plazo / Modalidad</p>
                <p className="font-medium leading-snug text-slate-950">
                  {row.termMonths} meses · {modalityLabel(row.modalidadPago)}
                </p>
              </div>
              {showViability ? (
                <div className="col-span-2">
                  <ViabilityBadge viability={row.viability ?? null} />
                </div>
              ) : null}
              {showDecision && row.committeeDecision ? (
                <div className="col-span-2 rounded-lg border border-[var(--border)] bg-[#fafbfa] p-2 text-[11px] leading-snug text-slate-700">
                  <span className="font-semibold text-slate-950">
                    {decisionResultLabel(row.committeeDecision.decision)}:
                  </span>{' '}
                  {row.committeeDecision.reason}
                </div>
              ) : null}
            </div>
            <Button
              size="sm"
              variant={actionVariant(row)}
              icon={actionIcon?.(row)}
              className="mt-3 w-full justify-center whitespace-normal"
              onClick={() => onAction(row)}
            >
              {actionLabel(row)}
            </Button>
          </Card>
        ))}
      </div>
    </>
  )
}

function CommitteeTab() {
  const query = useCommitteeApplications()
  const [detail, setDetail] = useState<{ id: string; notice?: string } | null>(null)
  const pendientes = query.data?.pendientes ?? []
  const pendientesFirma = query.data?.pendientesFirma ?? []
  const historial = query.data?.historial ?? []

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Pendientes de dictamen"
          value={number(pendientes.length)}
          tone="amber"
          icon={<Clock size={15} />}
          hint="Solicitudes en estado EN_REVISION_COMITE"
        />
        <StatCard
          label="Pendientes de firma"
          value={number(pendientesFirma.length)}
          tone="blue"
          icon={<Paperclip size={15} />}
          hint="Aprobadas por Comité · falta subir PDF firmado"
        />
        <StatCard
          label="Historial del Comité"
          value={number(historial.length)}
          tone="violet"
          icon={<BadgeCheck size={15} />}
          hint="En Gerencia, por desembolsar, desembolsadas o rechazadas"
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
              description="Solicitudes en EN_REVISION_COMITE con su dictamen de viabilidad (antigüedad mínima 3 meses). Al aprobar, la solicitud pasa a PENDIENTE_FIRMA para descargar el PDF oficial con los bloques de firma de Comité, Garante y Responsable; al rechazar, se exige motivo."
              icon={<ShieldCheck size={16} />}
              actions={<Badge tone="amber">{pendientes.length} pendientes</Badge>}
            />
            <WorkflowApplicationsTable
              rows={pendientes}
              emptyTitle="Sin solicitudes pendientes de Comité"
              emptyDescription="Las solicitudes en estado EN_REVISION_COMITE aparecerán aquí para su dictamen."
              actionLabel={() => 'Dictaminar'}
              actionIcon={() => <ShieldCheck size={13} />}
              actionVariant={() => 'primary'}
              onAction={(row) => setDetail({ id: row.id })}
              showViability
            />
          </Card>

          <Card>
            <CardHeader
              title="Pendientes de firma · descarga de PDF y subida del documento firmado"
              description="Solicitudes aprobadas por el Comité en estado PENDIENTE_FIRMA. Descarga el PDF oficial A4 con las 6 secciones y los espacios de firma de Comité de Crédito, Garante y Responsable (Socio); súbelo firmado para enviarlo a Gerencia (EN_REVISION_GERENCIA)."
              icon={<Paperclip size={16} />}
              actions={<Badge tone="blue">{pendientesFirma.length} por firmar</Badge>}
            />
            <WorkflowApplicationsTable
              rows={pendientesFirma}
              emptyTitle="Sin solicitudes pendientes de firma"
              emptyDescription="Cuando el Comité apruebe una solicitud, pasará aquí para descargar el PDF con firmas y subir el documento firmado."
              actionLabel={() => 'Firmas y PDF'}
              actionIcon={() => <Download size={13} />}
              actionVariant={() => 'primary'}
              onAction={(row) => setDetail({ id: row.id })}
            />
          </Card>

          <Card>
            <CardHeader
              title="Historial dictaminado por el Comité"
              description="Solicitudes que ya recibieron dictamen del Comité y continúan el flujo hacia Gerencia, desembolso o rechazo."
              icon={<ScrollText size={16} />}
              actions={<Badge tone="gray">{historial.length} registros</Badge>}
            />
            <WorkflowApplicationsTable
              rows={historial}
              emptyTitle="Sin historial del Comité"
              emptyDescription="Los dictámenes del Comité quedarán registrados aquí con usuario, rol, fecha y observación."
              actionLabel={() => 'Ver'}
              onAction={(row) => setDetail({ id: row.id })}
              showDecision
            />
          </Card>
        </>
      )}

      {detail ? (
        <ApplicationDetailModal
          applicationId={detail.id}
          mode="comite"
          onClose={() => setDetail(null)}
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
/* Gerencia y Desembolso                                                    */
/* ======================================================================== */

function ManagementTab() {
  const query = useManagementApplications()
  const [detail, setDetail] = useState<{ id: string; initialPanel?: ActionPanel } | null>(null)

  const enRevision = query.data?.enRevision ?? []
  const porDesembolsar = query.data?.porDesembolsar ?? query.data?.aprobadas ?? []
  const desembolsadas = query.data?.desembolsadas ?? []

  return (
    <div className="space-y-4">
      <Alert tone="info">
        Esta pestaña es exclusiva de <strong>Gerencia y Desembolso</strong>. Muestra solicitudes
        remitidas por el Comité con documento firmado (<strong>EN_REVISION_GERENCIA</strong>), aprobadas
        por Gerencia pendientes de entregar el capital (<strong>POR_DESEMBOLSAR</strong>) y créditos ya
        desembolsados (<strong>DESEMBOLSADO / ACTIVO</strong>). No permite saltar la etapa del Comité ni
        entregar dinero automáticamente al aprobar.
      </Alert>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="En revisión de Gerencia"
          value={number(enRevision.length)}
          tone="blue"
          icon={<Clock size={15} />}
          hint="Con documento firmado, pendientes de dictamen"
        />
        <StatCard
          label="Por desembolsar"
          value={number(porDesembolsar.length)}
          tone="amber"
          icon={<BadgeCheck size={15} />}
          hint="Aprobadas por Gerencia; falta entregar el capital"
        />
        <StatCard
          label="Desembolsadas"
          value={number(desembolsadas.length)}
          tone="green"
          icon={<HandCoins size={15} />}
          hint="Créditos ACTIVOS con cronograma en Nómina"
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
              description="Solicitudes aprobadas por el Comité y con el documento firmado adjunto (bloques de Comité, Garante y Responsable). Gerencia revisa la vista previa/descarga del PDF firmado antes de aprobar o rechazar."
              icon={<ShieldCheck size={16} />}
              actions={<Badge tone="blue">{enRevision.length}</Badge>}
            />
            <WorkflowApplicationsTable
              rows={enRevision}
              emptyTitle="Sin solicitudes en revisión de Gerencia"
              emptyDescription="Las solicitudes con documento firmado subido aparecerán aquí para el dictamen de Gerencia."
              actionLabel={() => 'Revisar'}
              actionIcon={() => <ShieldCheck size={13} />}
              actionVariant={() => 'primary'}
              onAction={(row) => setDetail({ id: row.id })}
            />
          </Card>

          <Card>
            <CardHeader
              title="Por desembolsar"
              description="Aprobadas por Gerencia en estado POR_DESEMBOLSAR. El dinero aún no se ha entregado: registra el desembolso cuando se realice la entrega real del capital para congelar la tasa, generar el cronograma y activar el crédito en Nómina."
              icon={<Wallet size={16} />}
              actions={<Badge tone="amber">{porDesembolsar.length}</Badge>}
            />
            <WorkflowApplicationsTable
              rows={porDesembolsar}
              emptyTitle="Sin créditos por desembolsar"
              emptyDescription="Cuando Gerencia apruebe una solicitud, pasará aquí con el botón Registrar desembolso."
              actionLabel={() => 'Registrar desembolso'}
              actionIcon={() => <HandCoins size={13} />}
              actionVariant={() => 'primary'}
              onAction={(row) => setDetail({ id: row.id, initialPanel: 'disburse' })}
            />
          </Card>

          <Card>
            <CardHeader
              title="Desembolsados"
              description="Créditos con entrega real registrada: fecha de desembolso, tasa congelada, cronograma de cuotas y presencia en la Nómina de cobros."
              icon={<Receipt size={16} />}
              actions={<Badge tone="green">{desembolsadas.length}</Badge>}
            />
            <WorkflowApplicationsTable
              rows={desembolsadas}
              emptyTitle="Sin créditos desembolsados"
              emptyDescription="Los desembolsos registrados quedarán aquí con su resumen y cronograma."
              actionLabel={() => 'Ver'}
              onAction={(row) => setDetail({ id: row.id })}
            />
          </Card>
        </>
      )}

      {detail ? (
        <ApplicationDetailModal
          applicationId={detail.id}
          mode="gerencia"
          initialPanel={detail.initialPanel}
          onClose={() => setDetail(null)}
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
  initialPanel = null,
  onClose,
}: {
  applicationId: string
  mode: DetailMode
  initialPanel?: ActionPanel
  onClose: () => void
}) {
  const detail = useCreditApplication(applicationId)
  const configuration = useConfiguration()
  const canCommittee = useAuthStore((state) => state.can('loans.committee_approve'))
  const canManagementReview = useAuthStore((state) => state.can('loans.presidency_approve'))
  const canDisburse = useAuthStore((state) => state.can('loans.disburse'))

  const committeeReview = useCommitteeReview()
  const managementReview = useManagementReview()
  const disbursement = useCreditApplicationAction(applicationId)

  const [panel, setPanel] = useState<ActionPanel>(initialPanel)
  const [feedback, setFeedback] = useState('')
  const [waNotice, setWaNotice] = useState<{ tone: 'success' | 'warning'; text: string } | null>(null)
  const [loanModalOpen, setLoanModalOpen] = useState(false)
  const [generatingPdf, setGeneratingPdf] = useState(false)
  const [generatingDoc, setGeneratingDoc] = useState<CommitteeDocumentKind | 'all' | null>(null)
  const [pdfError, setPdfError] = useState('')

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
    mode === 'comite' &&
    (application.status === 'en_revision_comite' || application.status === 'recibida_comite') &&
    canCommittee
  const isPendingSignature = mode === 'comite' && application.status === 'pendiente_firma'
  const isPendingManagement =
    mode === 'gerencia' &&
    application.status === 'en_revision_gerencia' &&
    canManagementReview
  const canDisburseNow =
    mode === 'gerencia' &&
    ['por_desembolsar', 'aprobada_gerencia'].includes(application.status) &&
    canDisburse
  const showWhatsApp =
    mode === 'gerencia' &&
    ['por_desembolsar', 'aprobada_gerencia', 'desembolsado'].includes(application.status)
  const showLoan = mode === 'gerencia' && Boolean(application.loan)
  const signedDocumentsComplete =
    application.signedDocumentsComplete ?? Boolean(application.signedDocument)
  const showSignedDocumentPanel =
    Boolean(application.signedDocument) ||
    Boolean(application.signedDocuments && Object.values(application.signedDocuments).some(Boolean)) ||
    ['pendiente_firma', 'en_revision_gerencia', 'por_desembolsar', 'aprobada_gerencia', 'desembolsado'].includes(
      application.status,
    )
  const allowSignedUpload =
    (mode === 'comite' && application.status === 'pendiente_firma' && canCommittee) ||
    (mode === 'gerencia' &&
      application.status === 'en_revision_gerencia' &&
      !signedDocumentsComplete &&
      canManagementReview)

  const mutationError =
    committeeReview.error ?? managementReview.error ?? disbursement.error ?? null
  const mutationPending =
    committeeReview.isPending || managementReview.isPending || disbursement.isPending

  async function handleDownloadPdf() {
    setPdfError('')
    setGeneratingPdf(true)
    try {
      await downloadApplicationPdf(application!, configuration.data?.comiteIntegrantes ?? [])
    } catch (error) {
      setPdfError(getErrorMessage(error))
    } finally {
      setGeneratingPdf(false)
    }
  }

  async function handleDownloadCommitteeDocs(kind: CommitteeDocumentKind | 'all') {
    if (!application) return
    setPdfError('')
    setGeneratingDoc(kind)
    try {
      const result = await downloadCommitteeDocuments({
        application,
        configuration: configuration.data,
        kinds: kind === 'all' ? ['resolucion', 'pagare', 'acta'] : [kind],
      })
      if (result.error) {
        setPdfError(result.error)
      } else {
        setFeedback(`Documentos generados: ${result.downloaded.join(', ')}.`)
      }
    } finally {
      setGeneratingDoc(null)
    }
  }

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

  function submitCommittee(
    decision: 'approve' | 'reject',
    observation: string,
    amountApproved?: string,
    session?: {
      numeroActa: string
      ciudad: string
      fechaReunion: string
      horaInicio: string
      horaFin: string
      gastosAdministrativos: string
      desgravamen: string
      descripcionPrenda: string
      votacionComite: CreditCommitteeVote[]
    },
  ) {
    committeeReview.mutate(
      {
        applicationId,
        input: {
          decision,
          observation: observation.trim(),
          amountApproved:
            decision === 'approve' && amountApproved?.trim()
              ? amountApproved.trim()
              : undefined,
          ...(decision === 'approve' && session ? session : {}),
        },
      },
      {
        onSuccess: (response) => {
          setPanel(null)
          if (decision === 'approve') {
            const updated = response.data
            setFeedback(
              'Solicitud aprobada por el Comité: pasa a PENDIENTE_FIRMA. Se generan la Resolución, el Pagaré y el Acta con los valores congelados de la sesión.',
            )
            void (async () => {
              const result = await downloadCommitteeDocuments({
                application: updated,
                configuration: configuration.data,
              })
              if (result.error) {
                setPdfError(result.error)
              } else {
                setFeedback(
                  `Solicitud aprobada por el Comité. PDFs generados: ${result.downloaded.join(', ')}. Firma los 3 documentos, súbelos y se enviará a Gerencia (EN_REVISION_GERENCIA).`,
                )
              }
            })()
          } else {
            setFeedback('Solicitud rechazada en Comité con el motivo registrado (RECHAZADO).')
          }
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
              ? 'Solicitud aprobada por Gerencia: pasa a POR_DESEMBOLSAR. El dinero NO se entrega automáticamente; registra el desembolso cuando se realice la entrega real del capital.'
              : 'Solicitud rechazada por Gerencia con el motivo registrado (RECHAZADO).',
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
          setFeedback(
            'Desembolso registrado: fecha de entrega guardada, tasa_interes_aplicada congelada y crédito ACTIVO / DESEMBOLSADO con cronograma visible en Nómina y Comprobante contable.',
          )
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
          {pdfError ? <Alert tone="error">{pdfError}</Alert> : null}

          <CreditRequestPdfActions
            application={application}
            committeeMembers={configuration.data?.comiteIntegrantes ?? []}
          />

          <SupportDocumentsCard
            applicationId={application.id}
            documents={application.documents}
            checklist={application.checklist}
          />

          <MemberStandingCard solvencia={application.solvencia} />

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] bg-[#fafbfa] p-3">
            <Button
              variant="secondary"
              icon={<Download size={14} />}
              loading={generatingPdf}
              onClick={() => void handleDownloadPdf()}
            >
              Descargar PDF oficial A4 (con firmas)
            </Button>
            <span className="text-[11px] leading-relaxed text-slate-600">
              6 secciones en 2 páginas · bloques de firma de <strong>Comité de Crédito</strong>,{' '}
              <strong>Garante</strong> y <strong>Responsable (Socio)</strong>.
            </span>
          </div>

          {application.committeeSession ? (
            <div className="rounded-xl border border-[var(--border)] bg-white p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-700">
                    Documentos oficiales del Comité · Resolución, Pagaré y Acta
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                    Acta #{application.committeeSession.numeroActa} ·{' '}
                    {application.committeeSession.ciudad} ·{' '}
                    {dateOnly(application.committeeSession.fechaReunion)} ·{' '}
                    {application.committeeSession.horaInicio}–{application.committeeSession.horaFin} ·
                    Tasa congelada {application.committeeSession.tasaInteresAplicada ?? '—'}% mensual ·
                    Total a liquidar {money(application.committeeSession.totalLiquidar)}
                  </p>
                  {application.committeeSession.votacionComite?.length ? (
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                      Votación registrada:{' '}
                      {application.committeeSession.votacionComite
                        .map(
                          (vote) =>
                            `${vote.nombre || 'Integrante'}${vote.cargo ? ` (${vote.cargo})` : ''}: ${vote.voto}`,
                        )
                        .join(' · ')}
                    </p>
                  ) : null}
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Download size={13} />}
                  loading={generatingDoc === 'all'}
                  onClick={() => void handleDownloadCommitteeDocs('all')}
                >
                  Descargar los 3 PDFs
                </Button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Download size={13} />}
                  loading={generatingDoc === 'resolucion'}
                  onClick={() => void handleDownloadCommitteeDocs('resolucion')}
                >
                  Resolución
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Download size={13} />}
                  loading={generatingDoc === 'pagare'}
                  onClick={() => void handleDownloadCommitteeDocs('pagare')}
                >
                  Pagaré
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Download size={13} />}
                  loading={generatingDoc === 'acta'}
                  onClick={() => void handleDownloadCommitteeDocs('acta')}
                >
                  Acta
                </Button>
              </div>
            </div>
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

          {application.viability ? (
            <div
              className={cn(
                'rounded-xl border-2 p-3',
                application.viability.viable
                  ? 'border-[#2f855a] bg-[#f0fdf4]'
                  : 'border-[#c53030] bg-[#fef2f2]',
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-800">
                    Dictamen de viabilidad
                  </p>
                  <Badge tone={application.viability.viable ? 'green' : 'red'}>
                    {application.viability.viable ? 'Viable' : 'No viable'}
                  </Badge>
                </div>
                {application.tasaInteresVigente ? (
                  <Badge tone="blue">
                    Tasa vigente: {application.tasaInteresVigente}% mensual
                  </Badge>
                ) : null}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] font-medium text-slate-900 sm:grid-cols-5">
                <span>
                  Estado: <strong>{statusLabel(application.viability.memberStatus)}</strong>
                </span>
                <span>
                  Antigüedad:{' '}
                  <strong>
                    {number(application.viability.monthsAsMember)}/
                    {number(application.viability.minMembershipMonths)} meses
                  </strong>
                </span>
                <span>
                  Ahorro: <strong>{money(application.viability.savingsTotal)}</strong>
                </span>
                <span>
                  Aportes:{' '}
                  <strong>
                    {money(application.viability.paidDues)}/{money(application.viability.expectedDues)}
                  </strong>
                </span>
                <span>
                  Créditos:{' '}
                  <strong>
                    {number(application.viability.activeLoans)} activos ·{' '}
                    {number(application.viability.overdueLoans)} vencidos
                  </strong>
                </span>
              </div>
              {application.viability.reasons.length > 0 ? (
                <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] font-medium text-[#8b1e1e]">
                  {application.viability.reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          {application.loan ? (
            <div className="rounded-lg border border-[#cfe6da] bg-[#f2f9f5] p-3 text-[11.5px] font-medium text-slate-900">
              Crédito formal <strong>{application.loan.loanNumber}</strong> · Estado{' '}
              <Badge tone={statusTone(application.loan.status)}>
                {statusLabel(application.loan.status)}
              </Badge>{' '}
              {application.loan.tasaInteresAplicada ? (
                <>
                  · Tasa congelada <strong>{application.loan.tasaInteresAplicada}% mensual</strong>
                </>
              ) : null}
            </div>
          ) : null}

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

          {showSignedDocumentPanel ? (
            <SignedDocumentPanel
              applicationId={application.id}
              status={application.status}
              signedDocument={application.signedDocument}
              signedDocuments={application.signedDocuments}
              signedDocumentsComplete={signedDocumentsComplete}
              allowUpload={allowSignedUpload}
              onUploaded={() => {
                setFeedback(
                  'Documento firmado actualizado. La solicitud pasa a EN_REVISION_GERENCIA cuando los 3 documentos firmados están completos.',
                )
              }}
            />
          ) : null}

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
                    Crédito formal generado
                  </p>
                  <p className="text-[11px] text-[var(--muted-foreground)]">
                    {application.loan?.loanNumber} · {modalityLabel(application.loan?.modalidadPago)}
                    {application.loan?.tasaInteresAplicada
                      ? ` · Tasa congelada ${application.loan.tasaInteresAplicada}% mensual`
                      : ''}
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

          {isPendingSignature && !panel ? (
            <Alert tone="info" title="Solicitud aprobada por Comité · Pendiente de firma">
              Descarga la Resolución, el Pagaré y el Acta generados con los valores congelados de
              la sesión, recoge las firmas y sube los 3 documentos firmados (PDF o imagen) en{' '}
              <strong>Documentos firmados del Comité</strong>. Solo al completarlos se enviará a
              Gerencia (EN_REVISION_GERENCIA).
            </Alert>
          ) : null}

          {isPendingCommittee && !panel ? (
            <div className="flex flex-wrap gap-2">
              <Button icon={<ShieldCheck size={14} />} onClick={() => setPanel('committee-approve')}>
                Aprobar y generar documentos
              </Button>
              <Button
                variant="danger"
                icon={<XCircle size={14} />}
                onClick={() => setPanel('committee-reject')}
              >
                Rechazar en Comité
              </Button>
            </div>
          ) : null}

          {isPendingManagement && !panel ? (
            <div className="space-y-3">
              {!signedDocumentsComplete ? (
                <Alert tone="warning" title="Faltan documentos firmados">
                  No se puede aprobar en Gerencia hasta que se suban la Resolución, el Pagaré y el
                  Acta firmados por el Comité de Crédito.
                </Alert>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Button
                  icon={<BadgeCheck size={14} />}
                  disabled={!signedDocumentsComplete}
                  title={
                    !signedDocumentsComplete
                      ? 'Sube primero los 3 documentos firmados'
                      : 'Aprobar y pasar a POR_DESEMBOLSAR'
                  }
                  onClick={() => setPanel('management-approve')}
                >
                  Aprobar en Gerencia
                </Button>
                <Button
                  variant="danger"
                  icon={<XCircle size={14} />}
                  onClick={() => setPanel('management-reject')}
                >
                  Rechazar en Gerencia
                </Button>
              </div>
            </div>
          ) : null}

          {canDisburseNow && !panel ? (
            <div className="flex flex-wrap gap-2">
              <Button icon={<HandCoins size={14} />} onClick={() => setPanel('disburse')}>
                Registrar desembolso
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

          {panel === 'committee-reject' ? (
            <ReviewActionForm
              title="Rechazo en Comité (Nivel 1)"
              description="La solicitud pasará a RECHAZADO. El motivo es obligatorio y queda en la auditoría."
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
              description="La solicitud pasará a POR_DESEMBOLSAR. Gerencia aprueba con criterio propio y queda registrado usuario, rol, fecha y observación. El capital NO se entrega automáticamente: luego se registra el desembolso real."
              confirmLabel="Aprobar en Gerencia (POR_DESEMBOLSAR)"
              decision="approve"
              suggestedAmount={application.recommendedAmount ?? application.amountRequested}
              loading={mutationPending}
              defaultObservation="Aprobado por Gerencia. Pasa a POR_DESEMBOLSAR."
              onCancel={() => setPanel(null)}
              onSubmit={(observation, amountApproved) =>
                submitManagement('approve', observation, amountApproved)
              }
            />
          ) : null}

          {panel === 'management-reject' ? (
            <ReviewActionForm
              title="Rechazo de Gerencia"
              description="La solicitud pasará a RECHAZADO. El motivo es obligatorio y queda en la auditoría."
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

      {panel === 'committee-approve' ? (
        <CommitteeApprovalDialog
          application={application}
          configuration={configuration.data}
          loading={committeeReview.isPending}
          error={committeeReview.error ? getErrorMessage(committeeReview.error) : null}
          onCancel={() => {
            committeeReview.reset()
            setPanel(null)
          }}
          onSubmit={(payload) =>
            submitCommittee(
              'approve',
              payload.observation,
              payload.amountApproved,
              payload.session,
            )
          }
        />
      ) : null}
    </>
  )
}

type CommitteeField =
  | 'numeroActa'
  | 'ciudad'
  | 'descripcionPrenda'
  | 'fechaReunion'
  | 'horaInicio'
  | 'horaFin'
  | 'gastosAdministrativos'
  | 'desgravamen'
  | 'amountApproved'
  | 'votacion'

type CommitteeFieldErrors = Partial<Record<CommitteeField, string>>

const COMMITTEE_VOTE_OPTIONS: readonly CreditCommitteeVoteValue[] = [
  'A favor',
  'En contra',
  'Ausente',
]

function buildCommitteeVotes(
  members: CommitteeMember[] | undefined,
  saved: CreditCommitteeVote[] | null | undefined,
): CreditCommitteeVote[] {
  const configured = (members ?? [])
    .filter((member) => member.activo !== false)
    .filter(
      (member) => member.nombre.trim() || member.cedula.trim() || member.cargo.trim(),
    )
    .sort((left, right) => (left.orden ?? 0) - (right.orden ?? 0))
  if (configured.length > 0) {
    return configured.map((member, index) => {
      const previous =
        saved?.find(
          (vote) =>
            (member.cedula.trim() &&
              vote.cedula?.trim() === member.cedula.trim()) ||
            vote.nombre?.trim() === member.nombre.trim(),
        ) ?? saved?.[index]
      return {
        nombre: member.nombre,
        cedula: member.cedula,
        cargo: member.cargo,
        voto: COMMITTEE_VOTE_OPTIONS.includes(previous?.voto as CreditCommitteeVoteValue)
          ? (previous!.voto as CreditCommitteeVoteValue)
          : 'A favor',
      }
    })
  }
  return (saved ?? []).map((vote) => ({
    nombre: vote.nombre ?? '',
    cedula: vote.cedula ?? '',
    cargo: vote.cargo ?? '',
    voto: COMMITTEE_VOTE_OPTIONS.includes(vote.voto) ? vote.voto : 'A favor',
  }))
}

function committeeVotingError(votes: CreditCommitteeVote[]): string | null {
  if (votes.length === 0) {
    return 'No hay integrantes del Comité configurados para registrar la asistencia y votación.'
  }
  const aFavor = votes.filter((vote) => vote.voto === 'A favor').length
  const enContra = votes.filter((vote) => vote.voto === 'En contra').length
  if (aFavor < 1) {
    return 'No se alcanza el quórum mínimo: se requiere al menos 1 voto a favor para aprobar en Comité.'
  }
  if (aFavor <= enContra) {
    return `No se alcanza la mayoría a favor (${aFavor} a favor · ${enContra} en contra). Se necesitan más votos a favor que en contra para aprobar.`
  }
  return null
}

function CommitteeApprovalDialog({
  application,
  configuration,
  loading,
  error,
  onCancel,
  onSubmit,
}: {
  application: CreditApplicationDetail
  configuration?: SystemConfiguration | null
  loading: boolean
  error: string | null
  onCancel: () => void
  onSubmit: (payload: {
    observation: string
    amountApproved: string
    session: {
      numeroActa: string
      ciudad: string
      fechaReunion: string
      horaInicio: string
      horaFin: string
      gastosAdministrativos: string
      desgravamen: string
      descripcionPrenda: string
      votacionComite: CreditCommitteeVote[]
    }
  }) => void
}) {
  const session = application.committeeSession
  const [numeroActa, setNumeroActa] = useState(session?.numeroActa ?? '')
  const [ciudad, setCiudad] = useState(
    session?.ciudad?.trim() || configuration?.ciudadCredito?.trim() || 'Vinces',
  )
  const [fechaReunion, setFechaReunion] = useState(
    session?.fechaReunion ?? todayIso(),
  )
  const [horaInicio, setHoraInicio] = useState(session?.horaInicio || '09:00')
  const [horaFin, setHoraFin] = useState(session?.horaFin || '10:00')
  const [gastosAdministrativos, setGastosAdministrativos] = useState(
    session?.gastosAdministrativos ??
      configuration?.creditoGastosAdministrativos ??
      '0.00',
  )
  const [desgravamen, setDesgravamen] = useState(
    session?.desgravamen ?? configuration?.creditoDesgravamen ?? '0.00',
  )
  const [descripcionPrenda, setDescripcionPrenda] = useState(
    session?.descripcionPrenda ?? application.descripcionPrenda ?? '',
  )
  const [amountApproved, setAmountApproved] = useState(
    application.recommendedAmount ?? application.amountRequested,
  )
  const [observation, setObservation] = useState(
    'Aprobado en Comité; pendiente de firma para enviar a Gerencia.',
  )
  const [votacion, setVotacion] = useState<CreditCommitteeVote[]>(() =>
    buildCommitteeVotes(configuration?.comiteIntegrantes, session?.votacionComite),
  )
  const [errors, setErrors] = useState<CommitteeFieldErrors>({})

  useEffect(() => {
    if (votacion.length > 0) return
    const initial = buildCommitteeVotes(
      configuration?.comiteIntegrantes,
      session?.votacionComite,
    )
    if (initial.length > 0) setVotacion(initial)
  }, [configuration?.comiteIntegrantes, session?.votacionComite, votacion.length])

  const votosAFavor = votacion.filter((vote) => vote.voto === 'A favor').length
  const votosEnContra = votacion.filter((vote) => vote.voto === 'En contra').length
  const votosAusentes = votacion.filter((vote) => vote.voto === 'Ausente').length
  const votingError = committeeVotingError(votacion)

  function updateVote(index: number, voto: CreditCommitteeVoteValue) {
    setVotacion((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? { ...item, voto } : item)),
    )
    clearFieldError('votacion')
  }

  const amountNumber = Number(amountApproved)
  const gastosNumber = Number(gastosAdministrativos)
  const desgravamenNumber = Number(desgravamen)
  const totalLiquidar =
    Number.isFinite(amountNumber) && Number.isFinite(gastosNumber) && Number.isFinite(desgravamenNumber)
      ? amountNumber - gastosNumber - desgravamenNumber
      : NaN

  function clearFieldError(field: CommitteeField) {
    setErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
  }

  function validateForm(): CommitteeFieldErrors {
    const next: CommitteeFieldErrors = {}
    const acta = numeroActa.trim()
    if (!acta) {
      next.numeroActa = 'El número de acta es obligatorio (ej. 001-2026).'
    } else if (acta.length > 60) {
      next.numeroActa = 'El número de acta admite máximo 60 caracteres.'
    }
    const city = ciudad.trim()
    if (!city) {
      next.ciudad = 'La ciudad es obligatoria (por defecto Vinces).'
    } else if (city.length < 2) {
      next.ciudad = 'La ciudad debe tener al menos 2 caracteres.'
    }
    const prenda = descripcionPrenda.trim()
    if (!prenda) {
      next.descripcionPrenda = 'Describe la prenda en garantía o escribe "Sin prenda".'
    } else if (prenda.length < 2) {
      next.descripcionPrenda = 'La descripción de la prenda es demasiado corta.'
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaReunion)) {
      next.fechaReunion = 'Selecciona la fecha de la reunión del Comité.'
    }
    const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/
    if (!timePattern.test(horaInicio)) {
      next.horaInicio = 'Ingresa la hora de inicio en formato HH:MM.'
    }
    if (!timePattern.test(horaFin)) {
      next.horaFin = 'Ingresa la hora de fin en formato HH:MM.'
    } else if (timePattern.test(horaInicio) && horaFin <= horaInicio) {
      next.horaFin = 'La hora de fin debe ser mayor que la hora de inicio.'
    }
    const amountText = amountApproved.trim()
    if (!amountText) {
      next.amountApproved = 'Ingresa el monto aprobado.'
    } else if (!/^\d+(\.\d{1,2})?$/.test(amountText) || Number(amountText) <= 0) {
      next.amountApproved = 'Ingresa un monto aprobado válido (mayor a cero, hasta dos decimales).'
    }
    const gastosText = gastosAdministrativos.trim()
    if (!gastosText) {
      next.gastosAdministrativos = 'Ingresa los gastos administrativos (puede ser 0.00).'
    } else if (!/^\d+(\.\d{1,2})?$/.test(gastosText)) {
      next.gastosAdministrativos = 'Ingresa un monto válido con hasta dos decimales.'
    }
    const desgravamenText = desgravamen.trim()
    if (!desgravamenText) {
      next.desgravamen = 'Ingresa el desgravamen (puede ser 0.00).'
    } else if (!/^\d+(\.\d{1,2})?$/.test(desgravamenText)) {
      next.desgravamen = 'Ingresa un monto válido con hasta dos decimales.'
    }
    if (
      !next.amountApproved &&
      !next.gastosAdministrativos &&
      !next.desgravamen &&
      Number.isFinite(totalLiquidar) &&
      totalLiquidar < 0
    ) {
      next.desgravamen =
        'Los gastos administrativos y el desgravamen no pueden superar el monto aprobado.'
    }
    const voteError = committeeVotingError(votacion)
    if (voteError) {
      next.votacion = voteError
    }
    return next
  }

  function submit() {
    const nextErrors = validateForm()
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    onSubmit({
      observation,
      amountApproved: amountApproved.trim(),
      session: {
        numeroActa: numeroActa.trim(),
        ciudad: ciudad.trim(),
        fechaReunion,
        horaInicio,
        horaFin,
        gastosAdministrativos: gastosAdministrativos.trim(),
        desgravamen: desgravamen.trim(),
        descripcionPrenda: descripcionPrenda.trim(),
        votacionComite: votacion.map((vote) => ({
          nombre: vote.nombre.trim(),
          cedula: vote.cedula.trim(),
          cargo: vote.cargo.trim(),
          voto: vote.voto,
        })),
      },
    })
  }

  return (
    <Dialog
      open
      onClose={() => {
        if (!loading) onCancel()
      }}
    >
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>Aprobación en Comité · Sesión y documentos oficiales</DialogTitle>
          <DialogDescription>
            Confirma los datos de la sesión del Comité para congelar los valores en la solicitud y
            generar la Resolución, el Pagaré (con cronograma según la modalidad) y el Acta de
            Aprobación. La solicitud pasará a PENDIENTE_FIRMA.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <div className="space-y-4">
            {error ? <Alert tone="error">{error}</Alert> : null}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field
                label="N° de acta"
                required
                htmlFor="comite_numero_acta"
                error={errors.numeroActa}
              >
                <Input
                  id="comite_numero_acta"
                  value={numeroActa}
                  onChange={(event) => {
                    setNumeroActa(event.target.value)
                    clearFieldError('numeroActa')
                  }}
                  placeholder="001-2026"
                  maxLength={60}
                  aria-invalid={Boolean(errors.numeroActa)}
                />
              </Field>
              <Field
                label="Ciudad"
                required
                htmlFor="comite_ciudad"
                error={errors.ciudad}
              >
                <Input
                  id="comite_ciudad"
                  value={ciudad}
                  onChange={(event) => {
                    setCiudad(event.target.value)
                    clearFieldError('ciudad')
                  }}
                  placeholder="Vinces"
                  maxLength={120}
                  aria-invalid={Boolean(errors.ciudad)}
                />
              </Field>
              <Field
                label="Fecha de reunión"
                required
                htmlFor="comite_fecha_reunion"
                error={errors.fechaReunion}
              >
                <Input
                  id="comite_fecha_reunion"
                  type="date"
                  value={fechaReunion}
                  onChange={(event) => {
                    setFechaReunion(event.target.value)
                    clearFieldError('fechaReunion')
                  }}
                  aria-invalid={Boolean(errors.fechaReunion)}
                />
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field
                  label="Hora inicio"
                  required
                  htmlFor="comite_hora_inicio"
                  error={errors.horaInicio}
                >
                  <Input
                    id="comite_hora_inicio"
                    type="time"
                    value={horaInicio}
                    onChange={(event) => {
                      setHoraInicio(event.target.value)
                      clearFieldError('horaInicio')
                      clearFieldError('horaFin')
                    }}
                    aria-invalid={Boolean(errors.horaInicio)}
                  />
                </Field>
                <Field
                  label="Hora fin"
                  required
                  htmlFor="comite_hora_fin"
                  error={errors.horaFin}
                >
                  <Input
                    id="comite_hora_fin"
                    type="time"
                    value={horaFin}
                    onChange={(event) => {
                      setHoraFin(event.target.value)
                      clearFieldError('horaFin')
                    }}
                    aria-invalid={Boolean(errors.horaFin)}
                  />
                </Field>
              </div>
              <Field
                label="Monto aprobado (USD)"
                required
                htmlFor="comite_monto_aprobado"
                error={errors.amountApproved}
              >
                <Input
                  id="comite_monto_aprobado"
                  type="number"
                  min="0.01"
                  step="0.01"
                  inputMode="decimal"
                  value={amountApproved}
                  onChange={(event) => {
                    setAmountApproved(event.target.value)
                    clearFieldError('amountApproved')
                    clearFieldError('desgravamen')
                  }}
                  aria-invalid={Boolean(errors.amountApproved)}
                />
              </Field>
              <Field
                label="Gastos administrativos (USD)"
                required
                htmlFor="comite_gastos"
                error={errors.gastosAdministrativos}
              >
                <Input
                  id="comite_gastos"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={gastosAdministrativos}
                  onChange={(event) => {
                    setGastosAdministrativos(event.target.value)
                    clearFieldError('gastosAdministrativos')
                    clearFieldError('desgravamen')
                  }}
                  aria-invalid={Boolean(errors.gastosAdministrativos)}
                />
              </Field>
              <Field
                label="Desgravamen (USD)"
                required
                htmlFor="comite_desgravamen"
                error={errors.desgravamen}
              >
                <Input
                  id="comite_desgravamen"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={desgravamen}
                  onChange={(event) => {
                    setDesgravamen(event.target.value)
                    clearFieldError('desgravamen')
                  }}
                  aria-invalid={Boolean(errors.desgravamen)}
                />
              </Field>
              <Field
                label="Descripción de la prenda"
                required
                htmlFor="comite_prenda"
                className="md:col-span-2"
                error={errors.descripcionPrenda}
                hint="Precargada de la garantía de la Solicitud de Crédito si existe; puedes escribir «Sin prenda»."
              >
                <Textarea
                  id="comite_prenda"
                  rows={2}
                  value={descripcionPrenda}
                  onChange={(event) => {
                    setDescripcionPrenda(event.target.value)
                    clearFieldError('descripcionPrenda')
                  }}
                  placeholder="Ej. Artefacto, marca, modelo, serie, propietario… o Sin prenda"
                  aria-invalid={Boolean(errors.descripcionPrenda)}
                />
              </Field>
              <Field
                label="Observación"
                htmlFor="comite_observacion_aprobacion"
                className="md:col-span-2"
              >
                <Textarea
                  id="comite_observacion_aprobacion"
                  rows={2}
                  value={observation}
                  onChange={(event) => setObservation(event.target.value)}
                />
              </Field>
            </div>

            <Card className="border-[#dbe6e0] bg-white">
              <div className="space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Label className="text-[11px] font-bold uppercase tracking-wide text-slate-800">
                      Asistencia y votación del Comité
                    </Label>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                      Registra el voto de cada integrante configurado en Configuraciones. Se
                      requiere más votos a favor que en contra para aprobar.
                    </p>
                  </div>
                  <Badge tone={votingError ? 'amber' : 'green'}>
                    {votosAFavor} a favor · {votosEnContra} en contra · {votosAusentes} ausentes
                  </Badge>
                </div>

                {votacion.length === 0 ? (
                  <p className="rounded-lg border border-[#eeddbe] bg-[#fbf3e5] px-3 py-2 text-[11.5px] font-medium text-[#95621c]">
                    No hay integrantes del Comité configurados. Agrégalos en Configuraciones para
                    registrar la votación.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {votacion.map((vote, index) => (
                      <div
                        key={`${vote.cedula || vote.nombre || 'integrante'}-${index}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e2e9e5] bg-[#fafbfa] px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[12px] font-semibold text-slate-950">
                            {vote.nombre || `Integrante ${index + 1}`}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            {vote.cargo || 'Integrante del Comité'}
                            {vote.cedula ? ` · C.C. ${vote.cedula}` : ''}
                          </p>
                        </div>
                        <Select
                          aria-label={`Voto de ${vote.nombre || `integrante ${index + 1}`}`}
                          className={cn(
                            'h-9 w-[150px] text-[12px]',
                            vote.voto === 'A favor' && 'border-[#a9d4bc] bg-[#eef7f1]',
                            vote.voto === 'En contra' && 'border-[#e3b6b4] bg-[#fdf1f0]',
                            vote.voto === 'Ausente' && 'border-[#d9dfdc] bg-[#f2f4f3]',
                          )}
                          value={vote.voto}
                          onChange={(event) =>
                            updateVote(index, event.target.value as CreditCommitteeVoteValue)
                          }
                        >
                          {COMMITTEE_VOTE_OPTIONS.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </Select>
                      </div>
                    ))}
                  </div>
                )}

                {votingError ? (
                  <Alert tone={errors.votacion ? 'error' : 'warning'}>{votingError}</Alert>
                ) : null}
              </div>
            </Card>

            <Card className="border-[#cfe6da] bg-[#f2f9f5]">
              <div className="p-4 text-[12px] text-slate-900">
                <Label className="text-[11px] font-bold uppercase tracking-wide text-slate-800">
                  Resumen en vivo
                </Label>
                <div className="mt-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-700">Monto aprobado</span>
                    <span className="font-semibold tabular-nums text-slate-950">
                      {money(Number.isFinite(amountNumber) ? amountNumber : 0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-700">- Gastos administrativos</span>
                    <span className="font-semibold tabular-nums text-slate-950">
                      {money(Number.isFinite(gastosNumber) ? gastosNumber : 0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-700">- Desgravamen</span>
                    <span className="font-semibold tabular-nums text-slate-950">
                      {money(Number.isFinite(desgravamenNumber) ? desgravamenNumber : 0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-t border-[#cfe6da] pt-2">
                    <span className="font-bold text-slate-950">= Total a liquidar</span>
                    <span className="text-[15px] font-bold tabular-nums text-[#1b6b4a]">
                      {Number.isFinite(totalLiquidar) ? money(totalLiquidar) : '—'}
                    </span>
                  </div>
                </div>
                {Number.isFinite(totalLiquidar) && totalLiquidar >= 0 ? (
                  <p className="mt-2 text-[11px] font-medium text-[#1b6b4a]">
                    Total en letras: {amountToSpanishWords(totalLiquidar)}
                  </p>
                ) : null}
              </div>
            </Card>

            <p className="text-[11px] leading-relaxed text-slate-600">
              Al confirmar se guardarán en la solicitud el acta, ciudad, fecha, horas, gastos,
              desgravamen, prenda, autoridades vigentes y la tasa mensual congelada
              {application.tasaInteresVigente ? ` (${application.tasaInteresVigente}% mensual)` : ''}.
              Los 3 PDFs (Resolución, Pagaré y Acta) se descargarán automáticamente.
            </p>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            Cancelar
          </Button>
          <Button icon={<ShieldCheck size={14} />} loading={loading} onClick={submit}>
            Confirmar y generar 3 PDFs
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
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
      <p className="text-xs font-semibold">Registrar desembolso (entrega real del capital)</p>
      <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">
        Al confirmar la entrega real se registrará la fecha de desembolso, se congelará la{' '}
        <strong>tasa_interes_aplicada</strong> vigente, el egreso contable (débito cartera / crédito
        caja), el comprobante y el cronograma por <strong>{money(amountApproved)}</strong> según la
        modalidad <strong>{modalityLabel(modality)}</strong>
        {modality === 'SOLO_INTERES'
          ? ' (cuotas mensuales solo de interés y capital en la última cuota).'
          : ' (cada cuota incluye abono a capital + interés).'}{' '}
        El crédito pasará a <strong>ACTIVO / DESEMBOLSADO</strong> y aparecerá en la Nómina y su
        Cronograma de Pagos.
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
          Registrar desembolso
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
/* Catálogo de Créditos                                                     */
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
            description="Crea el primer producto para habilitar las solicitudes de crédito."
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
