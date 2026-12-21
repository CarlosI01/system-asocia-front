import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, FileText, Search, ShieldCheck, Upload } from 'lucide-react'
import { Alert, Button } from '@/components/ui'
import { Field, FormGrid, Input, Select, Textarea } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { useConfiguration } from '@/features/configuration/hooks'
import { MemberCredentialsDialog } from '@/features/members/MemberCredentialsDialog'
import { MemberRegistrationFichaDialog } from '@/features/members/MemberRegistrationFichaDialog'
import {
  useCreateMember,
  useInitialContributionConfig,
  useMemberDetail,
  useMembers,
  useUpdateMember,
  useUploadCedulaPdf,
  useUploadPlanillaLuz,
} from '@/features/members/hooks'
import type {
  MemberDetail,
  MemberInitialCredentials,
  MemberListItem,
  MemberStatus,
} from '@/features/members/api'
import {
  DEFAULT_AUTHORIZATION_TEXT,
  DEFAULT_TERMS_TEXT,
  MEMBER_PLANILLA_LUZ_ACCEPT,
  createMemberSchema,
  formatFileSize,
  memberIdentityLabels,
  memberIdentityTypes,
  memberOperationalStatusValues,
  memberTerminalStatusValues,
  normalizeIdentityType,
  todayLocalIso,
  toMemberPayload,
  updateMemberSchema,
  validateCedulaPdfFile,
  validatePlanillaLuzFile,
} from '@/features/members/schemas'
import { getErrorMessage, useZodForm } from '@/lib/forms'
import { money, statusLabel } from '@/lib/format'

