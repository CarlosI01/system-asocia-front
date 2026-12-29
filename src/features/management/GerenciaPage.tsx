import { useMemo, useState, type ReactNode } from 'react'
import {
  ArrowUpFromLine,
  BadgeCheck,
  Banknote,
  CalendarDays,
  CheckCircle2,
  Download,
  FileText,
  HandCoins,
  ReceiptText,
  Scale,
  ShieldCheck,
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
  EmptyState,
  ErrorState,
  Field,
  Input,
  LoadingState,
  Modal,
  PageHeader,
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
import { useCreditApplication, useManagementApplications, useManagementReview } from '@/features/credit/hooks'
import type { CreditAdminApplication } from '@/features/credit/api'
import { useConfiguration } from '@/features/configuration/hooks'
import {
  SignedDocumentPanel,
  downloadApplicationPdf,
} from '@/features/credit/CreditWorkflow'
import { SupportDocumentsCard } from '@/features/credit/SupportDocumentsCard'
import { MemberStandingCard } from '@/features/credit/MemberStandingCard'
import { CreditRequestPdfActions } from '@/features/credit/CreditRequestPdfActions'
import { MeetingsTab, PayFineModal } from '@/features/secretariat/SecretariatPage'
import { useSecretariatFines, useSecretariatMembers } from '@/features/secretariat/hooks'
import type { SecretariatFine, SecretariatFineEstado } from '@/features/secretariat/api'
import {
  useAdminExpenses,
  useCreateAdminExpense,
} from '@/features/management/adminExpensesHooks'
import type { AdminExpenseMovement } from '@/features/management/adminExpensesApi'
import { dateOnly, dateTime, money, number, statusLabel, statusTone, todayIso } from '@/lib/format'
import { getErrorMessage } from '@/lib/forms'
import { creditModalityLabel } from '@/lib/whatsapp'
import { useAuthStore } from '@/stores/useAuthStore'

type GerenciaTab = 'aprobaciones' | 'convocatorias' | 'multas' | 'gastos'
type Notice = { tone: 'success' | 'error'; message: string } | null
type FineFilter = 'TODAS' | SecretariatFineEstado

const ADMIN_EXPENSE_READ_PERMISSIONS = [
  'governance.read',
  'governance.manage',
  'fines.read',
  'fines.review',
  'fines.approve',
  'fines.collect',
  'loans.presidency_approve',
  'savings.collect',
  'treasury.read',
] as const

const ADMIN_EXPENSE_CREATE_PERMISSIONS = [
  'governance.manage',
  'fines.approve',
  'loans.presidency_approve',
  'savings.collect',
  'treasury.read',
] as const

const tabs: Array<{ key: GerenciaTab; label: string; icon: ReactNode }> = [
  { key: 'aprobaciones', label: 'Aprobaciones de Crédito', icon: <BadgeCheck size={14} /> },
  { key: 'convocatorias', label: 'Convocatorias', icon: <CalendarDays size={14} /> },
  { key: 'multas', label: 'Multas y Contabilidad', icon: <Scale size={14} /> },
  { key: 'gastos', label: 'Gastos Administrativos', icon: <ReceiptText size={14} /> },
]

function creditApprovalStatusLabel(status: string): string {
  if (status === 'en_revision_gerencia') return 'En revisión de Gerencia · Documento firmado'
  if (status === 'por_desembolsar' || status === 'aprobada_gerencia') return 'Por desembolsar'
  if (status === 'desembolsado') return 'Desembolsado · Activo'
  if (status === 'pendiente_firma') return 'Pendiente de firma'
  if (status === 'en_revision_comite' || status === 'recibida_comite') {
    return 'En revisión de Comité'
  }
  return statusLabel(status)
}

function decisionResultLabel(decision: string): string {
  return decision === 'approved' ? 'Aprobado' : decision === 'rejected' ? 'Rechazado' : decision
}

function fineAccountingLabel(estado: SecretariatFineEstado): string {
  if (estado === 'PAGADA') return 'Pagada'
  if (estado === 'EXONERADA') return 'Anulada'
  return 'Pendiente'
}

function fineAccountingTone(estado: SecretariatFineEstado): 'green' | 'amber' | 'gray' {
  if (estado === 'PAGADA') return 'green'
  if (estado === 'EXONERADA') return 'gray'
  return 'amber'
}

export default function GerenciaPage() {
  const [tab, setTab] = useState<GerenciaTab>('aprobaciones')
  const canViewCredit = useAuthStore((state) =>
    state.canAny(['loans.presidency_approve', 'loans.disburse', 'loans.read']),
  )
  const canViewMeetings = useAuthStore((state) =>
    state.canAny([
      'governance.read',
      'governance.manage',
      'meetings.create',
      'attendance.record',
      'fines.read',
      'fines.review',
      'fines.approve',
      'fines.collect',
    ]),
  )
  const canViewFines = useAuthStore((state) =>
    state.canAny([
      'fines.read',
      'fines.review',
      'fines.approve',
      'fines.collect',
      'governance.read',
      'governance.manage',
    ]),
  )
  const canViewAdminExpenses = useAuthStore((state) =>
    state.canAny(ADMIN_EXPENSE_READ_PERMISSIONS),
  )

  return (
    <div>
      <PageHeader
        eyebrow="Panel administrativo · Gerencia"
        title="Gerencia"
        description="Aprobación final de créditos dictaminados por el Comité/Mesa de Crédito, gestión de convocatorias y control contable de multas y gastos administrativos."
      />
      <Tabs
        items={tabs}
        value={tab}
        onChange={(key) => setTab(key as GerenciaTab)}
        className="mb-4"
      />

      {tab === 'aprobaciones' ? (
        canViewCredit ? (
          <CreditApprovalsTab />
        ) : (
          <Alert tone="warning" title="Sin permisos de crédito">
            Tu perfil no tiene permisos para consultar aprobaciones de crédito.
          </Alert>
        )
      ) : null}

      {tab === 'convocatorias' ? (
        canViewMeetings ? (
          <MeetingsTab />
        ) : (
          <Alert tone="warning" title="Sin permisos de convocatorias">
            Tu perfil no tiene permisos para consultar o gestionar convocatorias.
          </Alert>
        )
      ) : null}

      {tab === 'multas' ? (
        canViewFines ? (
          <FinesAccountingTab />
        ) : (
          <Alert tone="warning" title="Sin permisos de multas">
            Tu perfil no tiene permisos para consultar la contabilidad de multas.
          </Alert>
        )
      ) : null}

      {tab === 'gastos' ? (
        canViewAdminExpenses ? (
          <AdminExpensesTab />
        ) : (
          <Alert tone="warning" title="Sin permisos de gastos administrativos">
            Tu perfil no tiene permisos para consultar el Fondo de Gastos Administrativos.
          </Alert>
        )
      ) : null}
    </div>
  )
}

function CreditApprovalsTab() {
  const query = useManagementApplications()
  const canApprove = useAuthStore((state) => state.can('loans.presidency_approve'))
  const [detailId, setDetailId] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice>(null)

  const enRevision = query.data?.enRevision ?? []
  const porDesembolsar = query.data?.porDesembolsar ?? query.data?.aprobadas ?? []
  const desembolsadas = query.data?.desembolsadas ?? []
  const historial = [...porDesembolsar, ...desembolsadas]

  return (
    <div className="space-y-4">
      {notice ? <Alert tone={notice.tone}>{notice.message}</Alert> : null}

      <Alert tone="info">
        Esta bandeja muestra únicamente solicitudes que ya fueron aprobadas por la Mesa/Comité de Crédito,
        con el <strong>documento firmado</strong> adjunto (bloques de Comité de Crédito, Garante y
        Responsable/Socio), y fueron remitidas a Gerencia (EN_REVISION_GERENCIA). Al aprobar pasan a{' '}
        <strong>POR_DESEMBOLSAR</strong>; el desembolso real se registra después en Créditos → Gerencia
        y Desembolso. Las solicitudes pendientes de dictamen del Comité no aparecen aquí.
      </Alert>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Pendientes de Gerencia"
          value={number(enRevision.length)}
          tone="blue"
          icon={<ShieldCheck size={15} />}
          hint="Con documento firmado, esperan dictamen"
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
          icon={<CheckCircle2 size={15} />}
          hint="Créditos ACTIVOS con cronograma en Nómina"
        />
      </div>

      {query.isError ? (
        <ErrorState message={getErrorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : query.isPending ? (
        <Card>
          <LoadingState label="Cargando aprobaciones de crédito…" />
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader
              title="Aprobaciones pendientes de Gerencia"
              description="Solicitudes aprobadas por el Comité y con el documento firmado adjunto. Gerencia revisa la vista previa/descarga del PDF firmado y registra la aprobación (pasa a POR_DESEMBOLSAR) o el rechazo con su observación."
              icon={<BadgeCheck size={16} />}
              actions={<Badge tone="blue">{enRevision.length} pendientes</Badge>}
            />
            <GerenciaApprovalsTable
              rows={enRevision}
              canApprove={canApprove}
              onOpen={setDetailId}
              emptyTitle="Sin aprobaciones pendientes de Gerencia"
              emptyDescription="Cuando el Comité/Mesa de Crédito apruebe una solicitud y se suba el documento firmado, aparecerá aquí para la decisión final de Gerencia."
            />
          </Card>

          <Card>
            <CardHeader
              title="Historial de aprobaciones de Gerencia"
              description="Solicitudes aprobadas por Gerencia en estado POR_DESEMBOLSAR (pendientes de entregar el capital) o ya desembolsadas (ACTIVO / DESEMBOLSADO)."
              icon={<FileText size={16} />}
              actions={<Badge tone="gray">{historial.length} registros</Badge>}
            />
            <GerenciaApprovalsTable
              rows={historial}
              canApprove={canApprove}
              onOpen={setDetailId}
              emptyTitle="Sin historial de Gerencia"
              emptyDescription="Las solicitudes aprobadas por Gerencia quedarán registradas aquí."
            />
          </Card>
        </>
      )}

      {detailId ? (
        <CreditApprovalDetailModal
          applicationId={detailId}
          onClose={() => setDetailId(null)}
          onDecided={(message) => {
            setDetailId(null)
            setNotice({ tone: 'success', message })
          }}
        />
      ) : null}
    </div>
  )
}

function GerenciaApprovalsTable({
  rows,
  canApprove,
  onOpen,
  emptyTitle,
  emptyDescription,
}: {
  rows: CreditAdminApplication[]
  canApprove: boolean
  onOpen: (id: string) => void
  emptyTitle: string
  emptyDescription: string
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
                <TableHead className="w-[20%]">Solicitud</TableHead>
                <TableHead className="w-[24%]">Socio</TableHead>
                <TableHead className="w-[16%] text-right">Monto</TableHead>
                <TableHead className="w-[22%]">Estado</TableHead>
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
                      {row.member.memberCode}
                      {row.memberPhone ? ` · ${row.memberPhone}` : ''}
                    </p>
                  </TableCell>
                  <TableCell className="py-3 text-right">
                    <p className="font-semibold tabular-nums text-slate-950">
                      {money(row.recommendedAmount ?? row.amountRequested)}
                    </p>
                    <p className="text-[11px] text-slate-600">{row.termMonths} meses</p>
                  </TableCell>
                  <TableCell className="py-3">
                    <div className="flex flex-col items-start gap-1">
                      <Badge tone={statusTone(row.status)}>
                        {creditApprovalStatusLabel(row.status)}
                      </Badge>
                      {row.signedDocument ? (
                        <Badge tone="green">Documentos firmados</Badge>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell className="py-3 text-right">
                    <Button
                      size="sm"
                      variant={row.status === 'en_revision_gerencia' ? 'primary' : 'secondary'}
                      className="max-w-full whitespace-normal px-2 py-1 text-left"
                      onClick={() => onOpen(row.id)}
                    >
                      {row.status === 'en_revision_gerencia' && canApprove
                        ? 'Revisar y decidir'
                        : 'Ver detalle'}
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
              <Badge tone={statusTone(row.status)}>
                {creditApprovalStatusLabel(row.status)}
              </Badge>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div>
                <p className="text-[10.5px] font-medium text-slate-600">Monto</p>
                <p className="font-semibold tabular-nums text-slate-950">
                  {money(row.recommendedAmount ?? row.amountRequested)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10.5px] font-medium text-slate-600">Plazo / Destino</p>
                <p className="font-medium leading-snug text-slate-950">{row.termMonths} meses</p>
                <p className="line-clamp-2 text-[11px] text-slate-600">{row.purpose}</p>
              </div>
            </div>
            <Button
              size="sm"
              variant={row.status === 'en_revision_gerencia' ? 'primary' : 'secondary'}
              className="mt-3 w-full justify-center whitespace-normal"
              onClick={() => onOpen(row.id)}
            >
              {row.status === 'en_revision_gerencia' && canApprove
                ? 'Revisar y decidir'
                : 'Ver detalle'}
            </Button>
          </Card>
        ))}
      </div>
    </>
  )
}

function CreditApprovalDetailModal({
  applicationId,
  onClose,
  onDecided,
}: {
  applicationId: string
  onClose: () => void
  onDecided: (message: string) => void
}) {
  const detail = useCreditApplication(applicationId)
  const configuration = useConfiguration()
  const managementReview = useManagementReview()
  const canApprove = useAuthStore((state) => state.can('loans.presidency_approve'))
  const [panel, setPanel] = useState<'approve' | 'reject' | null>(null)
  const [generatingPdf, setGeneratingPdf] = useState(false)
  const [pdfError, setPdfError] = useState('')

  if (detail.isPending) {
    return (
      <Modal open onClose={onClose} title="Solicitud de crédito" size="xl" footer={<Button variant="secondary" onClick={onClose}>Cerrar</Button>}>
        <LoadingState label="Cargando detalle de la solicitud…" />
      </Modal>
    )
  }
  if (detail.isError) {
    return (
      <Modal open onClose={onClose} title="Solicitud de crédito" size="xl" footer={<Button variant="secondary" onClick={onClose}>Cerrar</Button>}>
        <ErrorState message={getErrorMessage(detail.error)} onRetry={() => void detail.refetch()} />
      </Modal>
    )
  }
  const application = detail.data
  if (!application) return null

  const committeeDecision =
    application.decisions.find((decision) => decision.stage === 'comite' || decision.stage === 'committee') ?? null
  const requested = Number(application.amountRequested)
  const suggestedAmount =
    application.recommendedAmount ?? committeeDecision?.amountApproved ?? application.amountRequested
  const isPending = application.status === 'en_revision_gerencia'
  const canDecide = isPending && canApprove
  const signedDocumentsComplete =
    application.signedDocumentsComplete ?? Boolean(application.signedDocument)
  const disbursementLabel = application.loan
    ? application.loan.disbursedOn
      ? `Desembolsado el ${dateOnly(application.loan.disbursedOn)}`
      : application.status === 'por_desembolsar' || application.status === 'aprobada_gerencia'
        ? 'Por desembolsar (entrega pendiente)'
        : 'Pendiente de desembolso'
    : 'Pendiente de desembolso'

  async function handleDownloadPdf() {
    setPdfError('')
    setGeneratingPdf(true)
    try {
      await downloadApplicationPdf(application, configuration.data?.comiteIntegrantes ?? [])
    } catch (error) {
      setPdfError(getErrorMessage(error))
    } finally {
      setGeneratingPdf(false)
    }
  }

  async function submitReview(decision: 'approve' | 'reject', observation: string, amountApproved?: string) {
    try {
      await managementReview.mutateAsync({
        applicationId,
        input: {
          decision,
          observation: observation.trim(),
          amountApproved:
            decision === 'approve' && amountApproved?.trim() ? amountApproved.trim() : undefined,
        },
      })
      onDecided(
        decision === 'approve'
          ? `Solicitud ${application.applicationCode} aprobada por Gerencia: pasa a POR_DESEMBOLSAR. El desembolso se registra al entregar el capital.`
          : `Solicitud ${application.applicationCode} rechazada por Gerencia (RECHAZADO).`,
      )
    } catch {
      // El error se muestra desde managementReview.error.
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`${application.applicationCode} · ${creditApprovalStatusLabel(application.status)}`}
      description={`${application.member.name} · ${application.member.memberCode} · ${application.product.name}`}
      size="xl"
      footer={
        <Button variant="secondary" onClick={onClose} disabled={managementReview.isPending}>
          Cerrar
        </Button>
      }
    >
      <div className="space-y-4">
        {managementReview.isError ? (
          <Alert tone="error">{getErrorMessage(managementReview.error)}</Alert>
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

        <div className="grid grid-cols-2 gap-2 text-[11.5px] sm:grid-cols-4">
          <DetailTile label="Socio" value={application.member.name} hint={`${application.member.memberCode}${application.memberPhone ? ` · ${application.memberPhone}` : ''}`} />
          <DetailTile label="Producto" value={application.product.name} />
          <DetailTile label="Monto solicitado" value={money(application.amountRequested)} />
          <DetailTile label="Monto aprobado / recomendado" value={money(suggestedAmount)} />
          <DetailTile label="Plazo" value={`${application.termMonths} meses`} />
          <DetailTile label="Modalidad de pago" value={creditModalityLabel(application.modalidadPago)} />
          <DetailTile label="Desembolso" value={disbursementLabel} />
          <DetailTile label="Estado" value={<Badge tone={statusTone(application.status)}>{creditApprovalStatusLabel(application.status)}</Badge>} />
        </div>

        <div className="rounded-lg border border-[var(--border)] bg-white p-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
            Destino del crédito
          </p>
          <p className="mt-1 text-xs leading-relaxed">{application.purpose}</p>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-white p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
              Observación del Comité / Mesa de Crédito
            </p>
            {committeeDecision ? (
              <Badge tone={committeeDecision.decision === 'approved' ? 'green' : 'red'}>
                {decisionResultLabel(committeeDecision.decision)}
              </Badge>
            ) : (
              <Badge tone="amber">Sin dictamen registrado</Badge>
            )}
          </div>
          {committeeDecision ? (
            <>
              <p className="mt-2 text-xs leading-relaxed">{committeeDecision.reason}</p>
              <p className="mt-1.5 text-[11px] text-[var(--muted-foreground)]">
                {committeeDecision.actorName ?? 'Comité de Crédito'}
                {committeeDecision.actorRole ? ` · ${committeeDecision.actorRole}` : ''}
                {committeeDecision.decidedAt ? ` · ${dateTime(committeeDecision.decidedAt)}` : ''}
                {committeeDecision.amountApproved ? ` · Monto: ${money(committeeDecision.amountApproved)}` : ''}
              </p>
            </>
          ) : (
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">
              No se encontró una observación registrada por el Comité para esta solicitud.
            </p>
          )}
        </div>

        <SignedDocumentPanel
          applicationId={application.id}
          status={application.status}
          signedDocument={application.signedDocument}
          signedDocuments={application.signedDocuments}
          signedDocumentsComplete={signedDocumentsComplete}
          allowUpload={isPending && !signedDocumentsComplete && canDecide}
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            icon={<Download size={14} />}
            loading={generatingPdf}
            onClick={() => void handleDownloadPdf()}
          >
            Descargar PDF oficial A4 (con firmas)
          </Button>
          <span className="text-[11px] text-[var(--muted-foreground)]">
            Genera la Solicitud de Crédito oficial A4 de 2 páginas con las 6 secciones y los bloques
            de firma de Comité de Crédito, Garante y Responsable (Socio).
          </span>
        </div>

        {isPending ? (
          canDecide ? (
            panel === null ? (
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
                    onClick={() => {
                      managementReview.reset()
                      setPanel('approve')
                    }}
                  >
                    Aprobación final de Gerencia
                  </Button>
                  <Button
                    variant="danger"
                    icon={<XCircle size={14} />}
                    onClick={() => {
                      managementReview.reset()
                      setPanel('reject')
                    }}
                  >
                    Rechazo / Observación
                  </Button>
                </div>
              </div>
            ) : panel === 'approve' ? (
              <GerenciaDecisionForm
                title="Aprobación final de Gerencia"
                description="La solicitud pasará a POR_DESEMBOLSAR. Queda registrado el usuario, rol, fecha y observación de Gerencia. El desembolso real se registra después en Créditos → Gerencia y Desembolso."
                confirmLabel="Aprobar en Gerencia (POR_DESEMBOLSAR)"
                decision="approve"
                suggestedAmount={suggestedAmount}
                defaultObservation="Aprobado por Gerencia. Pasa a POR_DESEMBOLSAR."
                loading={managementReview.isPending}
                onCancel={() => setPanel(null)}
                onSubmit={(observation, amountApproved) =>
                  void submitReview('approve', observation, amountApproved)
                }
              />
            ) : (
              <GerenciaDecisionForm
                title="Rechazo / Observación de Gerencia"
                description="La solicitud pasará a RECHAZADO. El motivo u observación es obligatorio y queda en la auditoría."
                confirmLabel="Registrar rechazo"
                decision="reject"
                loading={managementReview.isPending}
                onCancel={() => setPanel(null)}
                onSubmit={(observation) => void submitReview('reject', observation)}
              />
            )
          ) : (
            <Alert tone="info" title="Solo lectura">
              Tu perfil puede consultar la solicitud, pero la aprobación final o el rechazo requieren el permiso de
              Gerencia (`loans.presidency_approve`).
            </Alert>
          )
        ) : null}

        {Number.isFinite(requested) && isPending && canDecide && panel === 'approve' ? (
          <p className="text-[11px] text-[var(--muted-foreground)]">
            El monto aprobado no puede superar el monto solicitado ({money(application.amountRequested)}).
          </p>
        ) : null}
      </div>
    </Modal>
  )
}

function DetailTile({
  label,
  value,
  hint,
}: {
  label: string
  value: ReactNode
  hint?: string
}) {
  return (
    <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3">
      <p className="text-[10.5px] text-[var(--muted-foreground)]">{label}</p>
      <div className="mt-1 text-xs font-semibold">{value}</div>
      {hint ? <p className="mt-0.5 text-[10.5px] text-[var(--muted-foreground)]">{hint}</p> : null}
    </div>
  )
}

function GerenciaDecisionForm({
  title,
  description,
  confirmLabel,
  decision,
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
      setError('Para rechazar debes registrar el motivo u observación (mínimo 3 caracteres).')
      return
    }
    if (decision === 'approve') {
      const amountText = amount.trim()
      if (!/^\d+(\.\d{1,2})?$/.test(amountText) || Number(amountText) <= 0) {
        setError('Ingresa un monto aprobado válido (mayor a cero, hasta dos decimales).')
        return
      }
      onSubmit(observation, amountText)
      return
    }
    onSubmit(observation)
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
          label={decision === 'approve' ? 'Observación de Gerencia' : 'Motivo / observación del rechazo'}
          required={decision === 'reject'}
          className={decision === 'approve' ? undefined : 'sm:col-span-2'}
        >
          <Textarea
            rows={2}
            value={observation}
            onChange={(event) => setObservation(event.target.value)}
            placeholder={
              decision === 'reject'
                ? 'Describe el motivo del rechazo o la observación de Gerencia…'
                : 'Observación de la aprobación final…'
            }
          />
        </Field>
      </div>
      {error ? <p className="mt-2 text-[11px] font-medium text-[var(--destructive)]">{error}</p> : null}
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <Button size="sm" variant="secondary" onClick={onCancel} disabled={loading}>
          Cancelar
        </Button>
        <Button size="sm" variant={decision === 'reject' ? 'danger' : 'primary'} loading={loading} onClick={submit}>
          {confirmLabel}
        </Button>
      </div>
    </div>
  )
}

function AdminExpensesTab() {
  const query = useAdminExpenses()
  const canCreate = useAuthStore((state) =>
    state.canAny(ADMIN_EXPENSE_CREATE_PERMISSIONS),
  )
  const [expenseOpen, setExpenseOpen] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)

  const summary = query.data?.summary
  const movements = query.data?.data ?? []

  const columns: Array<Column<AdminExpenseMovement>> = [
    {
      key: 'date',
      header: 'Fecha',
      cell: (row) => <span className="font-medium tabular-nums">{dateOnly(row.expenseDate)}</span>,
    },
    {
      key: 'concept',
      header: 'Concepto / Para qué se sacó',
      cell: (row) => (
        <div className="max-w-[320px]">
          <p className="font-medium text-[var(--foreground)]">{row.concept}</p>
          {row.note ? (
            <p className="mt-0.5 text-[11px] leading-snug text-[var(--muted-foreground)]">
              {row.note}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'responsible',
      header: 'Responsable',
      cell: (row) => <span className="text-[12px]">{row.responsible}</span>,
    },
    {
      key: 'amount',
      header: 'Monto',
      cell: (row) => (
        <span className="font-semibold tabular-nums text-[#a8403c]">-{money(row.amount)}</span>
      ),
      className: 'text-right',
      headerClassName: 'text-right',
    },
    {
      key: 'entry',
      header: 'Asiento',
      cell: (row) =>
        row.journalEntryNumber ? (
          <span className="font-mono text-[11px] font-semibold text-[var(--primary)]">
            {row.journalEntryNumber}
          </span>
        ) : (
          <span className="text-[11px] text-[var(--muted-foreground)]">—</span>
        ),
    },
  ]

  return (
    <div className="space-y-4">
      {notice ? <Alert tone={notice.tone}>{notice.message}</Alert> : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Total Recaudado"
          value={query.isPending ? '…' : money(summary?.totalCollected ?? '0.00')}
          tone="green"
          icon={<HandCoins size={15} />}
          hint="Descuentos administrativos acumulados"
        />
        <StatCard
          label="Total Gastado / Egresado"
          value={query.isPending ? '…' : money(summary?.totalSpent ?? '0.00')}
          tone="amber"
          icon={<ArrowUpFromLine size={15} />}
          hint={`${number(summary?.movementsCount ?? 0)} egreso(s) registrado(s)`}
        />
        <StatCard
          label="Saldo Disponible"
          value={query.isPending ? '…' : money(summary?.availableBalance ?? '0.00')}
          tone="blue"
          icon={<Wallet size={15} />}
          hint="Recaudado menos egresos del fondo"
        />
      </div>

      <Card>
        <CardHeader
          title="Fondo de Gastos Administrativos"
          description="Control contable de los descuentos por Ahorro Mensual y de los egresos autorizados por Gerencia. Cada egreso descuenta automáticamente del saldo disponible y genera asiento contable."
          icon={<ReceiptText size={16} />}
          actions={
            canCreate ? (
              <Button
                size="sm"
                icon={<ArrowUpFromLine size={14} />}
                onClick={() => {
                  setNotice(null)
                  setExpenseOpen(true)
                }}
              >
                Registrar egreso
              </Button>
            ) : (
              <Badge tone="gray">Solo lectura</Badge>
            )
          }
        />

        {query.isError ? (
          <ErrorState
            message={getErrorMessage(query.error)}
            onRetry={() => void query.refetch()}
          />
        ) : query.isPending ? (
          <LoadingState label="Cargando Fondo de Gastos Administrativos…" />
        ) : movements.length === 0 ? (
          <EmptyState
            icon={<ReceiptText size={18} />}
            title="Sin egresos registrados"
            description="Cuando Gerencia registre un egreso del fondo aparecerá aquí con su fecha, concepto, responsable y asiento contable."
          />
        ) : (
          <DataTable
            columns={columns}
            rows={movements}
            rowKey={(row) => row.id}
            emptyTitle="Sin egresos registrados"
            tableClassName="min-w-[760px]"
          />
        )}
      </Card>

      {expenseOpen ? (
        <AdminExpenseModal
          availableBalance={summary?.availableBalance ?? '0.00'}
          onClose={() => setExpenseOpen(false)}
          onSaved={(message) => {
            setExpenseOpen(false)
            setNotice({ tone: 'success', message })
          }}
        />
      ) : null}
    </div>
  )
}

function AdminExpenseModal({
  availableBalance,
  onClose,
  onSaved,
}: {
  availableBalance: string
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const authUser = useAuthStore((state) => state.user)
  const create = useCreateAdminExpense()
  const [expenseDate, setExpenseDate] = useState(todayIso())
  const [concept, setConcept] = useState('')
  const [amount, setAmount] = useState('')
  const [responsible, setResponsible] = useState(authUser?.name ?? '')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  async function submit() {
    setError('')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expenseDate)) {
      setError('Selecciona la fecha del egreso.')
      return
    }
    if (concept.trim().length < 3) {
      setError('Describe el concepto o para qué se sacó el dinero (mínimo 3 caracteres).')
      return
    }
    const numericAmount = Number(amount)
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Ingresa un monto mayor a cero.')
      return
    }
    if (numericAmount > Number(availableBalance) + 0.0001) {
      setError(`El monto no puede superar el saldo disponible (${money(availableBalance)}).`)
      return
    }
    if (responsible.trim().length < 2) {
      setError('Indica el responsable del egreso.')
      return
    }

    try {
      const response = await create.mutateAsync({
        expenseDate,
        concept: concept.trim(),
        amount: numericAmount.toFixed(2),
        responsible: responsible.trim(),
        note: note.trim() || null,
      })
      onSaved(
        `Egreso registrado por ${money(response.data.amount)}. Saldo disponible: ${money(response.summary.availableBalance)}.`,
      )
    } catch (submitError) {
      setError(getErrorMessage(submitError))
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Registrar egreso de Gastos Administrativos"
      description={`Saldo disponible actual: ${money(availableBalance)}. El egreso se respalda con asiento contable y queda auditado.`}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={create.isPending}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            icon={<ArrowUpFromLine size={15} />}
            loading={create.isPending}
            onClick={() => void submit()}
          >
            Registrar egreso
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error ? <Alert tone="error">{error}</Alert> : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Fecha del egreso" required>
            <Input
              type="date"
              value={expenseDate}
              onChange={(event) => setExpenseDate(event.target.value)}
            />
          </Field>
          <Field
            label="Monto (USD)"
            required
            hint={`Saldo disponible: ${money(availableBalance)}`}
          >
            <Input
              type="number"
              min="0.01"
              step="0.01"
              inputMode="decimal"
              max={availableBalance}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="0.00"
            />
          </Field>
        </div>
        <Field label="Concepto / Para qué se sacó" required>
          <Input
            value={concept}
            onChange={(event) => setConcept(event.target.value)}
            maxLength={300}
            placeholder="Ej. Compra de papelería, mantenimiento, servicios básicos…"
          />
        </Field>
        <Field label="Responsable" required>
          <Input
            value={responsible}
            onChange={(event) => setResponsible(event.target.value)}
            maxLength={180}
            placeholder="Nombre de quien autoriza o recibe el egreso"
          />
        </Field>
        <Field label="Observación (opcional)">
          <Textarea
            rows={3}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={800}
            placeholder="Detalle adicional, comprobante o referencia…"
          />
        </Field>
      </div>
    </Modal>
  )
}

function FinesAccountingTab() {
  const finesQuery = useSecretariatFines({ estado: 'TODAS' })
  const membersQuery = useSecretariatMembers(undefined, true)
  const canCollect = useAuthStore((state) =>
    state.canAny(['fines.collect', 'fines.review', 'governance.manage']),
  )
  const [estadoFilter, setEstadoFilter] = useState<FineFilter>('TODAS')
  const [payingFine, setPayingFine] = useState<SecretariatFine | null>(null)
  const [notice, setNotice] = useState<Notice>(null)

  const fines = finesQuery.data ?? []
  const membersById = useMemo(
    () => new Map((membersQuery.data ?? []).map((member) => [member.id, member])),
    [membersQuery.data],
  )

  const totals = useMemo(() => {
    let generated = 0
    let collected = 0
    let pending = 0
    let paidCount = 0
    let pendingCount = 0
    for (const fine of fines) {
      generated += Number(fine.monto || 0)
      collected += Number(fine.montoPagado || 0)
      if (fine.estado === 'PAGADA') paidCount += 1
      if (fine.estado === 'PENDIENTE') {
        pendingCount += 1
        pending += Number(fine.saldoPendiente || 0)
      }
    }
    return { generated, collected, pending, paidCount, pendingCount }
  }, [fines])

  const filteredFines = useMemo(
    () => (estadoFilter === 'TODAS' ? fines : fines.filter((fine) => fine.estado === estadoFilter)),
    [fines, estadoFilter],
  )

  const columns: Array<Column<SecretariatFine>> = [
    {
      key: 'member',
      header: 'Socio',
      cell: (fine) => {
        const member = membersById.get(fine.memberId)
        const identity = member?.identityNumber
        return (
          <div>
            <p className="font-medium text-[var(--foreground)]">{fine.memberName}</p>
            <p className="text-[11px] text-[var(--muted-foreground)]">
              {identity ? `${member?.identityTypeLabel ?? 'Cédula'} ${identity} · ` : ''}
              {fine.memberCode}
            </p>
          </div>
        )
      },
    },
    {
      key: 'reason',
      header: 'Motivo',
      cell: (fine) => (
        <div className="max-w-[280px]">
          <p className="text-[12px] leading-snug">{fine.concepto}</p>
          <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">{fine.meetingTitle}</p>
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Fecha',
      cell: (fine) => (fine.fechaGeneracion ? dateOnly(fine.fechaGeneracion) : '—'),
    },
    {
      key: 'amount',
      header: 'Monto',
      cell: (fine) => (
        <div className="text-right">
          <p className="font-semibold tabular-nums">{money(fine.monto)}</p>
          {fine.estado === 'PENDIENTE' && Number(fine.montoPagado) > 0 ? (
            <p className="text-[11px] text-[var(--muted-foreground)]">
              Pagado {money(fine.montoPagado)} · Saldo {money(fine.saldoPendiente)}
            </p>
          ) : null}
        </div>
      ),
      className: 'text-right',
      headerClassName: 'text-right',
    },
    {
      key: 'status',
      header: 'Estado',
      cell: (fine) => <Badge tone={fineAccountingTone(fine.estado)}>{fineAccountingLabel(fine.estado)}</Badge>,
    },
    {
      key: 'action',
      header: 'Acción',
      cell: (fine) => {
        if (fine.estado !== 'PENDIENTE') {
          return <span className="text-[11px] text-[var(--muted-foreground)]">—</span>
        }
        if (!canCollect) {
          return <span className="text-[11px] text-[var(--muted-foreground)]">Solo lectura</span>
        }
        return (
          <Button
            size="sm"
            icon={<Banknote size={14} />}
            onClick={() => {
              setNotice(null)
              setPayingFine(fine)
            }}
          >
            Registrar cobro
          </Button>
        )
      },
      className: 'text-right',
      headerClassName: 'text-right',
    },
  ]

  return (
    <div className="space-y-4">
      {notice ? <Alert tone={notice.tone}>{notice.message}</Alert> : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Total Multas Generadas"
          value={money(totals.generated.toFixed(2))}
          tone="blue"
          icon={<Scale size={15} />}
          hint={`${number(fines.length)} multa(s) registradas en el sistema`}
        />
        <StatCard
          label="Total Recaudado (Pagadas)"
          value={money(totals.collected.toFixed(2))}
          tone="green"
          icon={<CheckCircle2 size={15} />}
          hint={`${number(totals.paidCount)} multa(s) pagada(s)`}
        />
        <StatCard
          label="Pendiente por Cobrar"
          value={money(totals.pending.toFixed(2))}
          tone="amber"
          icon={<Banknote size={15} />}
          hint={`${number(totals.pendingCount)} multa(s) pendiente(s)`}
        />
      </div>

      <Card>
        <CardHeader
          title="Control contable de multas"
          description={`${filteredFines.length} multa(s) según el filtro seleccionado. Los pagos registrados actualizan los totales contables en tiempo real.`}
          icon={<Scale size={16} />}
          actions={
            <Badge tone={estadoFilter === 'TODAS' ? 'gray' : 'blue'}>
              {estadoFilter === 'TODAS' ? 'Todos los estados' : fineAccountingLabel(estadoFilter)}
            </Badge>
          }
        />
        <div className="flex flex-wrap items-end gap-3 border-b border-[var(--border)] px-5 py-4">
          <Field label="Filtrar por estado" className="w-full sm:w-56">
            <Select
              value={estadoFilter}
              onChange={(event) => setEstadoFilter(event.target.value as FineFilter)}
              aria-label="Filtrar multas por estado"
            >
              <option value="TODAS">Todos los estados</option>
              <option value="PENDIENTE">Pendiente</option>
              <option value="PAGADA">Pagada</option>
              <option value="EXONERADA">Anulada</option>
            </Select>
          </Field>
        </div>

        {finesQuery.isError ? (
          <ErrorState message={getErrorMessage(finesQuery.error)} onRetry={() => void finesQuery.refetch()} />
        ) : finesQuery.isPending ? (
          <LoadingState label="Cargando contabilidad de multas…" />
        ) : filteredFines.length === 0 ? (
          <EmptyState
            title="Sin multas para mostrar"
            description="Las multas se generan automáticamente al registrar una Falta injustificada en Secretaría. Cambia el filtro si buscas una multa existente."
            icon={<Scale size={18} />}
          />
        ) : (
          <DataTable
            columns={columns}
            rows={filteredFines}
            rowKey={(fine) => fine.id}
            emptyTitle="Sin multas para mostrar"
            tableClassName="min-w-[900px]"
          />
        )}
      </Card>

      {payingFine ? (
        <PayFineModal
          fine={payingFine}
          onClose={() => setPayingFine(null)}
          onSaved={(message) => {
            setPayingFine(null)
            setNotice({ tone: 'success', message })
          }}
        />
      ) : null}
    </div>
  )
}
