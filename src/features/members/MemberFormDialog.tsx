import { useEffect, useMemo, useState } from 'react'
import { Check, FileText, Search, ShieldCheck, Upload } from 'lucide-react'
import { Alert, Button } from '@/components/ui'
import { Field, FormGrid, Input, Select, Textarea } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { MemberCredentialsDialog } from '@/features/members/MemberCredentialsDialog'
import {
  useCreateMember,
  useInitialContributionConfig,
  useMembers,
  useUpdateMember,
  useUploadCedulaPdf,
} from '@/features/members/hooks'
import type {
  MemberDetail,
  MemberInitialCredentials,
  MemberListItem,
} from '@/features/members/api'
import {
  createMemberSchema,
  formatFileSize,
  memberIdentityLabels,
  memberIdentityTypes,
  memberStatusValues,
  normalizeIdentityType,
  todayLocalIso,
  toMemberPayload,
  updateMemberSchema,
  validateCedulaPdfFile,
} from '@/features/members/schemas'
import { getErrorMessage, useZodForm } from '@/lib/forms'
import { money, statusLabel } from '@/lib/format'

function createEmptyValues() {
  return {
    givenNames: '',
    familyNames: '',
    email: '',
    phone: '',
    address: '',
    identityType: 'CEDULA',
    identityNumber: '',
    birthDate: '',
    joinedOn: todayLocalIso(),
    status: 'active',
    recommendedByMemberId: '',
    initialContributionMethod: 'cash' as 'cash' | 'bank_transfer',
    initialContributionReference: '',
    reason: '',
    note: '',
    version: '1',
  }
}

function maxBirthDateForAdult(): string {
  const today = new Date()
  const limit = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate())
  const year = limit.getFullYear()
  const month = String(limit.getMonth() + 1).padStart(2, '0')
  const day = String(limit.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function sanitizeDocumentInput(type: string, raw: string): string {
  if (type === 'CEDULA') return raw.replace(/\D/g, '').slice(0, 10)
  if (type === 'RUC') return raw.replace(/\D/g, '').slice(0, 13)
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20)
}

type CreatedAccess = MemberInitialCredentials & {
  memberName: string
  memberCode: string
  phone: string | null
  notice?: string | null
}