function createEmptyValues() {
  return {
    givenNames: '',
    familyNames: '',
    birthDate: '',
    birthPlace: '',
    nationality: '',
    occupation: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    province: '',
    identityType: 'CEDULA',
    identityNumber: '',
    isSocio15Septiembre: '' as '' | 'si' | 'no',
    representedByMemberId: '',
    beneficiaryFullName: '',
    beneficiaryIdentityNumber: '',
    beneficiaryRelationship: '',
    authorizationAccepted: false,
    termsAccepted: false,
    joinedOn: todayLocalIso(),
    status: 'active' as MemberStatus,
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
  const uploadPlanillaLuz = useUploadPlanillaLuz()
  const initialContributionQuery = useInitialContributionConfig(open && !isEdit)
  const initialContribution = initialContributionQuery.data
  const configurationQuery = useConfiguration()
  const configuration = configurationQuery.data
  const planillaLuzRequired = Boolean(configuration?.planillaLuzObligatoria)
  const authorizationText = configuration?.textoAutorizacionCaja?.trim() || DEFAULT_AUTHORIZATION_TEXT
  const termsText = configuration?.textoTerminosCondiciones?.trim() || DEFAULT_TERMS_TEXT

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
  const [createdMember, setCreatedMember] = useState<MemberDetail | null>(null)
  const [createdFichaOpen, setCreatedFichaOpen] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [pdfInputKey, setPdfInputKey] = useState(0)
  const [planillaFile, setPlanillaFile] = useState<File | null>(null)
  const [planillaInputKey, setPlanillaInputKey] = useState(0)
  const [submitting, setSubmitting] = useState(false)

  const initial = useMemo(() => {
    if (!member) return createEmptyValues()

    return {
      givenNames: member.person.givenNames,
      familyNames: member.person.familyNames,
      birthDate: member.person.birthDate ?? '',
      birthPlace: member.person.birthPlace ?? '',
      nationality: member.person.nationality ?? '',
      occupation: member.person.occupation ?? '',
      email: member.contacts.find((contact) => contact.kind === 'email')?.value ?? '',
      phone: member.contacts.find(
        (contact) => contact.kind === 'phone' || contact.kind === 'mobile',
      )?.value ?? '',
      address:
        member.person.addressLine ??
        member.contacts.find((contact) => contact.kind === 'address')?.value ??
        '',
      city: member.person.city ?? '',
      province: member.person.province ?? '',
      identityType: normalizeIdentityType(member.person.identityType) || 'CEDULA',
      identityNumber: member.person.identityNumber ?? '',
      isSocio15Septiembre:
        member.member.isSocio15Septiembre === null
          ? ('' as const)
          : member.member.isSocio15Septiembre
            ? ('si' as const)
            : ('no' as const),
      representedByMemberId: member.member.representedByMemberId ?? '',
      beneficiaryFullName: member.beneficiary?.fullName ?? '',
      beneficiaryIdentityNumber: member.beneficiary?.identityNumber ?? '',
      beneficiaryRelationship: member.beneficiary?.relationship ?? '',
      authorizationAccepted: Boolean(member.member.authorizationAccepted),
      termsAccepted: Boolean(member.member.termsAccepted),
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
  const statusLocked =
    isEdit &&
    Boolean(
      member &&
        (memberTerminalStatusValues as readonly string[]).includes(member.member.status),
    )
  const statusOptions = useMemo<MemberStatus[]>(() => {
    const operational: MemberStatus[] = [...memberOperationalStatusValues]

    if (!isEdit || !member) return operational

    const currentStatus = member.member.status
    if (statusLocked) return [currentStatus]

    return operational.includes(currentStatus)
      ? operational
      : [currentStatus, ...operational]
  }, [isEdit, member, statusLocked])

  const needsRepresentative = form.values.isSocio15Septiembre === 'no'
  const representativeMembers = useMembers(
    { page: 1, limit: 100, sort: 'name:asc' },
    open && needsRepresentative,
  )
  const representativeList = representativeMembers.data?.data ?? []
  const selectedRepresentative =
    representativeList.find((item) => item.id === form.values.representedByMemberId) ?? null
  const representativeDetail = useMemberDetail(
    needsRepresentative && form.values.representedByMemberId
      ? form.values.representedByMemberId
      : null,
    open && needsRepresentative,
  )
  const representativeName =
    representativeDetail.data?.person.name ?? selectedRepresentative?.name ?? ''
  const representativeIdentity =
    representativeDetail.data?.person.identityNumber ??
    (representativeDetail.isPending && form.values.representedByMemberId ? 'Cargando…' : '')

  const busy =
    submitting ||
    createMember.isPending ||
    updateMember.isPending ||
    uploadCedulaPdf.isPending ||
    uploadPlanillaLuz.isPending
  const initialContributionUnavailable = !isEdit && !initialContribution

  useEffect(() => {
    if (!open) {
      setCreatedAccess(null)
      setCreatedMember(null)
      setCreatedFichaOpen(false)
      setLocalError(null)
      setPdfFile(null)
      setPdfInputKey((key) => key + 1)
      setPlanillaFile(null)
      setPlanillaInputKey((key) => key + 1)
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

  function onSelectPlanilla(file: File | null) {
    setLocalError(null)
    if (!file) {
      setPlanillaFile(null)
      return
    }

    const error = validatePlanillaLuzFile(file)
    if (error) {
      setPlanillaFile(null)
      setLocalError(error)
      setPlanillaInputKey((key) => key + 1)
      return
    }

    setPlanillaFile(file)
  }

  async function submit() {
    setLocalError(null)
    if (!isEdit && !initialContribution) {
      setLocalError(
        'No se pudo cargar el monto fijo de la Aportación Inicial. Intenta nuevamente en unos segundos.',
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

    if (planillaFile) {
      const planillaError = validatePlanillaLuzFile(planillaFile)
      if (planillaError) {
        setLocalError(planillaError)
        return
      }
    }

    const hasExistingPlanilla = Boolean(member?.planillaLuz)
    if (planillaLuzRequired && !planillaFile && (!isEdit || !hasExistingPlanilla)) {
      setLocalError(
        'La planilla de luz es obligatoria según la configuración de la Caja. Selecciona un archivo PDF o imagen.',
      )
      return
    }

    setSubmitting(true)

    try {
      if (!isEdit) {
        const response = await createMember.mutateAsync(toMemberPayload(parsed, false))
        const created = response.data
        const warnings: string[] = []

        if (pdfFile) {
          try {
            await uploadCedulaPdf.mutateAsync({ memberId: created.member.id, file: pdfFile })
          } catch (error) {
            warnings.push(
              `no se pudo guardar el PDF de la cédula: ${getErrorMessage(error)}`,
            )
          }
        }

        if (planillaFile) {
          try {
            await uploadPlanillaLuz.mutateAsync({
              memberId: created.member.id,
              file: planillaFile,
            })
          } catch (error) {
            warnings.push(
              `no se pudo guardar la planilla de luz: ${getErrorMessage(error)}`,
            )
          }
        }

        const uploadWarning =
          warnings.length > 0
            ? `El socio fue registrado, pero ${warnings.join('; ')}. Puedes cargar el documento desde la sección Expediente de su ficha.`
            : null

        if (created.initialCredentials) {
          const phone =
            created.contacts.find(
              (contact) => contact.kind === 'phone' || contact.kind === 'mobile',
            )?.value ?? null

          setCreatedMember(created)
          setCreatedAccess({
            ...created.initialCredentials,
            memberName: created.person.name,
            memberCode: created.member.memberCode,
            phone,
            notice: uploadWarning,
          })
          form.reset(createEmptyValues())
          setPdfFile(null)
          setPdfInputKey((key) => key + 1)
          setPlanillaFile(null)
          setPlanillaInputKey((key) => key + 1)
          return
        }

        form.reset(createEmptyValues())
        setPdfFile(null)
        setPlanillaFile(null)
        onClose()
        return
      }

      await updateMember.mutateAsync(toMemberPayload(parsed, true))

      if (pdfFile && member) {
        await uploadCedulaPdf.mutateAsync({ memberId: member.member.id, file: pdfFile })
      }

      if (planillaFile && member) {
        await uploadPlanillaLuz.mutateAsync({ memberId: member.member.id, file: planillaFile })
      }

      onClose()
    } catch (error) {
      setLocalError(getErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  function finishCredentials() {
    setCreatedFichaOpen(false)
    setCreatedAccess(null)
    setCreatedMember(null)
    onClose()
  }

  const currentPdfName = member?.cedulaPdf?.fileName ?? null
  const currentPlanillaName = member?.planillaLuz?.fileName ?? null
  const identityNumberLabel =
    form.values.identityType === 'CEDULA' ? 'Número de cédula' : 'Número de documento'

  return (
    <>
      <Modal
        open={open && !createdAccess}
        onClose={onClose}
        title={isEdit ? 'Editar socio · Ficha de Inscripción' : 'Nuevo socio · Ficha de Inscripción'}
        description={
          isEdit
            ? 'Actualiza los datos personales, información de asociación, beneficiario, documentos y autorizaciones del socio.'
            : 'Registra al nuevo socio completando la Ficha de Inscripción. El sistema genera el código correlativo, las cuentas base y el acceso al portal.'
        }
        size="xl"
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
        <div className="space-y-5">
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

          {/* 1. Datos personales y ubicación */}
          <section className="space-y-4">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
              1. Datos personales y ubicación
            </p>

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
                label="Lugar de nacimiento"
                required={!isEdit}
                error={form.errors.birthPlace}
              >
                <Input
                  value={form.values.birthPlace}
                  autoComplete="off"
                  placeholder="Ciudad / provincia / país"
                  onChange={(event) => form.setValue('birthPlace', event.target.value)}
                />
              </Field>
            </FormGrid>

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
                label={identityNumberLabel}
                required
                error={form.errors.identityNumber}
                hint={
                  form.values.identityType === 'CEDULA'
                    ? 'Cédula de exactamente 10 dígitos numéricos.'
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
              <Field label="Nacionalidad" required={!isEdit} error={form.errors.nationality}>
                <Input
                  value={form.values.nationality}
                  autoComplete="off"
                  placeholder="Ecuatoriana"
                  onChange={(event) => form.setValue('nationality', event.target.value)}
                />
              </Field>
              <Field
                label="Actividad laboral que desempeña"
                required={!isEdit}
                error={form.errors.occupation}
              >
                <Input
                  value={form.values.occupation}
                  autoComplete="off"
                  placeholder="Ej. Agricultor, comerciante, docente"
                  onChange={(event) => form.setValue('occupation', event.target.value)}
                />
              </Field>
            </FormGrid>

            <FormGrid>
              <Field
                label="Dirección"
                required={!isEdit}
                error={form.errors.address}
                className="sm:col-span-2"
              >
                <Input
                  value={form.values.address}
                  autoComplete="off"
                  onChange={(event) => form.setValue('address', event.target.value)}
                />
              </Field>
              <Field label="Ciudad" required={!isEdit} error={form.errors.city}>
                <Input
                  value={form.values.city}
                  autoComplete="off"
                  onChange={(event) => form.setValue('city', event.target.value)}
                />
              </Field>
              <Field label="Provincia" required={!isEdit} error={form.errors.province}>
                <Input
                  value={form.values.province}
                  autoComplete="off"
                  onChange={(event) => form.setValue('province', event.target.value)}
                />
              </Field>
            </FormGrid>

            <FormGrid>
              <Field
                label="Teléfono"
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
              <Field label="Correo electrónico / Gmail" required error={form.errors.email}>
                <Input
                  type="email"
                  value={form.values.email}
                  autoComplete="off"
                  placeholder="nombre@gmail.com"
                  onChange={(event) => form.setValue('email', event.target.value)}
                />
              </Field>
            </FormGrid>

            <FormGrid>
              <Field
                label="Fecha de ingreso"
                required={!isEdit}
                error={form.errors.joinedOn}
                hint={
                  isEdit
                    ? 'La fecha de ingreso se definió en el alta del socio.'
                    : 'Por defecto es la fecha actual; puedes editarla.'
                }
              >
                <Input
                  type="date"
                  value={form.values.joinedOn}
                  disabled={isEdit}
                  onChange={(event) => form.setValue('joinedOn', event.target.value)}
                />
              </Field>
              <Field
                label="Estado del socio"
                required
                error={form.errors.status}
                hint={
                  isEdit
                    ? statusLocked
                      ? 'El estado actual es terminal y no admite cambios desde este formulario.'
                      : 'Selecciona Inactivo si el socio ya no pertenece a la Caja, o Activo para reactivarlo. El cambio conserva su historial.'
                    : 'Por defecto el socio se registra como Activo. Puedes crearlo como Inactivo si corresponde.'
                }
              >
                <Select
                  value={form.values.status}
                  disabled={statusLocked}
                  onChange={(event) =>
                    form.setValue('status', event.target.value as MemberStatus)
                  }
                >
                  {statusOptions.map((status) => (
                    <option key={status} value={status}>
                      {statusLabel(status)}
                    </option>
                  ))}
                </Select>
              </Field>
            </FormGrid>

            {isEdit ? (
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
            ) : null}
          </section>

          {/* 2. Información complementaria de asociación */}
          <section className="space-y-4 border-t border-[var(--border)] pt-4">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
              2. Información complementaria de asociación
            </p>

            <FormGrid>
              <Field
                label="¿Es socio de la asociación 15 de septiembre?"
                required
                error={form.errors.isSocio15Septiembre}
              >
                <Select
                  value={form.values.isSocio15Septiembre}
                  onChange={(event) => {
                    const value = event.target.value as '' | 'si' | 'no'
                    form.setValue('isSocio15Septiembre', value)
                    if (value !== 'no') {
                      form.setValue('representedByMemberId', '')
                    }
                  }}
                >
                  <option value="">Selecciona una opción</option>
                  <option value="si">Sí</option>
                  <option value="no">No</option>
                </Select>
              </Field>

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
                    ariaLabel="Socio patrocinador o referente"
                  />
                </Field>
              ) : null}
            </FormGrid>

            {needsRepresentative ? (
              <div className="space-y-3 rounded-xl border border-[#d6e7dd] bg-[#f7fbf8] p-3.5">
                <Field
                  label="Socio que lo(a) representa"
                  required
                  error={form.errors.representedByMemberId}
                  hint={
                    representativeMembers.isPending
                      ? 'Cargando socios del padrón…'
                      : 'Busca y selecciona al socio existente que lo(a) representa. Los datos se completan automáticamente.'
                  }
                >
                  <SearchableMemberSelect
                    members={representativeList}
                    value={form.values.representedByMemberId}
                    onChange={(memberId) => form.setValue('representedByMemberId', memberId)}
                    placeholder="Buscar por nombre o código AS-###"
                    disabled={representativeMembers.isPending}
                    ariaLabel="Socio que lo(a) representa"
                  />
                </Field>

                <FormGrid>
                  <Field label="Nombres y apellidos del socio representante">
                    <Input
                      readOnly
                      value={representativeName}
                      placeholder="Se completa al elegir al socio"
                      aria-label="Nombres y apellidos del socio representante"
                    />
                  </Field>
                  <Field label="Número de cédula del socio representante">
                    <Input
                      readOnly
                      value={representativeIdentity}
                      placeholder="Se completa al elegir al socio"
                      aria-label="Número de cédula del socio representante"
                    />
                  </Field>
                </FormGrid>

                <div className="flex items-center justify-between gap-2">
                  {form.values.representedByMemberId ? (
                    <Link
                      to={`/members/${form.values.representedByMemberId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-white px-3 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--muted)]"
                    >
                      Ver ficha del socio representante
                    </Link>
                  ) : (
                    <span className="text-[11px] text-[var(--muted-foreground)]">
                      Elige un socio para habilitar el enlace a su ficha.
                    </span>
                  )}
                  {representativeMembers.isError ? (
                    <span className="text-[11px] font-medium text-[var(--destructive)]">
                      No se pudo cargar el padrón de socios.
                    </span>
                  ) : null}
                </div>
              </div>
            ) : null}
          </section>

          {/* 3. Beneficiario / Persona de respaldo */}
          <section className="space-y-4 border-t border-[var(--border)] pt-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
                3. Beneficiario / Persona de respaldo
              </p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--muted-foreground)]">
                Persona de respaldo para casos en que el socio solicite un crédito u ocurra un
                imprevisto, antes de aplicar desgravamen. Puede editarse posteriormente desde la
                ficha del socio.
              </p>
            </div>

            <FormGrid>
              <Field
                label="Nombres y apellidos"
                required={!isEdit}
                error={form.errors.beneficiaryFullName}
                className="sm:col-span-2"
              >
                <Input
                  value={form.values.beneficiaryFullName}
                  autoComplete="off"
                  onChange={(event) => form.setValue('beneficiaryFullName', event.target.value)}
                />
              </Field>
            </FormGrid>

            <FormGrid>
              <Field
                label="Número de cédula"
                required={!isEdit}
                error={form.errors.beneficiaryIdentityNumber}
                hint="Exactamente 10 dígitos numéricos."
              >
                <Input
                  inputMode="numeric"
                  maxLength={10}
                  value={form.values.beneficiaryIdentityNumber}
                  autoComplete="off"
                  placeholder="0912345678"
                  onChange={(event) =>
                    form.setValue(
                      'beneficiaryIdentityNumber',
                      event.target.value.replace(/\D/g, '').slice(0, 10),
                    )
                  }
                />
              </Field>
              <Field
                label="Parentesco"
                error={form.errors.beneficiaryRelationship}
                hint="Opcional (ej. cónyuge, hijo/a, hermano/a)."
              >
                <Input
                  value={form.values.beneficiaryRelationship}
                  autoComplete="off"
                  onChange={(event) =>
                    form.setValue('beneficiaryRelationship', event.target.value)
                  }
                />
              </Field>
            </FormGrid>
          </section>

          {/* 4. Documentos adjuntos */}
          <section className="space-y-3 border-t border-[var(--border)] pt-4">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
              4. Documentos adjuntos del expediente
            </p>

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

            <div className="rounded-xl border border-[var(--border)] bg-[#fafbfa] p-3.5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--foreground)]">
                    <FileText size={14} className="text-[var(--primary)]" />
                    Planilla de luz
                    <span className="font-normal text-[var(--muted-foreground)]">
                      · {planillaLuzRequired ? 'obligatoria' : 'opcional'}
                    </span>
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-[var(--muted-foreground)]">
                    {isEdit && currentPlanillaName
                      ? `Archivo actual: ${currentPlanillaName}. Si seleccionas otro archivo se reemplazará.`
                      : 'Adjunta la planilla de luz en PDF o imagen. Queda visible y descargable en la ficha del socio.'}
                  </p>
                  {planillaFile ? (
                    <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--primary)]">
                      <FileText size={12} /> {planillaFile.name} ·{' '}
                      {formatFileSize(planillaFile.size)}
                    </p>
                  ) : null}
                </div>
                <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] bg-white px-3 text-xs font-semibold text-[var(--foreground)] transition hover:bg-[var(--muted)]">
                  <Upload size={13} />
                  {planillaFile ? 'Cambiar archivo' : 'Seleccionar archivo'}
                  <input
                    key={planillaInputKey}
                    type="file"
                    className="sr-only"
                    accept={MEMBER_PLANILLA_LUZ_ACCEPT}
                    onChange={(event) => onSelectPlanilla(event.target.files?.[0] ?? null)}
                  />
                </label>
              </div>
              <p className="mt-2 text-[11px] text-[var(--muted-foreground)]">
                Formatos permitidos: PDF o imagen (JPG, PNG, WEBP). Tamaño máximo 5 MB.
                {planillaLuzRequired
                  ? ' La planilla de luz es obligatoria según la configuración de la Caja.'
                  : ''}
              </p>
            </div>
          </section>

          {/* 5. Aportación Inicial (solo alta) */}
          {!isEdit ? (
            <section className="space-y-3 border-t border-[var(--border)] pt-4">
              <div className="rounded-xl border border-[#cfe4d5] bg-[#f7fbf8] p-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#2b6038]">
                      <ShieldCheck size={15} /> Aportación Inicial
                      <span className="font-normal text-[var(--muted-foreground)]">
                        · pago único
                      </span>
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
                      No se pudo cargar el monto fijo de la Aportación Inicial. Cierra y vuelve a
                      abrir el formulario para reintentar.
                    </Alert>
                  </div>
                ) : initialContribution ? (
                  <>
                    <div className="mt-3">
                      <Field
                        label="Total Aportación Inicial"
                        hint="Monto configurado en Parámetros de la Caja."
                      >
                        <Input
                          readOnly
                          value={money(initialContribution.totalAmount)}
                          className="cursor-not-allowed bg-white/70 font-semibold"
                          aria-label="Total Aportación Inicial (valor configurado)"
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
                      {form.values.joinedOn || '—'}) y generará un comprobante oficial.
                    </p>
                  </>
                ) : null}
              </div>
            </section>
          ) : null}

          {/* 6. Autorización, términos y firma */}
          <section className="space-y-3 border-t border-[var(--border)] pt-4">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
              {isEdit ? '5' : '6'}. Autorización, términos y firma
            </p>

            <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[#fafbfa] p-3.5">
              <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--primary)]"
                  checked={form.values.authorizationAccepted}
                  onChange={(event) =>
                    form.setValue('authorizationAccepted', event.target.checked)
                  }
                />
                <span>
                  <b className="font-semibold text-[var(--foreground)]">
                    Autorizo a la Caja de Ahorro
                  </b>
                  <span className="mt-1 block text-[11.5px] text-[var(--muted-foreground)]">
                    {authorizationText}
                  </span>
                </span>
              </label>
              {form.errors.authorizationAccepted ? (
                <p className="text-[11.5px] font-medium text-[var(--destructive)]" role="alert">
                  {form.errors.authorizationAccepted}
                </p>
              ) : null}

              <label className="flex cursor-pointer items-start gap-2.5 border-t border-[var(--border)] pt-3 text-xs leading-relaxed">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--primary)]"
                  checked={form.values.termsAccepted}
                  onChange={(event) => form.setValue('termsAccepted', event.target.checked)}
                />
                <span>
                  <b className="font-semibold text-[var(--foreground)]">
                    He leído y acepto los términos y condiciones de la Caja de Ahorro
                  </b>
                  <span className="mt-1 block text-[11.5px] text-[var(--muted-foreground)]">
                    {termsText}
                  </span>
                </span>
              </label>
              {form.errors.termsAccepted ? (
                <p className="text-[11.5px] font-medium text-[var(--destructive)]" role="alert">
                  {form.errors.termsAccepted}
                </p>
              ) : null}

              <p className="border-t border-[var(--border)] pt-2.5 text-[11px] text-[var(--muted-foreground)]">
                La firma del socio se consigna al pie de la ficha de inscripción imprimible.
              </p>
            </div>
          </section>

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
          onPrintFicha={createdMember ? () => setCreatedFichaOpen(true) : undefined}
        />
      ) : null}

      {createdMember ? (
        <MemberRegistrationFichaDialog
          open={createdFichaOpen}
          onClose={() => setCreatedFichaOpen(false)}
          data={createdMember}
          authorizationText={authorizationText}
          termsText={termsText}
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
  ariaLabel,
}: {
  members: MemberListItem[]
  value: string
  onChange: (memberId: string) => void
  placeholder: string
  disabled?: boolean
  ariaLabel: string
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
        aria-label={ariaLabel}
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
          aria-label={ariaLabel}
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
