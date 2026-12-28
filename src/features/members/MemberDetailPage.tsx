import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowDownToLine, ArrowLeft, ArrowUpFromLine, BadgeCheck, CreditCard, FileText, KeyRound, Pencil, PiggyBank, Printer, ShieldCheck, UserRound, Wallet } from 'lucide-react'
import { Alert, Modal } from '@/components/ui'
import { Badge, StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { PageHeader, StatCard } from '@/components/ui/PageHeader'
import { ErrorState, LoadingState } from '@/components/ui/States'
import { ReceiptDetailModal } from '@/features/receipts/ReceiptDetailModal'
import { MemberBeneficiaryRequestDialog } from '@/features/members/MemberBeneficiaryRequestDialog'
import { MemberCredentialsDialog } from '@/features/members/MemberCredentialsDialog'
import { MemberDocumentDialog } from '@/features/members/MemberDocumentDialog'
import { MemberFormDialog } from '@/features/members/MemberFormDialog'
import { MemberPlanillaLuzDialog } from '@/features/members/MemberPlanillaLuzDialog'
import { MemberRegistrationFichaDialog } from '@/features/members/MemberRegistrationFichaDialog'
import { MemberRegistrationSheet } from '@/features/members/MemberRegistrationSheet'
import { MemberStatusDialog } from '@/features/members/MemberStatusDialog'
import { useConfiguration } from '@/features/configuration/hooks'
import { useMemberDetail, useMemberSavingsHistory, useMyMember, useResetMemberAccess } from '@/features/members/hooks'
import { AdminAccountMovementDialog } from '@/features/savings/AdminAccountMovementDialog'
import { useMemberSavings, useSavingsStatement } from '@/features/savings/hooks'
import {
  ACTIVE_ACCOUNT_NAME,
  ACTIVE_ACCOUNT_TYPE,
  isVisibleAccountType,
} from '@/lib/agroMappers'
import {
  membersApi,
  type MemberDocument,
  type MemberInitialCredentials,
  type MemberSavingsHistoryMovement,
} from '@/features/members/api'
import {
  DEFAULT_AUTHORIZATION_TEXT,
  DEFAULT_TERMS_TEXT,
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
  const savingsHistory = useMemberSavingsHistory(data?.member.id ?? null)
  const statement = useSavingsStatement(data?.member.id ?? null, {
    accountType: ACTIVE_ACCOUNT_TYPE,
    page: 1,
    limit: 100,
  })
  const canManage = useAuthStore((state) => state.can('members.manage'))
  const canCollect = useAuthStore((state) => state.can('savings.collect'))
  const [editOpen, setEditOpen] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [fichaOpen, setFichaOpen] = useState(false)
  const [beneficiaryRequestOpen, setBeneficiaryRequestOpen] = useState(false)
  const [statusOpen, setStatusOpen] = useState(false)
  const [movement, setMovement] = useState<{
    accountType: SavingsAccountType
    direction: AccountMovementDirection
  } | null>(null)
  const [receiptId, setReceiptId] = useState<string | null>(null)
  const [documentOpen, setDocumentOpen] = useState(false)
  const [planillaOpen, setPlanillaOpen] = useState(false)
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
  const configuredInitialContribution =
    configurationQuery.data?.montoAportacionInicial ??
    configurationQuery.data?.initialContributionAmount
  const historyMovements = savingsHistory.data?.movements ?? []
  const visibleHistoryMovements = historyMovements.filter(
    (movement) => !isHiddenYieldMovement(movement),
  )
  const initialContributionMovement = visibleHistoryMovements.find(
    isInitialContributionMovement,
  )
  const hasInitialContributionRecord = Boolean(
    initialContributionMovement || savingsHistory.data?.summary.initialContributionDate,
  )
  const hasMonthlySavingsMovements = visibleHistoryMovements.some(
    (movement) => !isInitialContributionMovement(movement),
  )
  const initialContributionAmount =
    initialContributionMovement?.amount ??
    (hasInitialContributionRecord
      ? savingsHistory.data?.summary.initialContributionAmount
      : configuredInitialContribution ?? savingsHistory.data?.summary.initialContributionAmount)
  const initialContributionDate =
    initialContributionMovement?.date ?? savingsHistory.data?.summary.initialContributionDate
  const totalSavingsOnly = visibleHistoryMovements
    .filter((movement) => !isInitialContributionMovement(movement))
    .reduce((sum, movement) => sum + Number(movement.amount || 0), 0)
  // El interés pendiente solo tiene sentido si el socio mantiene un crédito
  // aprobado, desembolsado o activo (incluye créditos en mora).
  const hasApprovedOrActiveLoan = (data?.financial.loans.activeOrApproved ?? 0) > 0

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
            {!isSelf && data ? (
              <>
                <Button variant="secondary" icon={<Printer size={15} />} onClick={() => setFichaOpen(true)}>
                  Imprimir Ficha
                </Button>
                <Button
                  variant="secondary"
                  icon={<FileText size={15} />}
                  onClick={() => setBeneficiaryRequestOpen(true)}
                >
                  Solicitud de Beneficiario
                </Button>
              </>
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

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader
                title="Datos personales"
                icon={<UserRound size={16} />}
                actions={
                  !isSelf ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        icon={<FileText size={13} />}
                        onClick={() => setFichaOpen(true)}
                      >
                        Ver Ficha / Solicitud de Ingreso
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setSheetOpen(true)}
                      >
                        Expediente
                      </Button>
                    </div>
                  ) : undefined
                }
              />
              <dl className="grid gap-3 p-4 text-xs sm:grid-cols-2">
                {[
                  ['Nombres', data.person.givenNames],
                  ['Apellidos', data.person.familyNames],
                  ['Tipo de documento', identityTypeLabel(data.person.identityType)],
                  ['Número de documento', data.person.identityNumber ?? (data.person.identityLast4 ? `••••${data.person.identityLast4}` : '—')],
                  ['Nacimiento', data.person.birthDate ? dateOnly(data.person.birthDate) : '—'],
                  ['Miembro desde', dateOnly(data.member.joinedOn)],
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
              <div className="border-t border-[var(--border)] p-4">
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
                  Beneficiario / Persona de respaldo
                </p>
                {data.beneficiary ? (
                  <dl className="grid gap-3 text-xs sm:grid-cols-2">
                    {[
                      ['Nombres y apellidos', data.beneficiary.fullName],
                      ['Número de cédula', data.beneficiary.identityNumber],
                      ['Parentesco', data.beneficiary.relationship],
                      ['Teléfono', data.beneficiary.phone],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-[var(--muted-foreground)]">{label}</dt>
                        <dd className="mt-0.5 font-medium">{value || '—'}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Sin beneficiario / persona de respaldo registrado.
                  </p>
                )}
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
                <div
                  className="rounded-lg bg-[var(--muted)] p-3"
                  title="Saldo de capital pendiente de créditos activos. No incluye aportes ni ahorros."
                >
                  <p className="text-[var(--muted-foreground)]">Capital pendiente (Crédito)</p>
                  <p className="mt-1 font-semibold">
                    {money(
                      hasApprovedOrActiveLoan
                        ? data.financial.loans.principalOutstanding
                        : '0.00',
                    )}
                  </p>
                </div>
                {hasApprovedOrActiveLoan ? (
                  <div className="rounded-lg bg-[var(--muted)] p-3">
                    <p className="text-[var(--muted-foreground)]">Interés pendiente</p>
                    <p className="mt-1 font-semibold">{money(data.financial.loans.interestOutstanding)}</p>
                  </div>
                ) : null}
              </div>
              <div className="border-t border-[var(--border)] px-4 py-3">
                <Link to={`/savings?memberId=${data.member.id}`} className="text-xs font-semibold text-[var(--primary)]">
                  Ver aportaciones y extracto →
                </Link>
              </div>
            </Card>
          </div>

          <div className="grid gap-3">
            <AccountCard
              title={ACTIVE_ACCOUNT_NAME}
              description="Ahorro principal del socio. El retiro se habilita en el cierre anual."
              balance={ordinaryBalance}
              available={ordinaryAvailable}
              icon={<Wallet size={17} />}
              tone="blue"
              canDeposit={canCollect}
              canWithdraw={canCollect}
              onDeposit={() => setMovement({ accountType: ACTIVE_ACCOUNT_TYPE, direction: 'deposit' })}
              onWithdraw={() => setMovement({ accountType: ACTIVE_ACCOUNT_TYPE, direction: 'withdrawal' })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <StatCard label="Total disponible" value={money(ordinaryAvailable)} icon={<Wallet size={15} />} tone="green" hint={`Saldo ${money(ordinaryBalance)}`} />
            <StatCard label="Cartera pendiente" value={money(data.financial.loans.totalOutstanding)} icon={<CreditCard size={15} />} tone="amber" hint={`${number(data.financial.loans.active)} créditos activos`} />
            <StatCard label="Estado" value={statusLabel(data.member.status)} icon={<BadgeCheck size={15} />} tone="violet" hint={`Desde ${dateOnly(data.member.statusSince)}`} />
          </div>

          <Card className="overflow-hidden">
            <CardHeader
              title="Aporte Inicial e historial de Ahorro Mensual"
              description="Aporte Inicial único no reembolsable y Ahorro Mensual reembolsable, registrados por fecha."
              icon={<PiggyBank size={16} />}
            />
            <div className="p-4">
              {savingsHistory.isPending ? (
                <LoadingState label="Cargando historial de ahorros…" />
              ) : savingsHistory.isError ? (
                <ErrorState
                  message={getErrorMessage(savingsHistory.error)}
                  onRetry={() => void savingsHistory.refetch()}
                />
              ) : savingsHistory.data ? (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <StatCard
                      label="Aporte Inicial"
                      value={
                        hasInitialContributionRecord || hasMonthlySavingsMovements
                          ? money(initialContributionAmount)
                          : 'Pendiente'
                      }
                      icon={<ShieldCheck size={15} />}
                      tone={
                        hasInitialContributionRecord || hasMonthlySavingsMovements
                          ? 'green'
                          : 'amber'
                      }
                      hint={
                        hasInitialContributionRecord
                          ? `Pagado · Fecha ${dateOnly(initialContributionDate)} · Único · No reembolsable`
                          : hasMonthlySavingsMovements
                            ? 'Pagado (Histórico) · No reembolsable · Sin fecha registrada'
                            : configuredInitialContribution
                              ? `Pendiente · No reembolsable · Configurado ${money(configuredInitialContribution)}`
                              : 'Pendiente · No reembolsable'
                      }
                    />
                    <StatCard
                      label="Total Ahorro Mensual"
                      value={money(totalSavingsOnly)}
                      icon={<PiggyBank size={15} />}
                      tone="blue"
                      hint="Saldo acumulado reembolsable"
                    />
                  </div>

                  {visibleHistoryMovements.length === 0 ? (
                    <p className="mt-4 rounded-xl border border-dashed border-[var(--border)] bg-[#fafbfa] px-4 py-5 text-center text-[11.5px] leading-relaxed text-[var(--muted-foreground)]">
                      Este socio aún no tiene Aporte Inicial ni Ahorro Mensual registrados.
                      {configuredInitialContribution
                        ? ` El Aporte Inicial configurado es ${money(configuredInitialContribution)} y permanece pendiente de registro.`
                        : ''}
                    </p>
                  ) : (
                    <>
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
                          Historial de movimientos
                        </p>
                        <span className="text-[10.5px] text-[var(--muted-foreground)]">
                          {number(visibleHistoryMovements.length)} movimiento(s)
                        </span>
                      </div>
                      <div className="mt-2 overflow-x-auto rounded-lg border border-[var(--border)]">
                      <table className="w-full min-w-[720px] border-collapse text-left text-[11.5px]">
                        <thead>
                          <tr className="border-b border-[var(--border)] bg-[#f8faf9] text-[10px] uppercase tracking-wide text-[var(--muted-foreground)]">
                            <th className="px-4 py-2.5 font-bold">Fecha</th>
                            <th className="px-4 py-2.5 font-bold">Concepto / Tipo</th>
                            <th className="px-4 py-2.5 text-right font-bold">Monto (USD)</th>
                            <th className="px-4 py-2.5 font-bold">Observación / Referencia</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border)]">
                          {visibleHistoryMovements.map((movement) => {
                            const isInitial = isInitialContributionMovement(movement)
                            const adminFee = Number(movement.adminFee || 0)
                            const grossAmount = Number(movement.grossAmount || movement.amount || 0)
                            const showBreakdown = !isInitial && adminFee > 0
                            return (
                              <tr key={movement.id} className="align-top">
                                <td className="whitespace-nowrap px-4 py-3 font-medium tabular-nums text-[var(--foreground)]">
                                  {dateOnly(movement.date)}
                                </td>
                                <td className="px-4 py-3 font-medium text-[var(--foreground)]">
                                  <span>{isInitial ? 'Aporte Inicial' : 'Ahorro Mensual'}</span>
                                  <span className="mt-0.5 block text-[10.5px] font-normal text-[var(--muted-foreground)]">
                                    {isInitial ? 'Único · No reembolsable' : 'Reembolsable'}
                                  </span>
                                  {showBreakdown ? (
                                    <span className="mt-1 block text-[10.5px] font-semibold text-[var(--foreground)]">
                                      Pago {money(grossAmount)} · Ahorro {money(movement.amount)} · Gasto
                                      adm. {money(adminFee)}
                                    </span>
                                  ) : null}
                                </td>
                                <td
                                  className={`whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums ${
                                    Number(movement.amount) < 0
                                      ? 'text-[#a8403c]'
                                      : 'text-[#1b6b4a]'
                                  }`}
                                >
                                  <span className="block">{money(movement.amount)}</span>
                                  {showBreakdown ? (
                                    <span className="mt-0.5 block text-[10px] font-normal text-[var(--muted-foreground)]">
                                      Ahorro neto
                                    </span>
                                  ) : null}
                                </td>
                                <td className="px-4 py-3 text-[var(--muted-foreground)]">
                                  <p>{savingsMovementDescription(movement)}</p>
                                  {movement.reference ? (
                                    <p className="mt-0.5 font-mono text-[10.5px] text-[var(--foreground)]">
                                      Ref. {movement.reference}
                                    </p>
                                  ) : null}
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                    </>
                  )}
                </>
              ) : null}
            </div>
          </Card>
        </div>
      ) : null}

      {fichaOpen && data && !isSelf ? (
        <MemberRegistrationFichaDialog
          open
          onClose={() => setFichaOpen(false)}
          data={data}
          authorizationText={configurationQuery.data?.textoAutorizacionCaja}
          termsText={configurationQuery.data?.textoTerminosCondiciones}
        />
      ) : null}

      {beneficiaryRequestOpen && data && !isSelf ? (
        <MemberBeneficiaryRequestDialog
          open
          onClose={() => setBeneficiaryRequestOpen(false)}
          data={data}
        />
      ) : null}

      {sheetOpen && data && !isSelf ? (
        <Modal
          open
          onClose={() => setSheetOpen(false)}
          title="Expediente del socio"
          description={`${data.person.name} · ${data.member.memberCode}`}
          size="xl"
          printable
          footer={
            <>
              <Button variant="secondary" onClick={() => setSheetOpen(false)}>
                Cerrar
              </Button>
              <Button icon={<Printer size={15} />} onClick={() => window.print()}>
                Imprimir / Descargar Solicitud PDF
              </Button>
            </>
          }
        >
          {documentError ? (
            <div className="no-print mb-3">
              <Alert tone="error">{documentError}</Alert>
            </div>
          ) : null}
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
            onUploadCedulaPdf={canManage ? () => setDocumentOpen(true) : undefined}
            onUploadPlanillaLuz={canManage ? () => setPlanillaOpen(true) : undefined}
            onDownloadDocument={(document) => void downloadDocument(document)}
            savingsStatement={statement.data}
            savingsStatementLoading={statement.isPending}
          />

          <div className="no-print mt-5 space-y-4">
            <Card>
              <CardHeader
                title="Historial de estados"
                description="Eventos append-only de membresía."
                icon={<ShieldCheck size={16} />}
              />
              <div className="divide-y divide-[var(--border)]">
                {data.statusHistory.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-[var(--muted-foreground)]">
                    Sin cambios de estado registrados.
                  </p>
                ) : (
                  data.statusHistory.map((event) => (
                    <div
                      key={event.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                    >
                      <div>
                        <p className="font-medium">
                          {statusLabel(event.fromStatus)} → {statusLabel(event.toStatus)}
                        </p>
                        <p className="text-[var(--muted-foreground)]">{event.reason}</p>
                      </div>
                      <span className="text-[var(--muted-foreground)]">
                        {dateTime(event.recordedAt)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Comprobantes generados"
                description="Comprobantes de ahorro y rendimientos del socio."
                icon={<FileText size={16} />}
              />
              <div className="px-4 py-2">
                {statement.isPending ? (
                  <p className="py-3 text-xs text-[var(--muted-foreground)]">
                    Cargando comprobantes…
                  </p>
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
        </Modal>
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

const HIDDEN_YIELD_TOKENS = ['profit', 'yield', 'interest', 'rendimiento', 'interes'] as const

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function isHiddenYieldMovement(movement: MemberSavingsHistoryMovement): boolean {
  const type = normalizeSearchText(movement.type)
  const description = normalizeSearchText(movement.description ?? '')
  return HIDDEN_YIELD_TOKENS.some(
    (token) => type.includes(token) || description.includes(token),
  )
}

function isInitialContributionMovement(movement: MemberSavingsHistoryMovement): boolean {
  const type = normalizeSearchText(movement.type)
  return type === 'initial_contribution' || type === 'aporte inicial'
}

const SAVINGS_MONTHS = [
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
] as const

function savingsMonthYear(value: string): string {
  const [yearValue, monthValue] = value.slice(0, 7).split('-').map(Number)
  if (!yearValue || !monthValue || monthValue < 1 || monthValue > 12) return value
  return `${SAVINGS_MONTHS[monthValue - 1]} ${yearValue}`
}

function savingsMovementDescription(movement: MemberSavingsHistoryMovement): string {
  const raw = movement.description?.trim() ?? ''
  const type = movement.type.toLowerCase()

  if (isInitialContributionMovement(movement)) {
    return 'Pago único de ingreso'
  }

  if (type === 'contribution' || type === 'deposit' || type === 'voluntary_deposit') {
    const period = raw.match(/\d{4}-\d{2}/)?.[0] ?? movement.date
    return `Ahorro Mensual — ${savingsMonthYear(period)}`
  }

  const normalized = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  if (/aportaci[oó]n(\s+hist[oó]rica)?/.test(normalized)) {
    const period = raw.match(/\d{4}-\d{2}/)?.[0] ?? movement.date
    return `Ahorro Mensual — ${savingsMonthYear(period)}`
  }

  return raw || 'Sin observación'
}

function AccountCard({
  title,
  description,
  balance,
  available,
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
            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-2.5">
              <p className="text-[10.5px] text-[var(--muted-foreground)]">Disponible para retiro</p>
              <p className="mt-1 text-[12.5px] font-semibold tabular-nums">{money(available)}</p>
            </div>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-2 text-xs">
            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-2.5">
              <p className="text-[10.5px] text-[var(--muted-foreground)]">Disponible</p>
              <p className="mt-1 text-[12.5px] font-semibold tabular-nums">{money(available)}</p>
            </div>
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
