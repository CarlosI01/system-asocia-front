import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CheckSquare, Download, Eye, FileText, Square, Upload } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { memberDocumentTypeLabels } from '@/features/members/MemberDocumentDialog'
import type { MemberDetail, MemberDocument } from '@/features/members/api'
import type { StatementItem, StatementResponse } from '@/features/savings/api'
import { formatFileSize, identityTypeLabel } from '@/features/members/schemas'
import { dateOnly, dateTime, money, number, statusLabel } from '@/lib/format'

function FichaField({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
        {label}
      </dt>
      <dd className="mt-0.5 break-words text-[12.5px] font-medium text-[var(--foreground)]">
        {value === null || value === undefined || value === '' ? '—' : value}
      </dd>
    </div>
  )
}

function FichaSection({
  number,
  title,
  children,
  action,
  className,
}: {
  number: string
  title: string
  children: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <section
      className={`ficha-section break-inside-avoid border-t border-[var(--border)] pt-4${className ? ` ${className}` : ''}`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[12px] font-bold uppercase tracking-wide text-[var(--primary)]">
          {number}. {title}
        </h3>
        {action ? <div className="no-print">{action}</div> : null}
      </div>
      {children}
    </section>
  )
}

function isSavingsDeposit(item: StatementItem): boolean {
  const signed = Number(item.signedAmount) || 0
  if (signed <= 0) return false
  const type = item.movementType.toLowerCase()
  if (
    type.includes('profit') ||
    type.includes('interest') ||
    type.includes('rendimiento') ||
    type.includes('yield')
  ) {
    return false
  }
  return true
}

function savingsConcept(item: StatementItem): string {
  const note = item.note?.trim()
  if (note) return note
  const description = item.journalEntry?.description?.trim()
  if (description) return description
  const type = item.movementType.toLowerCase()
  if (type.includes('profit') || type.includes('interest') || type.includes('rendimiento')) {
    return 'Rendimiento acreditado'
  }
  if (type.includes('reversal')) return 'Reverso de aportación'
  if (type.includes('withdraw') || type.includes('debit')) return 'Retiro del Fondo de la Caja'
  if (type.includes('contrib')) return 'Aportación al Fondo de la Caja'
  if (type.includes('deposit')) return 'Depósito en el Fondo de la Caja'
  return statusLabel(item.movementType)
}

function savingsStatusLabel(item: StatementItem): string {
  const raw = (item.journalEntry?.status || item.receipt?.status || '').toLowerCase()
  if (!raw) return 'Registrado'
  if (raw === 'posted' || raw === 'confirmed' || raw === 'active' || raw === 'paid') {
    return 'Registrado'
  }
  if (raw === 'reversed' || raw === 'reversal') return 'Reversado'
  if (raw.includes('pending')) return 'Pendiente'
  if (raw === 'rejected') return 'Rechazado'
  if (raw === 'draft') return 'Borrador'
  return statusLabel(raw)
}

function savingsPeriodLabel(item: StatementItem): string {
  const value = item.valueDate || item.recognizedAt
  if (!value) return '—'
  const match = /^(\d{4})-(\d{2})/.exec(value)
  if (match) {
    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 15))
    return new Intl.DateTimeFormat('es-EC', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(date)
  }
  return dateOnly(value)
}