export function MemberFormDialog({
  open,
  onClose,
  member,
}: {
  open: boolean
  onClose: () => void
  member?: MemberDetail | null
}) {
  const isEdit = Boolean(member)
  const createMember = useCreateMember()
  const updateMember = useUpdateMember(member?.member.id ?? '')
  const uploadCedulaPdf = useUploadCedulaPdf()
  const initialContributionQuery = useInitialContributionConfig(open && !isEdit)
  const initialContribution = initialContributionQuery.data

  // Total de socios en la base (cualquier estado) para decidir si aplica el
  // arranque del primer socio fundador sin patrocinador.
  const allMembers = useMembers(
    { page: 1, limit: 1, sort: 'memberCode:asc' },
    open && !isEdit,
  )
  const isFounderBootstrap =
    !isEdit && allMembers.isSuccess && allMembers.data.meta.total === 0
  const requiresSponsor = !isEdit && !isFounderBootstrap

  const activeMembers = useMembers(
    { page: 1, limit: 100, status: 'active', sort: 'name:asc' },
    open && !isEdit && !isFounderBootstrap,
  )
  const activeList = activeMembers.data?.data ?? []
  const sponsorUnavailable =
    requiresSponsor && activeMembers.isSuccess && activeList.length === 0

  const [createdAccess, setCreatedAccess] = useState<CreatedAccess | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [pdfInputKey, setPdfInputKey] = useState(0)
  const [submitting, setSubmitting] = useState(false)

  const initial = useMemo(() => {
    if (!member) return createEmptyValues()

    return {
      givenNames: member.person.givenNames,
      familyNames: member.person.familyNames,
      email: member.contacts.find((contact) => contact.kind === 'email')?.value ?? '',
      phone: member.contacts.find(
        (contact) => contact.kind === 'phone' || contact.kind === 'mobile',
      )?.value ?? '',
      address: member.contacts.find((contact) => contact.kind === 'address')?.value ?? '',
      identityType: normalizeIdentityType(member.person.identityType) || 'CEDULA',
      identityNumber: member.person.identityNumber ?? '',
      birthDate: member.person.birthDate ?? '',
      joinedOn: member.member.joinedOn,
      status: member.member.status,
      recommendedByMemberId: member.member.recommendedByMemberId ?? '',
      initialContributionMethod: 'cash' as 'cash' | 'bank_transfer',
      initialContributionReference: '',
      reason: '',
      note: '',
      version: String(member.member.version),
    }
  }, [member])

  const form = useZodForm(isEdit ? updateMemberSchema : createMemberSchema, initial)
  const maxBirthDate = useMemo(() => maxBirthDateForAdult(), [])
  const busy = submitting || createMember.isPending || updateMember.isPending || uploadCedulaPdf.isPending
  const initialContributionUnavailable = !isEdit && !initialContribution

  useEffect(() => {
    if (!open) {
      setCreatedAccess(null)
      setLocalError(null)
      setPdfFile(null)
      setPdfInputKey((key) => key + 1)
      setSubmitting(false)
    }
  }, [open])

  function onSelectPdf(file: File | null) {
    setLocalError(null)
    if (!file) {
      setPdfFile(null)
      return
    }

    const error = validateCedulaPdfFile(file)
    if (error) {
      setPdfFile(null)
      setLocalError(error)
      setPdfInputKey((key) => key + 1)
      return
    }

    setPdfFile(file)
  }

  async function submit() {
    setLocalError(null)
    if (!isEdit && !initialContribution) {
      setLocalError(
        'No se pudo cargar el desglose fijo de la Aportación Inicial. Intenta nuevamente en unos segundos.',
      )
      return
    }
    const parsed = form.validate()
    if (!parsed) return

    const sponsorId =
      'recommendedByMemberId' in parsed ? parsed.recommendedByMemberId : undefined
    if (requiresSponsor && !sponsorId) {
      form.setErrors({
        recommendedByMemberId:
          'Selecciona al socio activo que patrocina o respalda a este nuevo integrante.',
      })
      return
    }

    if (pdfFile) {
      const pdfError = validateCedulaPdfFile(pdfFile)
      if (pdfError) {
        setLocalError(pdfError)
        return
      }
    }

    setSubmitting(true)

    try {
      if (!isEdit) {
        const response = await createMember.mutateAsync(toMemberPayload(parsed, false))
        const created = response.data
        let pdfWarning: string | null = null

        if (pdfFile) {
          try {
            await uploadCedulaPdf.mutateAsync({ memberId: created.member.id, file: pdfFile })
          } catch (error) {
            pdfWarning = `El socio fue registrado, pero no se pudo guardar el PDF de la cédula: ${getErrorMessage(
              error,
            )}. Puedes cargarlo desde la sección Expediente de su ficha.`
          }
        }

        if (created.initialCredentials) {
          const phone =
            created.contacts.find(
              (contact) => contact.kind === 'phone' || contact.kind === 'mobile',
            )?.value ?? null

          setCreatedAccess({
            ...created.initialCredentials,
            memberName: created.person.name,
            memberCode: created.member.memberCode,
            phone,
            notice: pdfWarning,
          })
          form.reset(createEmptyValues())
          setPdfFile(null)
          setPdfInputKey((key) => key + 1)
          return
        }

        form.reset(createEmptyValues())
        setPdfFile(null)
        onClose()
        return
      }

      await updateMember.mutateAsync(toMemberPayload(parsed, true))

      if (pdfFile && member) {
        await uploadCedulaPdf.mutateAsync({ memberId: member.member.id, file: pdfFile })
      }

      onClose()
    } catch (error) {
      setLocalError(getErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  function finishCredentials() {
    setCreatedAccess(null)
    onClose()
  }

  const currentPdfName = member?.cedulaPdf?.fileName ?? null

  return (
    <>
      <Modal
        open={open && !createdAccess}
        onClose={onClose}
        title={isEdit ? 'Editar socio' : 'Nuevo socio'}
        description={
          isEdit
            ? 'Actualiza los datos personales, documento y contactos del socio. El saldo y el estado se gestionan por separado.'
            : 'Registra al nuevo socio con su documento validado y su socio patrocinador. El sistema genera el código correlativo, las cuentas base y el acceso al portal.'
        }
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={onClose} disabled={busy}>
              Cancelar
            </Button>
            <Button
              loading={busy}
              disabled={initialContributionUnavailable}
              onClick={() => void submit()}
            >
              {isEdit ? 'Guardar cambios' : 'Registrar socio'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {localError ? <Alert tone="error">{localError}</Alert> : null}
          {!isEdit && activeMembers.isError ? (
            <Alert tone="error">
              No se pudo cargar el padrón de socios activos para elegir al socio patrocinador.
            </Alert>
          ) : null}
          {sponsorUnavailable ? (
            <Alert tone="warning" title="Sin socios activos disponibles">
              No existen socios activos para seleccionar como patrocinador. Activa un socio del
              padrón antes de registrar un nuevo integrante.
            </Alert>
          ) : null}

          <FormGrid>
            <Field label="Tipo de documento" required error={form.errors.identityType}>
              <Select
                value={form.values.identityType}
                onChange={(event) => {
                  form.setValue('identityType', event.target.value)
                  form.setValue(
                    'identityNumber',
                    sanitizeDocumentInput(event.target.value, form.values.identityNumber),
                  )
                }}
              >
                {memberIdentityTypes.map((type) => (
                  <option key={type} value={type}>
                    {memberIdentityLabels[type]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Número de documento"
              required
              error={form.errors.identityNumber}
              hint={
                form.values.identityType === 'CEDULA'
                  ? 'Cédula de 10 dígitos numéricos.'
                  : form.values.identityType === 'RUC'
                    ? 'RUC de 13 dígitos numéricos.'
                    : 'Pasaporte de 5 a 20 caracteres alfanuméricos.'
              }
            >
              <Input
                value={form.values.identityNumber}
                inputMode={form.values.identityType === 'PASAPORTE' ? 'text' : 'numeric'}
                maxLength={
                  form.values.identityType === 'CEDULA'
                    ? 10
                    : form.values.identityType === 'RUC'
                      ? 13
                      : 20
                }
                autoComplete="off"
                placeholder={
                  form.values.identityType === 'CEDULA'
                    ? '0912345678'
                    : form.values.identityType === 'RUC'
                      ? '0912345678001'
                      : 'AB123456'
                }
                onChange={(event) =>
                  form.setValue(
                    'identityNumber',
                    sanitizeDocumentInput(form.values.identityType, event.target.value),
                  )
                }
              />
            </Field>
          </FormGrid>

          <FormGrid>
            <Field label="Nombres" required error={form.errors.givenNames}>
              <Input
                value={form.values.givenNames}
                autoComplete="off"
                onChange={(event) => form.setValue('givenNames', event.target.value)}
              />
            </Field>
            <Field label="Apellidos" required error={form.errors.familyNames}>
              <Input
                value={form.values.familyNames}
                autoComplete="off"
                onChange={(event) => form.setValue('familyNames', event.target.value)}
              />
            </Field>
          </FormGrid>

          <FormGrid>
            <Field
              label="Fecha de nacimiento"
              required
              error={form.errors.birthDate}
              hint="El socio debe tener al menos 18 años cumplidos."
            >
              <Input
                type="date"
                max={maxBirthDate}
                value={form.values.birthDate}
                onChange={(event) => form.setValue('birthDate', event.target.value)}
              />
            </Field>
            <Field
              label="Fecha de ingreso"
              required={!isEdit}
              error={form.errors.joinedOn}
              hint={isEdit ? 'La fecha de ingreso se definió en el alta del socio.' : 'Por defecto es la fecha actual; puedes editarla.'}
            >
              <Input
                type="date"
                value={form.values.joinedOn}
                disabled={isEdit}
                onChange={(event) => form.setValue('joinedOn', event.target.value)}
              />
            </Field>
          </FormGrid>

          <FormGrid>
            <Field label="Correo electrónico" required error={form.errors.email}>
              <Input
                type="email"
                value={form.values.email}
                autoComplete="off"
                onChange={(event) => form.setValue('email', event.target.value)}
              />
            </Field>
            <Field
              label="Teléfono / celular"
              required
              error={form.errors.phone}
              hint="10 dígitos numéricos, por ejemplo 0991234567."
            >
              <Input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={form.values.phone}
                autoComplete="off"
                onChange={(event) =>
                  form.setValue('phone', event.target.value.replace(/\D/g, '').slice(0, 10))
                }
              />
            </Field>
          </FormGrid>

          {!isEdit ? (
            <Field
              label="Socio patrocinador / referente"
              required={requiresSponsor}
              error={form.errors.recommendedByMemberId}
              hint={
                allMembers.isPending || activeMembers.isPending
                  ? 'Cargando socios activos…'
                  : isFounderBootstrap
                    ? 'No existen socios en la base: este alta corresponde al socio fundador y no requiere patrocinador.'
                    : requiresSponsor
                      ? 'Solo se muestran socios en estado activo. El patrocinador respalda el ingreso del nuevo socio.'
                      : undefined
              }
            >
              <SearchableMemberSelect
                members={activeList}
                value={form.values.recommendedByMemberId}
                onChange={(memberId) => form.setValue('recommendedByMemberId', memberId)}
                placeholder={
                  isFounderBootstrap
                    ? 'Socio fundador (sin patrocinador)'
                    : 'Buscar por nombre o código AS-###'
                }
                disabled={
                  isFounderBootstrap ||
                  allMembers.isPending ||
                  activeMembers.isPending ||
                  activeList.length === 0
                }
              />
            </Field>
          ) : null}

          <FormGrid>
            <Field label="Dirección" error={form.errors.address}>
              <Input
                value={form.values.address}
                onChange={(event) => form.setValue('address', event.target.value)}
              />
            </Field>
            {!isEdit ? (
              <Field label="Estado inicial" error={form.errors.status}>
                <Select
                  value={form.values.status}
                  onChange={(event) => form.setValue('status', event.target.value)}
                >
                  {memberStatusValues.map((status) => (
                    <option key={status} value={status}>
                      {statusLabel(status)}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : (
              <Field label="Socio patrocinador / referente">
                <Input
                  disabled
                  value={
                    member?.member.recommendedBy
                      ? `${member.member.recommendedBy.memberCode} · ${member.member.recommendedBy.name}`
                      : 'Fundador (sin patrocinador)'
                  }
                />
              </Field>
            )}
          </FormGrid>

          {!isEdit ? (
            <div className="rounded-xl border border-[#cfe4d5] bg-[#f7fbf8] p-3.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#2b6038]">
                    <ShieldCheck size={15} /> Aportación Inicial
                    <span className="font-normal text-[var(--muted-foreground)]">· pago único</span>
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-[var(--muted-foreground)]">
                    Montos fijos definidos por la Caja. No son editables al registrar al socio.
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center rounded-full border border-[#cfe4d5] bg-[#eaf4ed] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#2b6038]">
                  Pago único
                </span>
              </div>

              {initialContributionQuery.isPending ? (
                <p className="mt-3 text-[11.5px] font-medium text-[var(--muted-foreground)]">
                  Cargando montos fijos de la Aportación Inicial…
                </p>
              ) : initialContributionQuery.isError ? (
                <div className="mt-3">
                  <Alert tone="error">
                    No se pudo cargar el desglose fijo de la Aportación Inicial. Cierra y vuelve a
                    abrir el formulario para reintentar.
                  </Alert>
                </div>
              ) : initialContribution ? (
                <>
                  <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                    <Field label="Total Aportación Inicial">
                      <Input
                        readOnly
                        value={money(initialContribution.totalAmount)}
                        className="cursor-not-allowed bg-white/70 font-semibold"
                        aria-label="Total Aportación Inicial (valor fijo)"
                      />
                    </Field>
                    <Field label="Seguro de Desgravamen">
                      <Input
                        readOnly
                        value={money(initialContribution.insuranceAmount)}
                        className="cursor-not-allowed bg-white/70 font-semibold"
                        aria-label="Parte destinada a Seguro de Desgravamen (valor fijo)"
                      />
                    </Field>
                    <Field label="Saldo neto a Aportación">
                      <Input
                        readOnly
                        value={money(initialContribution.netAmount)}
                        className="cursor-not-allowed bg-white/70 font-semibold"
                        aria-label="Saldo neto a Aportación del socio (valor fijo)"
                      />
                    </Field>
                  </div>

                  <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                    <Field
                      label="Método de pago"
                      required
                      error={form.errors.initialContributionMethod}
                    >
                      <Select
                        value={form.values.initialContributionMethod}
                        onChange={(event) =>
                          form.setValue(
                            'initialContributionMethod',
                            event.target.value as 'cash' | 'bank_transfer',
                          )
                        }
                      >
                        <option value="cash">Efectivo</option>
                        <option value="bank_transfer">Transferencia</option>
                      </Select>
                    </Field>
                    <Field
                      label="Número de referencia / comprobante"
                      error={form.errors.initialContributionReference}
                    >
                      <Input
                        value={form.values.initialContributionReference}
                        maxLength={120}
                        placeholder="Opcional (ej. referencia bancaria)"
                        onChange={(event) =>
                          form.setValue('initialContributionReference', event.target.value)
                        }
                      />
                    </Field>
                  </div>

                  <p className="mt-2.5 text-[11px] leading-relaxed text-[var(--muted-foreground)]">
                    El pago se registrará con fecha de ingreso del socio (
                    {form.values.joinedOn || '—'}) y generará un comprobante oficial con el
                    desglose del Seguro de Desgravamen.
                  </p>
                </>
              ) : null}
            </div>
          ) : null}

          <div className="rounded-xl border border-[var(--border)] bg-[#fafbfa] p-3.5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--foreground)]">
                  <FileText size={14} className="text-[var(--primary)]" />
                  Cédula de identidad (PDF)
                  <span className="font-normal text-[var(--muted-foreground)]">· opcional</span>
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--muted-foreground)]">
                  {isEdit && currentPdfName
                    ? `Archivo actual: ${currentPdfName}. Si seleccionas otro PDF se reemplazará.`
                    : 'Puedes cargar el PDF ahora o hacerlo después desde el expediente del socio.'}
                </p>
                {pdfFile ? (
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--primary)]">
                    <FileText size={12} /> {pdfFile.name} · {formatFileSize(pdfFile.size)}
                  </p>
                ) : null}
              </div>
              <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] bg-white px-3 text-xs font-semibold text-[var(--foreground)] transition hover:bg-[var(--muted)]">
                <Upload size={13} />
                {pdfFile ? 'Cambiar PDF' : 'Seleccionar PDF'}
                <input
                  key={pdfInputKey}
                  type="file"
                  className="sr-only"
                  accept="application/pdf,.pdf"
                  onChange={(event) => onSelectPdf(event.target.files?.[0] ?? null)}
                />
              </label>
            </div>
            <p className="mt-2 text-[11px] text-[var(--muted-foreground)]">
              Solo formato PDF (application/pdf). Tamaño máximo 5 MB.
            </p>
          </div>

          <Field label="Motivo / nota" error={form.errors.reason}>
            <Textarea
              rows={2}
              value={form.values.reason}
              onChange={(event) => form.setValue('reason', event.target.value)}
              placeholder="Motivo de la creación o actualización (opcional)"
            />
          </Field>
        </div>
      </Modal>

      {createdAccess ? (
        <MemberCredentialsDialog
          open
          onClose={finishCredentials}
          memberName={createdAccess.memberName}
          memberCode={createdAccess.memberCode}
          phone={createdAccess.phone}
          credentials={createdAccess}
          notice={createdAccess.notice}
        />
      ) : null}
    </>
  )
}

function SearchableMemberSelect({
  members,
  value,
  onChange,
  placeholder,
  disabled,
}: {
  members: MemberListItem[]
  value: string
  onChange: (memberId: string) => void
  placeholder: string
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const selected = members.find((member) => member.id === value) ?? null

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return members

    return members.filter(
      (member) =>
        member.name.toLowerCase().includes(term) ||
        member.memberCode.toLowerCase().includes(term),
    )
  }, [members, query])

  return (
    <div className="relative">
      <Search
        size={15}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]"
      />
      <Input
        className="pl-9"
        value={open ? query : selected ? `${selected.memberCode} · ${selected.name}` : ''}
        placeholder={placeholder}
        disabled={disabled}
        autoComplete="off"
        role="combobox"
        aria-expanded={open && !disabled}
        aria-label="Socio patrocinador o referente"
        onFocus={() => {
          setOpen(true)
          setQuery('')
        }}
        onBlur={() => window.setTimeout(() => setOpen(false), 120)}
        onChange={(event) => {
          setOpen(true)
          setQuery(event.target.value)
        }}
      />
      {open && !disabled ? (
        <div
          className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-[var(--border)] bg-white p-1 shadow-xl"
          role="listbox"
          aria-label="Socio patrocinador o referente"
        >
          {filtered.length === 0 ? (
            <p className="px-3 py-2 text-xs text-[var(--muted-foreground)]">Sin coincidencias.</p>
          ) : (
            filtered.map((member) => (
              <button
                key={member.id}
                type="button"
                role="option"
                aria-selected={member.id === value}
                className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs hover:bg-[var(--muted)]"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onChange(member.id)
                  setOpen(false)
                  setQuery('')
                }}
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-[var(--foreground)]">
                    {member.name}
                  </span>
                  <span className="block text-[11px] text-[var(--muted-foreground)]">
                    {member.memberCode}
                  </span>
                </span>
                {member.id === value ? <Check size={14} className="text-[var(--primary)]" /> : null}
              </button>
            ))
          )}
        </div>
      ) : null}
    </div>
  )
}
