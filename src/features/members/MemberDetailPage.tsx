import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowDownToLine, ArrowLeft, ArrowUpFromLine, BadgeCheck, CheckCircle2, CreditCard, Download, Eye, FileText, HeartHandshake, KeyRound, Pencil, Printer, ShieldCheck, Upload, UserRound, Wallet } from 'lucide-react'
import { Alert, Modal } from '@/components/ui'
import { Badge, StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { PageHeader, StatCard } from '@/components/ui/PageHeader'
import { ErrorState, LoadingState } from '@/components/ui/States'
import { ReceiptDetailModal } from '@/features/receipts/ReceiptDetailModal'
import { MemberCredentialsDialog } from '@/features/members/MemberCredentialsDialog'
import {
  MemberDocumentDialog,
  memberDocumentTypeLabels,
} from '@/features/members/MemberDocumentDialog'
import { MemberFormDialog } from '@/features/members/MemberFormDialog'
import { MemberPlanillaLuzDialog } from '@/features/members/MemberPlanillaLuzDialog'
import { MemberRegistrationSheet } from '@/features/members/MemberRegistrationSheet'
import { MemberStatusDialog } from '@/features/members/MemberStatusDialog'
import { useConfiguration } from '@/features/configuration/hooks'
import { useMemberDetail, useMyMember, useResetMemberAccess } from '@/features/members/hooks'
import { AdminAccountMovementDialog } from '@/features/savings/AdminAccountMovementDialog'
import { useMemberSavings, useSavingsStatement } from '@/features/savings/hooks'
import {
  ACTIVE_ACCOUNT_NAME,
  ACTIVE_ACCOUNT_TYPE,
  isVisibleAccountType,
} from '@/lib/agroMappers'
import { membersApi, type MemberDocument, type MemberInitialCredentials } from '@/features/members/api'
import {
  DEFAULT_AUTHORIZATION_TEXT,
  DEFAULT_TERMS_TEXT,
  formatFileSize,
  identityTypeLabel,
} from '@/features/members/schemas'
import type { AccountMovementDirection, SavingsAccountType } from '@/features/savings/api'
import { useAuthStore } from '@/stores/useAuthStore'
import { dateOnly, dateTime, initials, money, number, statusLabel } from '@/lib/format'
import { getErrorMessage } from '@/lib/forms'

export default function MemberDetailPage() {
  const { memberId } = useParams<{ memberId: string }>()
  const isSelf = !memberId || memberId === 'me'
  const byId = useMemberDetail(isSelf ? null : memberId ?? null)
  const me = useMyMember(isSelf)
  const query = isSelf ? me : byId
  const data = query.data
  const savings = useMemberSavings(data?.member.id ?? null)
  const statement = useSavingsStatement(data?.member.id ?? null, {
    accountType: ACTIVE_ACCOUNT_TYPE,
    page: 1,
    limit: 12,
  })
  const canManage = useAuthStore((state) => state.can('members.manage'))
  const canCollect = useAuthStore((state) => state.can('savings.collect'))
  const [editOpen, setEditOpen] = useState(false)
  const [statusOpen, setStatusOpen] = useState(false)
  const [movement, setMovement] = useState<{
    accountType: SavingsAccountType
    direction: AccountMovementDirection
  } | null>(null)
  const [receiptId, setReceiptId] = useState<string | null>(null)
  const [documentOpen, setDocumentOpen] = useState(false)
  const [planillaOpen, setPlanillaOpen] = useState(false)
  const [pdfBusy, setPdfBusy] = useState(false)
  const configurationQuery = useConfiguration()
  const [documentError, setDocumentError] = useState<string | null>(null)
  const [resetOpen, setResetOpen] = useState(false)
  const [resetCredentials, setResetCredentials] = useState<MemberInitialCredentials | null>(null)
  const resetAccess = useResetMemberAccess(data?.member.id ?? '')
  const primaryPhone =
    data?.contacts.find((contact) => contact.kind === 'phone' || contact.kind === 'mobile')?.value ??
    null

  async function viewCedulaPdf() {
    if (!data) return
    setDocumentError(null)
    setPdfBusy(true)

    // Se abre la pestaña dentro del gesto del usuario para evitar bloqueos de
    // ventanas emergentes; luego se carga el PDF autenticado como blob.
    const previewWindow = window.open('about:blank', '_blank')
    if (previewWindow) previewWindow.opener = null

    try {
      const blob = await membersApi.downloadCedulaPdf(data.member.id, { inline: true })
      const url = URL.createObjectURL(blob)

      if (previewWindow) {
        previewWindow.location.href = url
      } else {
        const anchor = window.document.createElement('a')
        anchor.href = url
        anchor.target = '_blank'
        anchor.rel = 'noopener noreferrer'
        window.document.body.appendChild(anchor)
        anchor.click()
        anchor.remove()
      }

      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (error) {
      previewWindow?.close()
      setDocumentError(getErrorMessage(error))
    } finally {
      setPdfBusy(false)
    }
  }

  async function downloadCedulaPdf() {
    if (!data) return
    setDocumentError(null)
    try {
      const blob = await membersApi.downloadCedulaPdf(data.member.id)
      const url = URL.createObjectURL(blob)
      const anchor = window.document.createElement('a')
      anchor.href = url
      anchor.download = data.cedulaPdf?.fileName ?? 'cedula-identidad.pdf'
      window.document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
    } catch (error) {
      setDocumentError(getErrorMessage(error))
    }
  }

  // Solo se muestra el Fondo de la Caja: saldo y disponible propios, sin sumar
  // los saldos de las cuentas ocultas temporalmente.
  const ordinaryBalance =
    savings.data?.balances.ordinarySavings ??
    data?.financial.savings.balances.ordinarySavings ??
    '0.00'
  const ordinaryAvailable = savings.data?.balances.available.ordinarySavings ?? '0.00'
  const ordinaryBlocked = savings.data
    ? Math.max(
        0,
        Number(savings.data.balances.ordinarySavings) -
          Number(savings.data.balances.available.ordinarySavings),
      ).toFixed(2)
    : undefined

  const receiptItems = (statement.data?.data ?? [])
    .filter((item) => isVisibleAccountType(item.accountType) && item.receipt)
    .slice(0, 8)

  async function downloadDocument(document: MemberDocument) {
    if (!data) return
    try {
      const blob = await membersApi.downloadDocument(data.member.id, document.id)
      const url = URL.createObjectURL(blob)
      const anchor = window.document.createElement('a')
      anchor.href = url
      anchor.download = document.fileName ?? `${document.documentType}.pdf`
      window.document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
    } catch (error) {
      window.alert(getErrorMessage(error))
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow={isSelf ? 'Mi espacio' : 'Ficha del socio'}
        title={data ? data.person.name : isSelf ? 'Mi ficha' : 'Ficha del socio'}
        description={data ? `${data.member.memberCode} · ${statusLabel(data.member.status)}` : 'Consolidado de identidad, contactos, ahorro, crédito y seguro.'}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!isSelf ? (
              <Link to="/members" className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--border)] bg-white px-3.5 text-sm font-medium hover:bg-[var(--muted)]">
                <ArrowLeft size={15} /> Volver
              </Link>
            ) : null}
            {data && !isSelf ? (
              <Button
                variant="secondary"
                icon={<Printer size={15} />}
                onClick={() => window.print()}
              >
                Imprimir / Descargar Ficha PDF
              </Button>
            ) : null}
            {canManage && data ? (
              <>
                <Button variant="secondary" icon={<Pencil size={15} />} onClick={() => setEditOpen(true)}>
                  Editar
                </Button>
                <Button variant="subtle" icon={<ShieldCheck size={15} />} onClick={() => setStatusOpen(true)}>
                  Cambiar estado
                </Button>
                <Button variant="secondary" icon={<KeyRound size={15} />} onClick={() => setResetOpen(true)}>
                  Restablecer acceso
                </Button>
              </>
            ) : null}
          </div>
        }
      />

      {query.isPending ? <LoadingState label="Cargando ficha…" /> : null}
      {query.isError ? <ErrorState message={getErrorMessage(query.error)} onRetry={() => query.refetch()} /> : null}

      {data ? (
        <div className="space-y-4">
          <Card className="overflow-hidden">
            <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-[var(--accent)] text-lg font-bold text-[var(--primary)] ring-1 ring-inset ring-[#d6e7dd]">
                  {initials(data.person.name)}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[22px] font-semibold tracking-[-0.02em]">{data.person.name}</h2>
                    <StatusBadge value={data.member.status} />
                  </div>
                  <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                    {data.member.memberCode} · Ingreso {dateOnly(data.member.joinedOn)} · {number(data.membership.monthsAsMember)} meses de antigüedad
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
                    {identityTypeLabel(data.person.identityType)}:{' '}
                    {data.person.identityNumber ?? (data.person.identityLast4 ? `••••${data.person.identityLast4}` : 'No registrado')}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <Badge tone={data.user ? 'green' : 'gray'}>{data.user ? `Usuario ${data.user.username}` : 'Sin usuario'}</Badge>
                <Badge tone={data.membership.missedContributions > 0 ? 'amber' : 'green'}>
                  {number(data.membership.missedContributions)} faltas
                </Badge>
              </div>
            </div>
          </Card>

          {!isSelf ? (
            <MemberRegistrationSheet
              data={data}
              authorizationText={
                configurationQuery.data?.textoAutorizacionCaja?.trim() ||
                DEFAULT_AUTHORIZATION_TEXT
              }
              termsText={
                configurationQuery.data?.textoTerminosCondiciones?.trim() || DEFAULT_TERMS_TEXT
              }
              isSelf={isSelf}
              canManage={canManage}
              onEditBeneficiary={() => setEditOpen(true)}
              onViewCedulaPdf={() => void viewCedulaPdf()}
              onDownloadCedulaPdf={() => void downloadCedulaPdf()}
              onDownloadDocument={(document) => void downloadDocument(document)}
            />
          ) : null}

          <div className="grid gap-3">
            <AccountCard
              title={ACTIVE_ACCOUNT_NAME}
              description="Ahorro principal del socio. El retiro se habilita en el cierre anual."
              balance={ordinaryBalance}
              available={ordinaryAvailable}
              blocked={ordinaryBlocked}
              icon={<Wallet size={17} />}
              tone="blue"
              canDeposit={canCollect}
              canWithdraw={canCollect}
              onDeposit={() => setMovement({ accountType: ACTIVE_ACCOUNT_TYPE, direction: 'deposit' })}
              onWithdraw={() => setMovement({ accountType: ACTIVE_ACCOUNT_TYPE, direction: 'withdrawal' })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Total disponible" value={money(ordinaryAvailable)} icon={<Wallet size={15} />} tone="green" hint={`Saldo ${money(ordinaryBalance)}`} />
            <StatCard label="Cartera pendiente" value={money(data.financial.loans.totalOutstanding)} icon={<CreditCard size={15} />} tone="amber" hint={`${number(data.financial.loans.active)} créditos activos`} />
            <StatCard label="Coberturas" value={number(data.financial.insurance.activeCoverages)} icon={<HeartHandshake size={15} />} tone="blue" hint={`${number(data.financial.insurance.totalCoverages)} pólizas`} />
            <StatCard label="Estado" value={statusLabel(data.member.status)} icon={<BadgeCheck size={15} />} tone="violet" hint={`Desde ${dateOnly(data.member.statusSince)}`} />
          </div>

          {data.initialContribution ? (
            <Card className="overflow-hidden border-[#cfe4d5] bg-[#f8fbf9]">
              <div className="flex flex-wrap items-start justify-between gap-3 p-4">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#eaf4ed] text-[#2b6038]">
                    <ShieldCheck size={18} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[13px] font-semibold text-[var(--foreground)]">
                        Aportación Inicial:
                      </p>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#cfe4d5] bg-[#eaf4ed] px-2.5 py-1 text-[10.5px] font-bold text-[#2b6038]">
                        <CheckCircle2 size={12} /> Pagada (Pago único)
                      </span>
                    </div>
                    <p className="mt-1 text-[11.5px] text-[var(--muted-foreground)]">
                      Comprobante{' '}
                      <b className="font-mono text-[var(--foreground)]">
                        {data.initialContribution.receiptNumber}
                      </b>{' '}
                      · Fecha {dateOnly(data.initialContribution.paymentDate)}
                    </p>
                  </div>
                </div>
                <span className="rounded-full border border-[#cfe4d5] bg-white px-3 py-1 text-[11px] font-semibold text-[#2b6038] tabular-nums">
                  Total {money(data.initialContribution.totalAmount)}
                </span>
              </div>
              <dl className="grid gap-2 border-t border-[#dbe6e0] px-4 py-3 text-[11.5px] sm:grid-cols-3">
                <div>
                  <dt className="text-[var(--muted-foreground)]">Total Aportación Inicial</dt>
                  <dd className="mt-0.5 font-semibold text-[var(--foreground)] tabular-nums">
                    {money(data.initialContribution.totalAmount)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--muted-foreground)]">Saldo neto a Aportación</dt>
                  <dd className="mt-0.5 font-semibold text-[#2b6038] tabular-nums">
                    {money(data.initialContribution.netAmount)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--muted-foreground)]">Método de pago</dt>
                  <dd className="mt-0.5 font-semibold text-[var(--foreground)]">
                    {paymentMethodLabel(data.initialContribution.method)}
                    {data.initialContribution.externalReference ? (
                      <span className="block truncate text-[10.5px] font-normal text-[var(--muted-foreground)]">
                        Ref. {data.initialContribution.externalReference}
                      </span>
                    ) : null}
                  </dd>
                </div>
              </dl>
            </Card>
          ) : (
            <div className="flex items-start gap-2.5 rounded-xl border border-[var(--border)] bg-white px-4 py-3 text-[11.5px] leading-relaxed text-[var(--muted-foreground)]">
              <ShieldCheck size={15} className="mt-0.5 shrink-0 text-[var(--primary-soft)]" />
              <p>
                <b className="font-semibold text-[var(--foreground)]">Aportación Inicial:</b> sin
                registro para socios anteriores a este control.
              </p>
            </div>
          )}

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader title="Datos personales" icon={<UserRound size={16} />} />
              <dl className="grid gap-3 p-4 text-xs sm:grid-cols-2">
                {[
                  ['Nombres', data.person.givenNames],
                  ['Apellidos', data.person.familyNames],
                  ['Tipo de documento', identityTypeLabel(data.person.identityType)],
                  ['Número de documento', data.person.identityNumber ?? (data.person.identityLast4 ? `••••${data.person.identityLast4}` : '—')],
                  ['Nacimiento', data.person.birthDate ? dateOnly(data.person.birthDate) : '—'],
                  ['Miembro desde', dateOnly(data.member.joinedOn)],
                  [
                    'Socio patrocinador',
                    data.member.recommendedBy
                      ? `${data.member.recommendedBy.memberCode} · ${data.member.recommendedBy.name}`
                      : 'Fundador (sin patrocinador)',
                  ],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-[var(--muted-foreground)]">{label}</dt>
                    <dd className="mt-1 font-medium">{value || '—'}</dd>
                  </div>
                ))}
              </dl>
              <div className="border-t border-[var(--border)] p-4">
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">Contactos</p>
                <div className="space-y-1.5 text-xs">
                  {data.contacts.length === 0 ? <p className="text-[var(--muted-foreground)]">Sin contactos registrados.</p> : null}
                  {data.contacts.map((contact) => (
                    <div key={contact.id} className="flex items-center justify-between gap-2">
                      <span className="text-[var(--muted-foreground)]">{statusLabel(contact.kind)}</span>
                      <span className="font-medium">{contact.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            <Card>
              <CardHeader title="Resumen financiero" icon={<Wallet size={16} />} />
              <div className="grid gap-3 p-4 text-xs sm:grid-cols-2">
                <div className="rounded-lg bg-[var(--muted)] p-3">
                  <p className="text-[var(--muted-foreground)]">Cuenta de ahorro</p>
                  <p className="mt-1 font-semibold">{ACTIVE_ACCOUNT_NAME}</p>
                </div>
                <div className="rounded-lg bg-[var(--muted)] p-3">
                  <p className="text-[var(--muted-foreground)]">Saldo</p>
                  <p className="mt-1 font-semibold">{money(ordinaryBalance)}</p>
                </div>
                <div className="rounded-lg bg-[var(--muted)] p-3">
                  <p className="text-[var(--muted-foreground)]">Capital pendiente</p>
                  <p className="mt-1 font-semibold">{money(data.financial.loans.principalOutstanding)}</p>
                </div>
                <div className="rounded-lg bg-[var(--muted)] p-3">
                  <p className="text-[var(--muted-foreground)]">Interés pendiente</p>
                  <p className="mt-1 font-semibold">{money(data.financial.loans.interestOutstanding)}</p>
                </div>
              </div>
              <div className="border-t border-[var(--border)] px-4 py-3">
                <Link to={`/savings?memberId=${data.member.id}`} className="text-xs font-semibold text-[var(--primary)]">
                  Ver aportaciones y extracto →
                </Link>
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader title="Historial de estados" description="Eventos append-only de membresía." icon={<ShieldCheck size={16} />} />
            <div className="divide-y divide-[var(--border)]">
              {data.statusHistory.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-[var(--muted-foreground)]">Sin cambios de estado registrados.</p>
              ) : (
                data.statusHistory.map((event) => (
                  <div key={event.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
                    <div>
                      <p className="font-medium">
                        {statusLabel(event.fromStatus)} → {statusLabel(event.toStatus)}
                      </p>
                      <p className="text-[var(--muted-foreground)]">{event.reason}</p>
                    </div>
                    <span className="text-[var(--muted-foreground)]">{dateTime(event.recordedAt)}</span>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Expediente digital y documentos"
              description="Cédula de identidad en PDF, documentos del expediente y comprobantes generados por la Caja."
              icon={<FileText size={16} />}
            />

            <div className="border-b border-[var(--border)] px-4 py-4">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
                Cédula de identidad (PDF)
              </p>
              <div className="rounded-xl border border-[var(--border)] bg-[#fafbfa] p-3.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[var(--accent)] text-[var(--primary)]">
                      <FileText size={18} />
                    </span>
                    <div className="min-w-0">
                      {data.cedulaPdf ? (
                        <>
                          <p className="truncate text-xs font-semibold text-[var(--foreground)]">
                            {data.cedulaPdf.fileName}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">
                            {formatFileSize(data.cedulaPdf.size)}
                            {data.cedulaPdf.uploadedAt
                              ? ` · Cargado el ${dateTime(data.cedulaPdf.uploadedAt)}`
                              : ''}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="text-xs font-semibold text-[var(--foreground)]">
                            Sin PDF de cédula cargado
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">
                            {canManage && !isSelf
                              ? 'Sube el archivo PDF para completar el expediente digital del socio.'
                              : 'La administración aún no ha cargado este documento.'}
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {data.cedulaPdf ? (
                      <>
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<Eye size={13} />}
                          loading={pdfBusy}
                          onClick={() => void viewCedulaPdf()}
                        >
                          Ver PDF
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<Download size={13} />}
                          onClick={() => void downloadCedulaPdf()}
                        >
                          Descargar
                        </Button>
                      </>
                    ) : null}
                    {canManage && !isSelf ? (
                      <Button
                        size="sm"
                        icon={<Upload size={13} />}
                        onClick={() => setDocumentOpen(true)}
                      >
                        {data.cedulaPdf ? 'Reemplazar PDF' : 'Subir cédula (PDF)'}
                      </Button>
                    ) : null}
                  </div>
                </div>
                {documentError ? (
                  <div className="mt-3">
                    <Alert tone="error">{documentError}</Alert>
                  </div>
                ) : null}
              </div>
            </div>

            <div className="border-b border-[var(--border)] px-4 py-4">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
                Planilla de luz
              </p>
              <div className="rounded-xl border border-[var(--border)] bg-[#fafbfa] p-3.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[var(--accent)] text-[var(--primary)]">
                      <FileText size={18} />
                    </span>
                    <div className="min-w-0">
                      {data.planillaLuz ? (
                        <>
                          <p className="truncate text-xs font-semibold text-[var(--foreground)]">
                            {data.planillaLuz.fileName}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">
                            {formatFileSize(data.planillaLuz.byteSize)}
                            {data.planillaLuz.createdAt
                              ? ` · Cargada el ${dateOnly(data.planillaLuz.createdAt)}`
                              : ''}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="text-xs font-semibold text-[var(--foreground)]">
                            Sin planilla de luz adjunta
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">
                            {canManage && !isSelf
                              ? 'Sube la planilla de luz en PDF o imagen para completar el expediente.'
                              : 'La administración aún no ha cargado este documento.'}
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {data.planillaLuz ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<Download size={13} />}
                        onClick={() => void downloadDocument(data.planillaLuz!)}
                      >
                        Descargar
                      </Button>
                    ) : null}
                    {canManage && !isSelf ? (
                      <Button
                        size="sm"
                        icon={<Upload size={13} />}
                        onClick={() => setPlanillaOpen(true)}
                      >
                        {data.planillaLuz ? 'Reemplazar planilla' : 'Subir planilla de luz'}
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>

            <div className="border-b border-[var(--border)] px-4 py-4">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
                Otros documentos del expediente
              </p>
              <div className="divide-y divide-[var(--border)]">
                {data.documents.filter((document) => document.documentType !== 'planilla_luz')
                  .length === 0 ? (
                  <p className="py-5 text-center text-xs text-[var(--muted-foreground)]">
                    Sin otros documentos registrados en el expediente.
                  </p>
                ) : (
                  data.documents
                    .filter((document) => document.documentType !== 'planilla_luz')
                    .map((document) => (
                    <div
                      key={document.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium">
                          {memberDocumentTypeLabels[document.documentType] ?? document.documentType}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">
                          {document.fileName ?? 'Archivo sin nombre'}
                          {' · '}
                          {fileSizeLabel(document.byteSize)}
                          {document.createdAt ? ` · ${dateOnly(document.createdAt)}` : ''}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<Download size={13} />}
                        onClick={() => void downloadDocument(document)}
                      >
                        Descargar
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="px-4 py-4">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
                Comprobantes generados
              </p>
              {statement.isPending ? (
                <p className="py-3 text-xs text-[var(--muted-foreground)]">Cargando comprobantes…</p>
              ) : receiptItems.length === 0 ? (
                <p className="py-3 text-xs text-[var(--muted-foreground)]">
                  Aún no hay comprobantes de ahorro o rendimientos para este socio.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border)]">
                  {receiptItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="flex w-full flex-wrap items-center justify-between gap-2 py-2.5 text-left text-xs hover:bg-[var(--muted)]"
                      onClick={() => setReceiptId(item.receipt!.id)}
                    >
                      <span className="font-mono font-semibold text-[var(--primary)]">
                        {item.receipt!.receiptNumber}
                      </span>
                      <span className="min-w-0 flex-1 px-2 text-[var(--muted-foreground)]">
                        {statusLabel(item.movementType)}
                      </span>
                      <span className="font-semibold">{money(item.amount)}</span>
                      <span className="text-[11px] text-[var(--muted-foreground)]">
                        {item.valueDate ? dateOnly(item.valueDate) : dateTime(item.recognizedAt)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>
      ) : null}

      {editOpen && data ? (
        <MemberFormDialog key={data.member.id} open={editOpen} onClose={() => setEditOpen(false)} member={data} />
      ) : null}
      {statusOpen && data ? <MemberStatusDialog open={statusOpen} onClose={() => setStatusOpen(false)} member={data} /> : null}

      {movement && data ? (
        <AdminAccountMovementDialog
          open
          onClose={() => setMovement(null)}
          member={{
            id: data.member.id,
            memberCode: data.member.memberCode,
            name: data.person.name,
            phone: primaryPhone,
          }}
          initialAccountType={movement.accountType}
          initialDirection={movement.direction}
          lockAccountType
          onCreated={(receipt) => setReceiptId(receipt.id)}
        />
      ) : null}

      {resetOpen && data ? (
        <Modal
          open
          onClose={() => setResetOpen(false)}
          title="Restablecer acceso al Portal de Socios"
          description={`${data.person.name} · ${data.member.memberCode}`}
          size="sm"
          footer={
            <>
              <Button variant="secondary" onClick={() => setResetOpen(false)}>
                Cancelar
              </Button>
              <Button
                loading={resetAccess.isPending}
                icon={<KeyRound size={15} />}
                onClick={() =>
                  resetAccess.mutate(undefined, {
                    onSuccess: (response) => {
                      setResetCredentials(response.data)
                      setResetOpen(false)
                    },
                  })
                }
              >
                Restablecer y compartir
              </Button>
            </>
          }
        >
          <div className="space-y-3">
            <Alert tone="warning" title="Se generará una nueva contraseña">
              Se invalidarán las sesiones activas del socio y se mostrará una nueva contraseña
              temporal una sola vez. Usa esta acción cuando el socio haya perdido su acceso.
            </Alert>
            {resetAccess.isError ? (
              <Alert tone="error">{getErrorMessage(resetAccess.error)}</Alert>
            ) : null}
            <p className="text-xs text-[var(--muted-foreground)]">
              Después del restablecimiento podrás enviar las credenciales por WhatsApp o copiarlas
              para entregarlas de forma segura.
            </p>
          </div>
        </Modal>
      ) : null}

      {resetCredentials && data ? (
        <MemberCredentialsDialog
          open
          onClose={() => setResetCredentials(null)}
          memberName={data.person.name}
          memberCode={data.member.memberCode}
          phone={primaryPhone}
          credentials={resetCredentials}
        />
      ) : null}

      {documentOpen && data ? (
        <MemberDocumentDialog
          open
          onClose={() => setDocumentOpen(false)}
          memberId={data.member.id}
          memberName={data.person.name}
          currentFileName={data.cedulaPdf?.fileName ?? null}
        />
      ) : null}

      {planillaOpen && data ? (
        <MemberPlanillaLuzDialog
          open={planillaOpen}
          onClose={() => setPlanillaOpen(false)}
          memberId={data.member.id}
          memberName={data.person.name}
          currentFileName={data.planillaLuz?.fileName ?? null}
        />
      ) : null}

      <ReceiptDetailModal receiptId={receiptId} onClose={() => setReceiptId(null)} />
    </div>
  )
}

function paymentMethodLabel(method: string | null | undefined): string {
  switch ((method ?? '').toLowerCase()) {
    case 'cash':
      return 'Efectivo'
    case 'bank_transfer':
      return 'Transferencia'
    default:
      return method?.trim() || '—'
  }
}

function fileSizeLabel(value: string | null): string {
  const bytes = Number(value)
  if (!Number.isFinite(bytes) || bytes <= 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function AccountCard({
  title,
  description,
  balance,
  available,
  blocked,
  capital,
  profits,
  icon,
  tone,
  canDeposit,
  canWithdraw,
  onDeposit,
  onWithdraw,
}: {
  title: string
  description: string
  balance?: string
  available?: string
  blocked?: string
  /** Solo para el Ahorro Anual: capital neto aportado. */
  capital?: string
  /** Solo para el Ahorro Anual: rendimientos acreditados. */
  profits?: string
  icon: ReactNode
  tone: 'green' | 'blue' | 'violet'
  canDeposit: boolean
  canWithdraw: boolean
  onDeposit: () => void
  onWithdraw?: () => void
}) {
  const tones = {
    green: 'bg-[var(--accent)] text-[#1b6b4a]',
    blue: 'bg-[#eaf1f8] text-[#37628e]',
    violet: 'bg-[#f0eef8] text-[#61508f]',
  }[tone]

  return (
    <Card className="flex flex-col overflow-hidden">
      <div className="flex items-start gap-3 p-5 pb-3">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tones}`}>{icon}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold leading-5">{title}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-[var(--muted-foreground)]">{description}</p>
        </div>
      </div>
      <div className="px-5 pb-5">
        <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--muted-foreground)]">Saldo total</p>
        <p className="mt-1.5 text-[26px] font-semibold leading-none tracking-[-0.03em] tabular-nums">{money(balance)}</p>

        {capital !== undefined || profits !== undefined ? (
          <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-2.5">
              <p className="text-[10.5px] text-[var(--muted-foreground)]">Capital aportado neto</p>
              <p className="mt-1 text-[12.5px] font-semibold tabular-nums">{money(capital)}</p>
            </div>
            <div className="rounded-lg border border-[#cfe6da] bg-[#f2f9f5] p-2.5">
              <p className="text-[10.5px] text-[#4f7766]">Rendimientos acreditados</p>
              <p className="mt-1 text-[12.5px] font-semibold text-[#1b6b4a] tabular-nums">{money(profits)}</p>
            </div>
            <div className="rounded-lg border border-[#f0d2d1] bg-[var(--danger-soft)] p-2.5">
              <p className="text-[10.5px] text-[#8f625f]">Bloqueado en garantías</p>
              <p className="mt-1 text-[12.5px] font-semibold text-[var(--destructive)] tabular-nums">{money(blocked)}</p>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-2.5">
              <p className="text-[10.5px] text-[var(--muted-foreground)]">Disponible para retiro</p>
              <p className="mt-1 text-[12.5px] font-semibold tabular-nums">{money(available)}</p>
            </div>
          </div>
        ) : (
          <div className={blocked !== undefined ? 'mt-4 grid grid-cols-2 gap-2 text-xs' : 'mt-4 grid grid-cols-1 gap-2 text-xs'}>
            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-2.5">
              <p className="text-[10.5px] text-[var(--muted-foreground)]">Disponible</p>
              <p className="mt-1 text-[12.5px] font-semibold tabular-nums">{money(available)}</p>
            </div>
            {blocked !== undefined ? (
              <div className="rounded-lg border border-[#f0d2d1] bg-[var(--danger-soft)] p-2.5">
                <p className="text-[10.5px] text-[#8f625f]">Bloqueado como garantía</p>
                <p className="mt-1 text-[12.5px] font-semibold text-[var(--destructive)] tabular-nums">{money(blocked)}</p>
              </div>
            ) : null}
          </div>
        )}
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-[var(--border)] bg-[#fafbfa] px-5 py-3">
        {canDeposit ? (
          <Button size="sm" icon={<ArrowDownToLine size={13} />} onClick={onDeposit}>
            Depositar
          </Button>
        ) : null}
        {canWithdraw && onWithdraw ? (
          <Button size="sm" variant="secondary" icon={<ArrowUpFromLine size={13} />} onClick={onWithdraw}>
            Retirar
          </Button>
        ) : null}
        {!canDeposit && !canWithdraw ? (
          <Badge tone="gray">Solo lectura</Badge>
        ) : null}
      </div>
    </Card>
  )
}