function DocumentRow({
  label,
  fileName,
  meta,
  emptyLabel,
  onView,
  onDownload,
  onUpload,
  uploadLabel,
}: {
  label: string
  fileName: string | null
  meta: string
  emptyLabel: string
  onView?: () => void
  onDownload?: () => void
  onUpload?: () => void
  uploadLabel?: string
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[#fafbfa] px-3 py-2.5 text-xs">
      <div className="flex min-w-0 items-start gap-2.5">
        <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[var(--accent)] text-[var(--primary)]">
          <FileText size={14} />
        </span>
        <div className="min-w-0">
          <p className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
            {label}
          </p>
          {fileName ? (
            <>
              <p className="truncate font-semibold text-[var(--foreground)]">{fileName}</p>
              <p className="text-[11px] text-[var(--muted-foreground)]">{meta}</p>
            </>
          ) : (
            <p className="text-[11.5px] text-[var(--muted-foreground)]">{emptyLabel}</p>
          )}
        </div>
      </div>
      {onView || onDownload || onUpload ? (
        <div className="no-print flex flex-wrap items-center gap-2">
          {fileName && onView ? (
            <Button size="sm" variant="secondary" icon={<Eye size={13} />} onClick={onView}>
              Ver
            </Button>
          ) : null}
          {fileName && onDownload ? (
            <Button
              size="sm"
              variant="secondary"
              icon={<Download size={13} />}
              onClick={onDownload}
            >
              Descargar
            </Button>
          ) : null}
          {onUpload ? (
            <Button
              size="sm"
              variant={fileName ? 'secondary' : 'primary'}
              icon={<Upload size={13} />}
              onClick={onUpload}
            >
              {uploadLabel ?? (fileName ? 'Reemplazar' : 'Subir')}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

export function MemberRegistrationSheet({
  data,
  authorizationText,
  termsText,
  isSelf,
  canManage,
  onEditBeneficiary,
  onViewCedulaPdf,
  onDownloadCedulaPdf,
  onUploadCedulaPdf,
  onUploadPlanillaLuz,
  onDownloadDocument,
  savingsStatement,
  savingsStatementLoading = false,
}: {
  data: MemberDetail
  authorizationText: string
  termsText: string
  isSelf: boolean
  canManage: boolean
  onEditBeneficiary?: () => void
  onViewCedulaPdf?: () => void
  onDownloadCedulaPdf?: () => void
  onUploadCedulaPdf?: () => void
  onUploadPlanillaLuz?: () => void
  onDownloadDocument: (document: MemberDocument) => void
  savingsStatement?: StatementResponse
  savingsStatementLoading?: boolean
}) {
  const phone =
    data.contacts.find((contact) => contact.kind === 'phone' || contact.kind === 'mobile')
      ?.value ?? null
  const email = data.contacts.find((contact) => contact.kind === 'email')?.value ?? null
  const address =
    data.person.addressLine ??
    data.contacts.find((contact) => contact.kind === 'address')?.value ??
    null
  const otherDocuments = data.documents.filter(
    (document) => document.documentType !== 'planilla_luz',
  )
  const answerLabel =
    data.member.isSocio15Septiembre === null
      ? 'No registrado'
      : data.member.isSocio15Septiembre
        ? 'Sí'
        : 'No'
  const rep = data.member.representedBy
  const statusIsActive = data.member.authorizationAccepted
  const termsAccepted = data.member.termsAccepted
  const savingsHistory = savingsStatement?.data ?? []
  const computedDeposits = savingsHistory.filter(isSavingsDeposit)
  const computedDepositsTotal = computedDeposits.reduce(
    (sum, item) => sum + (Number(item.signedAmount) || 0),
    0,
  )
  const savingsCount = savingsStatement?.summary.depositsCount ?? computedDeposits.length
  const savingsTotal =
    savingsStatement?.summary.depositsTotal ?? computedDepositsTotal.toFixed(2)

  return (
    <section
      data-print-sheet="member-ficha"
      className="member-ficha-sheet rounded-2xl border border-[var(--border)] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)] sm:p-6"
    >
      <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[var(--primary)] pb-4">
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[var(--primary)]">
            Caja de Ahorro Innovación del Agro
          </p>
          <h2
            className="mt-1 text-[26px] font-semibold leading-tight tracking-[-0.02em] text-[var(--foreground)]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Solicitud de Ingreso
          </h2>
          <p className="mt-1 text-[11.5px] text-[var(--muted-foreground)]">
            Datos registrados del socio y su expediente digital.
          </p>
        </div>
        <div className="flex flex-col items-start gap-1.5 sm:items-end">
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-[var(--border)] bg-[var(--muted)] px-2.5 py-1 font-mono text-[11.5px] font-bold text-[var(--foreground)]">
              {data.member.memberCode}
            </span>
            <Badge tone={data.member.status === 'active' ? 'green' : 'gray'}>
              {statusLabel(data.member.status)}
            </Badge>
          </div>
          <p className="text-[11px] text-[var(--muted-foreground)]">
            Fecha de ingreso: {dateOnly(data.member.joinedOn)}
          </p>
          {data.member.authorizationAcceptedAt ? (
            <p className="text-[11px] text-[var(--muted-foreground)]">
              Aceptado el {dateTime(data.member.authorizationAcceptedAt)}
            </p>
          ) : null}
        </div>
      </header>

      <div className="mt-4 space-y-4">
        <FichaSection number="1" title="Datos personales y ubicación">
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <FichaField label="Nombres" value={data.person.givenNames} />
            <FichaField label="Apellidos" value={data.person.familyNames} />
            <FichaField
              label="Fecha de nacimiento"
              value={data.person.birthDate ? dateOnly(data.person.birthDate) : null}
            />
            <FichaField label="Lugar de nacimiento" value={data.person.birthPlace} />
            <FichaField label="Nacionalidad" value={data.person.nationality} />
            <FichaField
              label="Actividad laboral que desempeña"
              value={data.person.occupation}
            />
            <FichaField
              label={identityTypeLabel(data.person.identityType)}
              value={
                data.person.identityNumber ??
                (data.person.identityLast4 ? `••••${data.person.identityLast4}` : null)
              }
            />
            <FichaField label="Dirección" value={address} />
            <FichaField label="Ciudad" value={data.person.city} />
            <FichaField label="Provincia" value={data.person.province} />
            <FichaField label="Teléfono" value={phone} />
            <FichaField label="Correo electrónico / Gmail" value={email} />
          </dl>
        </FichaSection>

        <FichaSection number="2" title="Información complementaria de asociación">
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <FichaField
              label="¿Es socio de la asociación 15 de septiembre?"
              value={answerLabel}
            />
            <FichaField
              label="Socio patrocinador / referente"
              value={
                data.member.recommendedBy
                  ? `${data.member.recommendedBy.memberCode} · ${data.member.recommendedBy.name}`
                  : 'Fundador (sin patrocinador)'
              }
            />
            {data.member.isSocio15Septiembre === false ? (
              <>
                <FichaField
                  label="Socio que lo(a) representa"
                  value={rep ? `${rep.memberCode} · ${rep.name}` : null}
                />
                <FichaField
                  label="Número de cédula del socio representante"
                  value={
                    rep
                      ? rep.identityNumber ??
                        (rep.identityLast4 ? `••••${rep.identityLast4}` : null)
                      : null
                  }
                />
                {rep && !isSelf ? (
                  <div className="no-print flex items-end">
                    <Link
                      to={`/members/${rep.memberId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-white px-3 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--muted)]"
                    >
                      Ver ficha del representante
                    </Link>
                  </div>
                ) : null}
              </>
            ) : null}
          </dl>
        </FichaSection>

        <FichaSection
          number="3"
          title="Beneficiario / Persona de respaldo"
          action={
            canManage && onEditBeneficiary ? (
              <Button size="sm" variant="secondary" onClick={onEditBeneficiary}>
                Cambiar beneficiario
              </Button>
            ) : undefined
          }
        >
          {data.beneficiary ? (
            <dl className="grid gap-3 sm:grid-cols-3">
              <FichaField label="Nombres y apellidos" value={data.beneficiary.fullName} />
              <FichaField
                label="Número de cédula"
                value={data.beneficiary.identityNumber}
              />
              <FichaField label="Parentesco" value={data.beneficiary.relationship} />
            </dl>
          ) : (
            <p className="rounded-lg border border-dashed border-[var(--border)] px-3 py-2.5 text-[11.5px] text-[var(--muted-foreground)]">
              Sin beneficiario / persona de respaldo registrado. Puede agregarse editando la ficha
              del socio.
            </p>
          )}
        </FichaSection>

        <FichaSection number="4" title="Documentos adjuntos del expediente">
          <div className="space-y-2">
            <DocumentRow
              label="Cédula de identidad (PDF)"
              fileName={data.cedulaPdf?.fileName ?? null}
              meta={
                data.cedulaPdf
                  ? `${formatFileSize(data.cedulaPdf.size)}${
                      data.cedulaPdf.uploadedAt
                        ? ` · Cargado el ${dateTime(data.cedulaPdf.uploadedAt)}`
                        : ''
                    }`
                  : ''
              }
              emptyLabel="Sin PDF de cédula cargado."
              onView={onViewCedulaPdf}
              onDownload={onDownloadCedulaPdf}
              onUpload={onUploadCedulaPdf}
              uploadLabel={data.cedulaPdf ? 'Reemplazar PDF' : 'Subir cédula (PDF)'}
            />
            <DocumentRow
              label="Planilla de luz"
              fileName={data.planillaLuz?.fileName ?? null}
              meta={
                data.planillaLuz
                  ? `${formatFileSize(data.planillaLuz.byteSize)}${
                      data.planillaLuz.createdAt
                        ? ` · Cargada el ${dateOnly(data.planillaLuz.createdAt)}`
                        : ''
                    }`
                  : ''
              }
              emptyLabel="Sin planilla de luz adjunta."
              onDownload={
                data.planillaLuz
                  ? () => onDownloadDocument(data.planillaLuz!)
                  : undefined
              }
              onUpload={onUploadPlanillaLuz}
              uploadLabel={data.planillaLuz ? 'Reemplazar planilla' : 'Subir planilla de luz'}
            />
            {otherDocuments.length > 0 ? (
              <div className="rounded-lg border border-[var(--border)] px-3 py-2.5 text-xs">
                <p className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
                  Otros documentos del expediente
                </p>
                <ul className="mt-1.5 space-y-1">
                  {otherDocuments.map((document) => (
                    <li
                      key={document.id}
                      className="flex flex-wrap items-center justify-between gap-2"
                    >
                      <span className="min-w-0 break-words">
                        <b className="font-semibold">
                          {memberDocumentTypeLabels[document.documentType] ??
                            document.documentType}
                        </b>
                        {document.fileName ? ` · ${document.fileName}` : ''}
                      </span>
                      <button
                        type="button"
                        className="no-print text-[11px] font-semibold text-[var(--primary)] hover:underline"
                        onClick={() => onDownloadDocument(document)}
                      >
                        Descargar
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </FichaSection>

        <FichaSection number="5" title="Autorización, términos y condiciones">
          <div className="space-y-2.5 text-xs">
            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] px-3 py-2.5">
              <div className="flex items-start gap-2">
                {statusIsActive ? (
                  <CheckSquare size={15} className="mt-0.5 shrink-0 text-[#1b6f56]" />
                ) : (
                  <Square size={15} className="mt-0.5 shrink-0 text-[var(--muted-foreground)]" />
                )}
                <div>
                  <p className="font-semibold text-[var(--foreground)]">
                    Autorizo a la Caja de Ahorro{' '}
                    <span
                      className={
                        statusIsActive
                          ? 'font-bold text-[#1b6f56]'
                          : 'font-bold text-[var(--destructive)]'
                      }
                    >
                      · {statusIsActive ? 'Aceptado' : 'Pendiente'}
                    </span>
                  </p>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--muted-foreground)]">
                    {authorizationText}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] px-3 py-2.5">
              <div className="flex items-start gap-2">
                {termsAccepted ? (
                  <CheckSquare size={15} className="mt-0.5 shrink-0 text-[#1b6f56]" />
                ) : (
                  <Square size={15} className="mt-0.5 shrink-0 text-[var(--muted-foreground)]" />
                )}
                <div>
                  <p className="font-semibold text-[var(--foreground)]">
                    He leído y acepto los términos y condiciones de la Caja de Ahorro{' '}
                    <span
                      className={
                        termsAccepted
                          ? 'font-bold text-[#1b6f56]'
                          : 'font-bold text-[var(--destructive)]'
                      }
                    >
                      · {termsAccepted ? 'Aceptado' : 'Pendiente'}
                    </span>
                  </p>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--muted-foreground)]">
                    {termsText}
                  </p>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-[var(--muted-foreground)]">
              Fecha de aceptación:{' '}
              <b className="font-semibold text-[var(--foreground)]">
                {data.member.authorizationAcceptedAt
                  ? dateTime(data.member.authorizationAcceptedAt)
                  : 'Pendiente de registro'}
              </b>
            </p>
          </div>
        </FichaSection>

        <FichaSection
          number="6"
          title="Historial de ahorros en el Fondo de la Caja"
          className="savings-history-section"
        >
          <div className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] px-3 py-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
                  Veces que ha ahorrado
                </p>
                <p className="mt-1 text-[15px] font-semibold tabular-nums text-[var(--foreground)]">
                  {savingsStatementLoading && !savingsStatement ? '…' : number(savingsCount)}
                </p>
                <p className="mt-0.5 text-[10px] text-[var(--muted-foreground)]">
                  Aportaciones y depósitos registrados
                </p>
              </div>
              <div className="rounded-lg border border-[#cfe4d5] bg-[#f8fbf9] px-3 py-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#4f7766]">
                  Total acumulado ahorrado (USD)
                </p>
                <p className="mt-1 text-[15px] font-semibold tabular-nums text-[#1b6b4a]">
                  {savingsStatementLoading && !savingsStatement ? '…' : money(savingsTotal)}
                </p>
                <p className="mt-0.5 text-[10px] text-[var(--muted-foreground)]">
                  Suma de aportaciones y depósitos
                </p>
              </div>
            </div>

            {savingsStatementLoading && !savingsStatement ? (
              <p className="rounded-lg border border-dashed border-[var(--border)] px-3 py-3 text-[11.5px] text-[var(--muted-foreground)]">
                Cargando historial de ahorros…
              </p>
            ) : savingsHistory.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[var(--border)] px-3 py-3 text-[11.5px] text-[var(--muted-foreground)]">
                Sin registros de ahorro todavía
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-[var(--border)]">
                <table className="savings-history-table w-full border-collapse text-left text-[10.5px]">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[#fafbfa] text-[9.5px] uppercase tracking-wide text-[var(--muted-foreground)]">
                      <th className="px-2.5 py-2 font-semibold">Fecha</th>
                      <th className="px-2.5 py-2 font-semibold">Periodo / Mes</th>
                      <th className="px-2.5 py-2 font-semibold">Concepto</th>
                      <th className="px-2.5 py-2 text-right font-semibold">Monto (USD)</th>
                      <th className="px-2.5 py-2 font-semibold">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {savingsHistory.map((item) => {
                      const signed = Number(item.signedAmount) || 0
                      return (
                        <tr key={item.id} className="border-b border-[var(--border)] last:border-b-0">
                          <td className="whitespace-nowrap px-2.5 py-1.5 tabular-nums">
                            {dateOnly(item.valueDate || item.recognizedAt)}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-1.5 capitalize">
                            {savingsPeriodLabel(item)}
                          </td>
                          <td className="px-2.5 py-1.5">{savingsConcept(item)}</td>
                          <td
                            className={`whitespace-nowrap px-2.5 py-1.5 text-right font-semibold tabular-nums ${
                              signed >= 0 ? 'text-[#1b6b4a]' : 'text-[var(--destructive)]'
                            }`}
                          >
                            {money(item.signedAmount)}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-1.5">
                            {savingsStatusLabel(item)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </FichaSection>

        <section className="firma-block break-inside-avoid border-t border-[var(--border)] pt-4">
          <p className="mb-4 text-[10.5px] font-bold uppercase tracking-wide text-[var(--primary)]">
            Firmas de la Solicitud de Ingreso
          </p>
          <div className="grid gap-10 pt-6 sm:grid-cols-2">
            <div className="text-center">
              <div className="mx-auto h-px w-full max-w-[280px] bg-[var(--foreground)]" />
              <p className="mt-1.5 text-[11.5px] font-semibold text-[var(--foreground)]">
                Firma del Solicitante / Socio
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-[var(--foreground)]">
                {data.person.name}
              </p>
              <p className="text-[10.5px] text-[var(--muted-foreground)]">
                {identityTypeLabel(data.person.identityType)}:{' '}
                {data.person.identityNumber ??
                  (data.person.identityLast4
                    ? `••••${data.person.identityLast4}`
                    : 'No registrado')}
              </p>
            </div>
            <div className="text-center">
              <div className="mx-auto h-px w-full max-w-[280px] bg-[var(--foreground)]" />
              <p className="mt-1.5 text-[11.5px] font-semibold text-[var(--foreground)]">
                Firma del Responsable / Representante de la Caja de Ahorro Innovación del Agro
              </p>
              <p className="mt-0.5 text-[10.5px] text-[var(--muted-foreground)]">
                Nombre y cargo: ______________________________
              </p>
              <div className="mx-auto mt-2 grid h-12 w-36 place-items-center rounded border border-dashed border-[var(--border)] text-[9.5px] font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
                Sello
              </div>
            </div>
          </div>
        </section>
      </div>
    </section>
  )
}
