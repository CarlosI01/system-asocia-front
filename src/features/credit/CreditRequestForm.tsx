import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Download,
  FileText,
  Package,
  RotateCcw,
  Send,
  ShieldCheck,
  Upload,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react'
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  FormGrid,
  Input,
  LoadingState,
  Select,
  Textarea,
} from '@/components/ui'
import { useCreditWindowMembers, useSubmitOfficialCreditRequest } from '@/features/credit/hooks'
import type { CreditDocumentUploadPayload } from '@/features/credit/api'
import { readCreditDocumentFile } from '@/features/credit/creditDocuments'
import { useConfiguration } from '@/features/configuration/hooks'
import {
  creditRequestPdfFileName,
  generateCreditRequestPdf,
  type CreditRequestValues,
} from '@/features/credit/creditRequestPdf'
import type { MemberDetail } from '@/features/members/api'
import { useMemberDetail } from '@/features/members/hooks'
import { dateOnly, money, number, statusLabel, todayIso } from '@/lib/format'
import { getErrorMessage } from '@/lib/forms'
import { cn } from '@/lib/utils'

const BASE_VALUES: CreditRequestValues = {
  usuario_numero: '',
  solicitud_numero: '',
  tipo_credito: '',
  fecha: '',

  solicitante_nombre: '',
  solicitante_cedula: '',
  solicitante_edad: '',
  solicitante_estado_civil: '',
  solicitante_hijos: '',
  solicitante_telefono: '',
  solicitante_actividad: '',
  solicitante_conyuge: '',
  solicitante_actividad_conyuge: '',
  solicitante_domicilio: '',

  monto_solicitado: '',
  plazo: '',
  desembolso: 'efectivo',
  destino_credito: '',
  institucion_financiera: '',
  tipo_cuenta: '',
  numero_cuenta: '',

  forma_pago_prestamo: '',

  garante_nombre: '',
  garante_cedula: '',
  garante_edad: '',
  garante_estado_civil: '',
  garante_hijos: '',
  garante_telefono: '',
  garante_actividad: '',
  garante_conyuge: '',
  garante_actividad_conyuge: '',
  garante_domicilio: '',

  prenda_propietario: '',
  prenda_artefacto: '',
  prenda_marca: '',
  prenda_modelo: '',
  prenda_serie: '',
  prenda_valor: '',
  prenda_modelo_2: '',

  observaciones: '',
  comite_observacion: '',
  comite_1_nombre: '',
  comite_1_cedula: '',
  comite_1_cargo: '',
  comite_2_nombre: '',
  comite_2_cedula: '',
  comite_2_cargo: '',
  comite_3_nombre: '',
  comite_3_cedula: '',
  comite_3_cargo: '',
  comite_4_nombre: '',
  comite_4_cedula: '',
  comite_4_cargo: '',
}

function createInitialValues(): CreditRequestValues {
  return {
    ...BASE_VALUES,
    fecha: todayIso(),
    solicitud_numero: peekNextSolicitudNumero(),
  }
}

const CREDIT_REQUEST_SEQ_KEY = 'asocia_credit_request_seq'
const CREDIT_REQUEST_YEAR_KEY = 'asocia_credit_request_year'

function formatSolicitudNumero(year: number, sequence: number): string {
  return `SOL-${year}-${String(sequence).padStart(4, '0')}`
}

function readCurrentSequence(year: number): number {
  if (typeof window === 'undefined') return 0
  try {
    const storedYear = window.localStorage.getItem(CREDIT_REQUEST_YEAR_KEY)
    if (storedYear && storedYear !== String(year)) return 0
    const parsed = Number(window.localStorage.getItem(CREDIT_REQUEST_SEQ_KEY) ?? '0')
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0
  } catch {
    return 0
  }
}

function getNextSolicitudCandidate(): { year: number; sequence: number; code: string } {
  const year = new Date().getFullYear()
  const sequence = readCurrentSequence(year) + 1
  return { year, sequence, code: formatSolicitudNumero(year, sequence) }
}

function peekNextSolicitudNumero(): string {
  return getNextSolicitudCandidate().code
}

function commitSolicitudSequence(year: number, sequence: number): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(CREDIT_REQUEST_SEQ_KEY, String(sequence))
    window.localStorage.setItem(CREDIT_REQUEST_YEAR_KEY, String(year))
  } catch {
    // Si el almacenamiento local no está disponible, el formulario sigue funcionando.
  }
}

const TIPO_CREDITO_OPTIONS = ['Crédito Productivo', 'Crédito Emergente'] as const
const ESTADO_CIVIL_OPTIONS = [
  'Soltero/a',
  'Casado/a',
  'Unión libre',
  'Divorciado/a',
  'Viudo/a',
] as const

function requiresSpouse(estadoCivil: string): boolean {
  return estadoCivil === 'Casado/a' || estadoCivil === 'Unión libre'
}

function calculateAge(birthDate: string | null): string {
  if (!birthDate) return ''
  const birth = new Date(birthDate)
  if (Number.isNaN(birth.getTime())) return ''
  const today = new Date()
  let age = today.getFullYear() - birth.getFullYear()
  const monthDiff = today.getMonth() - birth.getMonth()
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age -= 1
  }
  return age >= 0 && age < 130 ? String(age) : ''
}

export default function CreditRequestForm() {
  const membersQuery = useCreditWindowMembers()
  const configurationQuery = useConfiguration()
  const submitOfficialRequest = useSubmitOfficialCreditRequest()
  const [selectedMemberId, setSelectedMemberId] = useState('')
  const memberDetail = useMemberDetail(selectedMemberId || null)
  const prefilledMemberRef = useRef<string | null>(null)
  const prefilledCommitteeRef = useRef(false)
  const cedulaInputRef = useRef<HTMLInputElement | null>(null)
  const planillaInputRef = useRef<HTMLInputElement | null>(null)
  const [values, setValues] = useState<CreditRequestValues>(() => createInitialValues())
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submitSuccess, setSubmitSuccess] = useState('')
  const [cedulaFile, setCedulaFile] = useState<CreditDocumentUploadPayload | null>(null)
  const [planillaFile, setPlanillaFile] = useState<CreditDocumentUploadPayload | null>(null)
  const [documentError, setDocumentError] = useState('')

  function applyCommitteeConfiguration(current: CreditRequestValues): CreditRequestValues {
    const members = (configurationQuery.data?.comiteIntegrantes ?? [])
      .filter((member) => member.activo !== false)
      .sort((left, right) => (left.orden ?? 0) - (right.orden ?? 0))
    if (members.length === 0) return current
    const next: CreditRequestValues = { ...current }
    const slots = [1, 2, 3, 4] as const
    slots.forEach((slot, index) => {
      const member = members[index]
      if (!member) return
      const nameKey = `comite_${slot}_nombre` as const
      const cedulaKey = `comite_${slot}_cedula` as const
      const cargoKey = `comite_${slot}_cargo` as const
      if (!next[nameKey]) next[nameKey] = member.nombre ?? ''
      if (!next[cedulaKey]) next[cedulaKey] = member.cedula ?? ''
      if (!next[cargoKey]) next[cargoKey] = member.cargo ?? ''
    })
    return next
  }

  useEffect(() => {
    const members = (configurationQuery.data?.comiteIntegrantes ?? []).filter(
      (member) => member.activo !== false,
    )
    if (prefilledCommitteeRef.current || members.length === 0) return
    prefilledCommitteeRef.current = true
    setValues((current) => applyCommitteeConfiguration(current))
  }, [configurationQuery.data])

  useEffect(() => {
    const detail = memberDetail.data
    if (!detail) return
    if (prefilledMemberRef.current === detail.member.id) return
    prefilledMemberRef.current = detail.member.id

    const phone =
      detail.contacts.find((contact) => contact.kind === 'phone' || contact.kind === 'mobile')
        ?.value ?? ''
    const address = [
      detail.person.addressLine,
      detail.person.city,
      detail.person.province,
    ]
      .filter((part) => Boolean(part && part.trim()))
      .join(', ')

    setValues((current) => ({
      ...current,
      usuario_numero: detail.member.memberCode,
      solicitante_nombre: detail.person.name,
      solicitante_cedula: detail.person.identityNumber ?? '',
      solicitante_edad: calculateAge(detail.person.birthDate),
      solicitante_telefono: phone,
      solicitante_actividad: detail.person.occupation ?? '',
      solicitante_domicilio: address,
    }))
  }, [memberDetail.data])

  function update<K extends keyof CreditRequestValues>(
    field: K,
    value: CreditRequestValues[K],
  ) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  function updateSolicitanteEstadoCivil(value: string) {
    setValues((current) =>
      requiresSpouse(value)
        ? { ...current, solicitante_estado_civil: value }
        : {
            ...current,
            solicitante_estado_civil: value,
            solicitante_conyuge: '',
            solicitante_actividad_conyuge: '',
          },
    )
  }

  function updateGaranteEstadoCivil(value: string) {
    setValues((current) =>
      requiresSpouse(value)
        ? { ...current, garante_estado_civil: value }
        : {
            ...current,
            garante_estado_civil: value,
            garante_conyuge: '',
            garante_actividad_conyuge: '',
          },
    )
  }

  function updateDesembolso(value: CreditRequestValues['desembolso']) {
    setValues((current) =>
      value === 'transferencia'
        ? { ...current, desembolso: value }
        : {
            ...current,
            desembolso: value,
            institucion_financiera: '',
            tipo_cuenta: '',
            numero_cuenta: '',
          },
    )
  }

  function selectMember(memberId: string) {
    prefilledMemberRef.current = null
    setSelectedMemberId(memberId)
    setError('')
    setSuccess('')
    setSubmitError('')
    setSubmitSuccess('')
  }

  function clearPickedDocuments() {
    setCedulaFile(null)
    setPlanillaFile(null)
    setDocumentError('')
    if (cedulaInputRef.current) cedulaInputRef.current.value = ''
    if (planillaInputRef.current) planillaInputRef.current.value = ''
  }

  async function handlePickDocument(kind: 'cedula' | 'planilla', file: File | undefined) {
    setDocumentError('')
    const inputRef = kind === 'cedula' ? cedulaInputRef : planillaInputRef
    if (!file) {
      if (kind === 'cedula') setCedulaFile(null)
      else setPlanillaFile(null)
      return
    }
    try {
      const payload = await readCreditDocumentFile(file)
      if (kind === 'cedula') setCedulaFile(payload)
      else setPlanillaFile(payload)
    } catch (caught) {
      if (kind === 'cedula') setCedulaFile(null)
      else setPlanillaFile(null)
      if (inputRef.current) inputRef.current.value = ''
      setDocumentError(caught instanceof Error ? caught.message : 'No se pudo leer el documento.')
    }
  }

  function resetForm() {
    prefilledMemberRef.current = null
    setSelectedMemberId('')
    clearPickedDocuments()
    setValues((current) => ({
      ...createInitialValues(),
      usuario_numero: '',
      comite_1_nombre: current.comite_1_nombre,
      comite_1_cedula: current.comite_1_cedula,
      comite_1_cargo: current.comite_1_cargo,
      comite_2_nombre: current.comite_2_nombre,
      comite_2_cedula: current.comite_2_cedula,
      comite_2_cargo: current.comite_2_cargo,
      comite_3_nombre: current.comite_3_nombre,
      comite_3_cedula: current.comite_3_cedula,
      comite_3_cargo: current.comite_3_cargo,
      comite_4_nombre: current.comite_4_nombre,
      comite_4_cedula: current.comite_4_cedula,
      comite_4_cargo: current.comite_4_cargo,
    }))
    setError('')
    setSuccess('')
    setSubmitError('')
    setSubmitSuccess('')
  }

  function buildEffectiveValues(solicitudNumero: string): CreditRequestValues {
    return {
      ...values,
      solicitud_numero: solicitudNumero,
      solicitante_conyuge: requiresSpouse(values.solicitante_estado_civil)
        ? values.solicitante_conyuge
        : '',
      solicitante_actividad_conyuge: requiresSpouse(values.solicitante_estado_civil)
        ? values.solicitante_actividad_conyuge
        : '',
      garante_conyuge: requiresSpouse(values.garante_estado_civil)
        ? values.garante_conyuge
        : '',
      garante_actividad_conyuge: requiresSpouse(values.garante_estado_civil)
        ? values.garante_actividad_conyuge
        : '',
      institucion_financiera:
        values.desembolso === 'transferencia' ? values.institucion_financiera : '',
      tipo_cuenta: values.desembolso === 'transferencia' ? values.tipo_cuenta : '',
      numero_cuenta: values.desembolso === 'transferencia' ? values.numero_cuenta : '',
    }
  }

  function buildDescripcionPrenda(): string {
    const parts = [
      values.prenda_propietario.trim() ? `Propietario: ${values.prenda_propietario.trim()}` : '',
      values.prenda_artefacto.trim() ? `Artefacto: ${values.prenda_artefacto.trim()}` : '',
      values.prenda_marca.trim() ? `Marca: ${values.prenda_marca.trim()}` : '',
      values.prenda_modelo.trim() ? `Modelo: ${values.prenda_modelo.trim()}` : '',
      values.prenda_modelo_2.trim() ? `Modelo 2: ${values.prenda_modelo_2.trim()}` : '',
      values.prenda_serie.trim() ? `Serie: ${values.prenda_serie.trim()}` : '',
      values.prenda_valor.trim() ? `Valor: $${values.prenda_valor.trim()}` : '',
    ].filter(Boolean)
    return parts.join('; ')
  }

  async function handleGenerate() {
    setError('')
    setSuccess('')
    setGenerating(true)
    const solicitudCandidate = getNextSolicitudCandidate()
    const effectiveValues = buildEffectiveValues(solicitudCandidate.code)
    try {
      const bytes = await generateCreditRequestPdf(effectiveValues)
      commitSolicitudSequence(solicitudCandidate.year, solicitudCandidate.sequence)
      setValues((current) => ({
        ...current,
        solicitud_numero: solicitudCandidate.code,
      }))
      const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      const fileName = creditRequestPdfFileName(effectiveValues)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = fileName
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
      setSuccess(`Documento generado: ${fileName} · PDF A4 de 2 páginas.`)
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'No se pudo generar el documento PDF.',
      )
    } finally {
      setGenerating(false)
    }
  }

  async function handleSubmitToCommittee() {
    setSubmitError('')
    setSubmitSuccess('')
    if (!selectedMemberId) {
      setSubmitError('Selecciona un socio registrado para enviar la solicitud a la Mesa de Crédito.')
      return
    }
    const amount = values.monto_solicitado.trim()
    if (!/^\d+(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) {
      setSubmitError('Ingresa un monto solicitado válido (mayor a cero, hasta dos decimales).')
      return
    }
    const termDigits = values.plazo.trim().match(/^\d+/)?.[0] ?? ''
    const termMonths = Number(termDigits)
    if (!Number.isInteger(termMonths) || termMonths < 1) {
      setSubmitError('Ingresa el plazo en meses (número entero, ej. 12).')
      return
    }
    const modalidadPago =
      values.forma_pago_prestamo === 'intereses_mensuales'
        ? 'SOLO_INTERES'
        : values.forma_pago_prestamo === 'capital_mas_interes'
          ? 'CAPITAL_MAS_INTERES'
          : null
    if (!modalidadPago) {
      setSubmitError('Selecciona la forma de pago del préstamo en la sección 3.')
      return
    }
    const purpose = values.destino_credito.trim()
    if (purpose.length < 3) {
      setSubmitError('Describe el destino del crédito en la sección 2.')
      return
    }
    if (!cedulaFile) {
      setSubmitError(
        'Adjunta la Copia de cédula actualizada para esta solicitud. Cada nueva solicitud exige una carga renovada.',
      )
      return
    }
    if (!planillaFile) {
      setSubmitError(
        'Adjunta la Planilla de luz actualizada para esta solicitud. Cada nueva solicitud exige una carga renovada.',
      )
      return
    }

    setSubmitting(true)
    try {
      const solicitudCandidate = getNextSolicitudCandidate()
      const effectiveValues = buildEffectiveValues(solicitudCandidate.code)
      const bytes = await generateCreditRequestPdf(effectiveValues)
      const pdfBlob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' })
      const contentBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result ?? ''))
        reader.onerror = () => reject(new Error('No se pudo preparar el PDF de la solicitud.'))
        reader.readAsDataURL(pdfBlob)
      })

      const response = await submitOfficialRequest.mutateAsync({
        memberId: selectedMemberId,
        tipoCredito: values.tipo_credito || undefined,
        amount,
        termMonths,
        modalidadPago,
        purpose,
        descripcionPrenda: buildDescripcionPrenda() || undefined,
        cedula: cedulaFile,
        planillaLuz: planillaFile,
        solicitudCredito: {
          fileName: creditRequestPdfFileName(effectiveValues),
          contentType: 'application/pdf',
          contentBase64,
        },
      })
      commitSolicitudSequence(solicitudCandidate.year, solicitudCandidate.sequence)
      setValues((current) => ({
        ...current,
        solicitud_numero: solicitudCandidate.code,
      }))
      clearPickedDocuments()
      const saved = response.data
      setSubmitSuccess(
        `Solicitud ${saved.applicationCode} guardada y enviada a la Mesa de Crédito (${statusLabel(saved.status)}). ` +
          `Se adjuntaron la cédula y la planilla de luz renovadas de esta solicitud. ` +
          `Dictamen: ${saved.viability.viable ? 'Viable' : 'No viable'} · Tasa aplicada: ${saved.tasaInteresVigente}% mensual.`,
      )
    } catch (caught) {
      setSubmitError(getErrorMessage(caught))
    } finally {
      setSubmitting(false)
    }
  }

  const members = membersQuery.data ?? []
  const isTransfer = values.desembolso === 'transferencia'
  const solicitanteRequiresSpouse = requiresSpouse(values.solicitante_estado_civil)
  const garanteRequiresSpouse = requiresSpouse(values.garante_estado_civil)

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3 p-4 sm:p-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--accent)] text-[var(--primary-soft)]">
              <FileText size={17} />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[var(--foreground)]">
                Solicitud de Crédito de la Caja de Ahorro Innovación del Agro
              </h2>
              <p className="mt-1 max-w-3xl text-xs leading-relaxed text-[var(--muted-foreground)]">
                Complete las 6 secciones de la plantilla oficial. Al seleccionar un socio se
                precargan sus datos disponibles y puede editarlos antes de generar el documento PDF
                A4 de 2 páginas o guardar y enviar la solicitud a la Mesa de Crédito.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" icon={<RotateCcw size={15} />} onClick={resetForm}>
              Limpiar formulario
            </Button>
            <Button
              variant="secondary"
              icon={<Send size={15} />}
              loading={submitting}
              onClick={() => void handleSubmitToCommittee()}
            >
              Guardar y enviar a Mesa de Crédito
            </Button>
            <Button
              icon={<Download size={15} />}
              loading={generating}
              onClick={() => void handleGenerate()}
            >
              Generar documento
            </Button>
          </div>
        </div>
      </Card>

      {error ? <Alert tone="error">{error}</Alert> : null}
      {success ? <Alert tone="success">{success}</Alert> : null}
      {submitError ? <Alert tone="error">{submitError}</Alert> : null}
      {submitSuccess ? <Alert tone="success">{submitSuccess}</Alert> : null}

      <SectionCard
        title="Documentos obligatorios · Renovación por solicitud"
        description="Cada nueva solicitud exige archivos actualizados de Cédula y Planilla de luz, ligados únicamente a esta solicitud. No se reutilizan archivos de solicitudes anteriores."
        icon={<Upload size={16} />}
      >
        {documentError ? (
          <div className="mb-3">
            <Alert tone="error">{documentError}</Alert>
          </div>
        ) : null}
        <FormGrid>
          <Field
            label="Copia de cédula (nueva o actualizada)"
            required
            htmlFor="credito_doc_cedula"
            hint="PDF, JPG, PNG o WEBP hasta 3 MB. Se adjunta como documento nuevo de esta solicitud."
          >
            <input
              ref={cedulaInputRef}
              id="credito_doc_cedula"
              type="file"
              accept=".pdf,application/pdf,image/jpeg,image/png,image/webp"
              className="block w-full rounded-lg border border-[var(--input)] bg-white px-3 py-2 text-xs text-slate-900"
              onChange={(event) => void handlePickDocument('cedula', event.target.files?.[0])}
            />
          </Field>
          <Field
            label="Planilla de luz (nueva o actualizada)"
            required
            htmlFor="credito_doc_planilla"
            hint="PDF, JPG, PNG o WEBP hasta 3 MB. Se adjunta como documento nuevo de esta solicitud."
          >
            <input
              ref={planillaInputRef}
              id="credito_doc_planilla"
              type="file"
              accept=".pdf,application/pdf,image/jpeg,image/png,image/webp"
              className="block w-full rounded-lg border border-[var(--input)] bg-white px-3 py-2 text-xs text-slate-900"
              onChange={(event) => void handlePickDocument('planilla', event.target.files?.[0])}
            />
          </Field>
        </FormGrid>
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge tone={cedulaFile ? 'green' : 'amber'}>
            {cedulaFile ? `Cédula: ${cedulaFile.fileName}` : 'Cédula pendiente'}
          </Badge>
          <Badge tone={planillaFile ? 'green' : 'amber'}>
            {planillaFile ? `Planilla: ${planillaFile.fileName}` : 'Planilla de luz pendiente'}
          </Badge>
        </div>
      </SectionCard>

      <SectionCard
        title="Encabezado de la solicitud"
        description="Datos de registro, tipo de crédito y fecha. También puede vincular un socio existente para precargar la sección 1."
        icon={<ClipboardList size={16} />}
      >
        <FormGrid>
          <Field
            label="Socio registrado (opcional)"
            htmlFor="socio_registrado"
            hint={
              memberDetail.isPending && selectedMemberId
                ? 'Cargando datos del socio…'
                : 'Al seleccionarlo se completan nombre, cédula, edad, teléfono, actividad y domicilio del solicitante.'
            }
            className="sm:col-span-2"
          >
            <Select
              id="socio_registrado"
              name="socio_registrado"
              value={selectedMemberId}
              onChange={(event) => selectMember(event.target.value)}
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
          <Field label="Usuario No" htmlFor="usuario_numero">
            <Input
              id="usuario_numero"
              name="usuario_numero"
              value={values.usuario_numero}
              onChange={(event) => update('usuario_numero', event.target.value)}
            />
          </Field>
          <Field
            label="Solicitud No"
            htmlFor="solicitud_numero"
            hint="Se genera automáticamente con el correlativo anual (SOL-AAAA-####)."
          >
            <Input
              id="solicitud_numero"
              name="solicitud_numero"
              value={values.solicitud_numero}
              readOnly
              aria-readonly="true"
              className="cursor-default bg-[var(--muted)] font-mono font-semibold"
            />
          </Field>
          <Field label="Tipo de crédito" htmlFor="tipo_credito">
            <Select
              id="tipo_credito"
              name="tipo_credito"
              value={values.tipo_credito}
              onChange={(event) => update('tipo_credito', event.target.value)}
            >
              <option value="">Selecciona…</option>
              {TIPO_CREDITO_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Fecha" htmlFor="fecha">
            <Input
              id="fecha"
              name="fecha"
              type="date"
              value={values.fecha}
              onChange={(event) => update('fecha', event.target.value)}
            />
          </Field>
        </FormGrid>
        {membersQuery.isError ? (
          <Alert tone="warning" title="No se pudo cargar la lista de socios">
            {getErrorMessage(membersQuery.error)}
          </Alert>
        ) : null}
      </SectionCard>

      {selectedMemberId && memberDetail.isPending ? (
        <Card>
          <LoadingState label="Cargando datos del socio para el dictamen de viabilidad…" />
        </Card>
      ) : null}
      {selectedMemberId && memberDetail.isError ? (
        <Alert tone="error" title="No se pudieron cargar los datos del socio">
          {getErrorMessage(memberDetail.error)}
        </Alert>
      ) : null}
      {selectedMemberId && memberDetail.data ? (
        <MemberViabilityCard detail={memberDetail.data} />
      ) : null}

      <SectionCard
        title="1. Datos del solicitante"
        description="Información personal y de contacto del socio solicitante."
        icon={<UserRound size={16} />}
      >
        <FormGrid>
          <TextInput
            label="Nombres y apellidos"
            name="solicitante_nombre"
            value={values.solicitante_nombre}
            onChange={(value) => update('solicitante_nombre', value)}
            className="sm:col-span-2"
          />
          <TextInput
            label="Cédula"
            name="solicitante_cedula"
            value={values.solicitante_cedula}
            onChange={(value) => update('solicitante_cedula', value)}
          />
          <TextInput
            label="Edad"
            name="solicitante_edad"
            value={values.solicitante_edad}
            onChange={(value) => update('solicitante_edad', value)}
          />
          <SelectInput
            label="Estado civil"
            name="solicitante_estado_civil"
            value={values.solicitante_estado_civil}
            onChange={updateSolicitanteEstadoCivil}
            options={ESTADO_CIVIL_OPTIONS}
          />
          <TextInput
            label="N° de hijos"
            name="solicitante_hijos"
            value={values.solicitante_hijos}
            onChange={(value) => update('solicitante_hijos', value)}
          />
          <TextInput
            label="Teléfono"
            name="solicitante_telefono"
            value={values.solicitante_telefono}
            onChange={(value) => update('solicitante_telefono', value)}
          />
          <TextInput
            label="Actividad / ocupación"
            name="solicitante_actividad"
            value={values.solicitante_actividad}
            onChange={(value) => update('solicitante_actividad', value)}
          />
          {solicitanteRequiresSpouse ? (
            <>
              <TextInput
                label="Nombre del esposo/a"
                name="solicitante_conyuge"
                value={values.solicitante_conyuge}
                onChange={(value) => update('solicitante_conyuge', value)}
              />
              <TextInput
                label="Actividad del esposo/a"
                name="solicitante_actividad_conyuge"
                value={values.solicitante_actividad_conyuge}
                onChange={(value) => update('solicitante_actividad_conyuge', value)}
              />
            </>
          ) : null}
          <TextInput
            label="Domicilio"
            name="solicitante_domicilio"
            value={values.solicitante_domicilio}
            onChange={(value) => update('solicitante_domicilio', value)}
            className="sm:col-span-2"
          />
        </FormGrid>
      </SectionCard>

      <SectionCard
        title="2. Datos del crédito"
        description="Monto, plazo, destino y datos bancarios cuando el desembolso es por transferencia."
        icon={<CreditCard size={16} />}
      >
        <FormGrid>
          <TextInput
            label="Monto solicitado ($)"
            name="monto_solicitado"
            value={values.monto_solicitado}
            onChange={(value) => update('monto_solicitado', value)}
            placeholder="0.00"
          />
          <TextInput
            label="Plazo"
            name="plazo"
            value={values.plazo}
            onChange={(value) => update('plazo', value)}
            placeholder="Ej. 12 meses"
          />
          <Field label="Forma de desembolso" className="sm:col-span-2">
            <RadioGroup
              name="desembolso"
              value={values.desembolso}
              onChange={(value) =>
                updateDesembolso(value as CreditRequestValues['desembolso'])
              }
              options={[
                { value: 'efectivo', label: 'Efectivo' },
                { value: 'transferencia', label: 'Transferencia' },
              ]}
            />
          </Field>
          <TextInput
            label="Destino del crédito"
            name="destino_credito"
            value={values.destino_credito}
            onChange={(value) => update('destino_credito', value)}
            className="sm:col-span-2"
          />
        </FormGrid>

        {isTransfer ? (
          <div className="mt-4 rounded-xl border border-[var(--primary)] bg-[#f2f9f5] p-4 ring-2 ring-[rgba(45,106,79,0.14)] transition-colors">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Building2 size={15} className="text-[var(--primary)]" />
              <p className="text-xs font-semibold text-[var(--foreground)]">
                Datos bancarios para transferencia
              </p>
              <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--primary)]">
                Habilitado para transferencia
              </span>
            </div>
            <FormGrid cols={3}>
              <TextInput
                label="Nombre de institución financiera"
                name="institucion_financiera"
                value={values.institucion_financiera}
                onChange={(value) => update('institucion_financiera', value)}
              />
              <Field label="Tipo de cuenta">
                <RadioGroup
                  name="tipo_cuenta"
                  value={values.tipo_cuenta}
                  onChange={(value) =>
                    update('tipo_cuenta', value as CreditRequestValues['tipo_cuenta'])
                  }
                  options={[
                    { value: 'ahorro', label: 'Ahorro' },
                    { value: 'corriente', label: 'Corriente' },
                  ]}
                />
              </Field>
              <TextInput
                label="No. de cuenta"
                name="numero_cuenta"
                value={values.numero_cuenta}
                onChange={(value) => update('numero_cuenta', value)}
              />
            </FormGrid>
          </div>
        ) : null}
      </SectionCard>

      <SectionCard
        title="3. Forma de pago"
        description="Modalidad de pago pactada para el préstamo."
        icon={<Wallet size={16} />}
      >
        <Field label="Forma de pago del préstamo">
          <RadioGroup
            name="forma_pago_prestamo"
            value={values.forma_pago_prestamo}
            onChange={(value) =>
              update('forma_pago_prestamo', value as CreditRequestValues['forma_pago_prestamo'])
            }
            options={[
              { value: 'intereses_mensuales', label: 'Intereses mensuales' },
              { value: 'capital_mas_interes', label: 'Capital + intereses' },
            ]}
          />
        </Field>
      </SectionCard>

      <SectionCard
        title="4. Datos del garante"
        description="Información personal y de contacto de la persona garante."
        icon={<ShieldCheck size={16} />}
      >
        <FormGrid>
          <TextInput
            label="Nombres y apellidos"
            name="garante_nombre"
            value={values.garante_nombre}
            onChange={(value) => update('garante_nombre', value)}
            className="sm:col-span-2"
          />
          <TextInput
            label="Cédula"
            name="garante_cedula"
            value={values.garante_cedula}
            onChange={(value) => update('garante_cedula', value)}
          />
          <TextInput
            label="Edad"
            name="garante_edad"
            value={values.garante_edad}
            onChange={(value) => update('garante_edad', value)}
          />
          <SelectInput
            label="Estado civil"
            name="garante_estado_civil"
            value={values.garante_estado_civil}
            onChange={updateGaranteEstadoCivil}
            options={ESTADO_CIVIL_OPTIONS}
          />
          <TextInput
            label="N° de hijos"
            name="garante_hijos"
            value={values.garante_hijos}
            onChange={(value) => update('garante_hijos', value)}
          />
          <TextInput
            label="Teléfono"
            name="garante_telefono"
            value={values.garante_telefono}
            onChange={(value) => update('garante_telefono', value)}
          />
          <TextInput
            label="Actividad / ocupación"
            name="garante_actividad"
            value={values.garante_actividad}
            onChange={(value) => update('garante_actividad', value)}
          />
          {garanteRequiresSpouse ? (
            <>
              <TextInput
                label="Nombre del esposo/a"
                name="garante_conyuge"
                value={values.garante_conyuge}
                onChange={(value) => update('garante_conyuge', value)}
              />
              <TextInput
                label="Actividad del esposo/a"
                name="garante_actividad_conyuge"
                value={values.garante_actividad_conyuge}
                onChange={(value) => update('garante_actividad_conyuge', value)}
              />
            </>
          ) : null}
          <TextInput
            label="Domicilio"
            name="garante_domicilio"
            value={values.garante_domicilio}
            onChange={(value) => update('garante_domicilio', value)}
            className="sm:col-span-2"
          />
        </FormGrid>
      </SectionCard>

      <SectionCard
        title="5. Datos de prenda en garantía"
        description="Descripción de la prenda o garantía ofrecida y observaciones generales de la solicitud."
        icon={<Package size={16} />}
      >
        <FormGrid>
          <TextInput
            label="Propietario"
            name="prenda_propietario"
            value={values.prenda_propietario}
            onChange={(value) => update('prenda_propietario', value)}
            className="sm:col-span-2"
          />
          <TextInput
            label="Artefacto"
            name="prenda_artefacto"
            value={values.prenda_artefacto}
            onChange={(value) => update('prenda_artefacto', value)}
          />
          <TextInput
            label="Marca"
            name="prenda_marca"
            value={values.prenda_marca}
            onChange={(value) => update('prenda_marca', value)}
          />

          <TextInput
            label="Serie"
            name="prenda_serie"
            value={values.prenda_serie}
            onChange={(value) => update('prenda_serie', value)}
          />
          <TextInput
            label="Valor ($)"
            name="prenda_valor"
            value={values.prenda_valor}
            onChange={(value) => update('prenda_valor', value)}
          />
          <TextInput
            label="Modelo"
            name="prenda_modelo"
            value={values.prenda_modelo}
            onChange={(value) => update('prenda_modelo', value)}
          />
          <TextInput
            label="Modelo 2"
            name="prenda_modelo_2"
            value={values.prenda_modelo_2}
            onChange={(value) => update('prenda_modelo_2', value)}
          />
        </FormGrid>
        <div className="mt-4">
          <Field
            label="Observaciones"
            htmlFor="observaciones"
            hint="Observaciones generales de la solicitud. Se imprimen en la parte superior de la página 2 del PDF."
          >
            <Textarea
              id="observaciones"
              name="observaciones"
              rows={3}
              className="min-h-[96px]"
              value={values.observaciones}
              onChange={(event) => update('observaciones', event.target.value)}
            />
          </Field>
        </div>
      </SectionCard>

      <SectionCard
        title="6. Observación y Comité de Crédito"
        description="Observación del Comité de Crédito y datos de los integrantes con su cargo (se imprimen en el bloque de firmas del PDF oficial)."
        icon={<Users size={16} />}
      >
        <FormGrid>
          <Field label="Observación" htmlFor="comite_observacion" className="sm:col-span-2">
            <Textarea
              id="comite_observacion"
              name="comite_observacion"
              rows={3}
              value={values.comite_observacion}
              onChange={(event) => update('comite_observacion', event.target.value)}
            />
          </Field>
        </FormGrid>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {([1, 2, 3, 4] as const).map((index) => {
            const nameKey = `comite_${index}_nombre` as const
            const cedulaKey = `comite_${index}_cedula` as const
            const cargoKey = `comite_${index}_cargo` as const
            return (
              <div
                key={index}
                className="space-y-3 rounded-xl border border-[var(--border)] bg-[#fafbfa] p-3.5"
              >
                <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">
                  Integrante {index} del Comité
                </p>
                <FormGrid>
                  <TextInput
                    label="Nombres y apellidos"
                    name={nameKey}
                    value={values[nameKey]}
                    onChange={(value) => update(nameKey, value)}
                    className="sm:col-span-2"
                  />
                  <TextInput
                    label="Cédula"
                    name={cedulaKey}
                    value={values[cedulaKey]}
                    onChange={(value) => update(cedulaKey, value)}
                  />
                  <TextInput
                    label="Cargo"
                    name={cargoKey}
                    value={values[cargoKey]}
                    onChange={(value) => update(cargoKey, value)}
                    placeholder="Ej. Presidente del Comité"
                  />
                </FormGrid>
              </div>
            )
          })}
        </div>
      </SectionCard>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
          <p className="max-w-xl text-xs leading-relaxed text-[var(--muted-foreground)]">
            <strong className="text-[var(--foreground)]">Generar documento</strong> descarga el PDF
            real de 2 páginas A4 con la plantilla oficial de la Caja de Ahorro Innovación del Agro.{' '}
            <strong className="text-[var(--foreground)]">Guardar y enviar a Mesa de Crédito</strong>{' '}
            registra la solicitud en el sistema para su dictamen y aprobación.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" icon={<RotateCcw size={15} />} onClick={resetForm}>
              Limpiar formulario
            </Button>
            <Button
              variant="secondary"
              icon={<Send size={15} />}
              loading={submitting}
              onClick={() => void handleSubmitToCommittee()}
            >
              Guardar y enviar a Mesa de Crédito
            </Button>
            <Button
              icon={<Download size={15} />}
              loading={generating}
              onClick={() => void handleGenerate()}
            >
              Generar documento
            </Button>
          </div>
        </div>
      </Card>
    </div>
  )
}

const MIN_MEMBERSHIP_MONTHS = 3

function fullMonthsSince(joinedOn: string, reference = new Date()): number | null {
  const [year, month, day] = dateOnly(joinedOn).split('-').map(Number)
  if (!year || !month || !day) return null

  let months = (reference.getUTCFullYear() - year) * 12 + (reference.getUTCMonth() + 1 - month)
  if (reference.getUTCDate() < day) months -= 1
  return Math.max(months, 0)
}

type MemberViability = {
  viable: boolean
  reasons: string[]
  memberStatus: string
  joinedOn: string
  monthsAsMember: number
  minMembershipMonths: number
  savingsTotal: string
  hasSavings: boolean
  paidDues: string
  expectedDues: string
  pendingDues: number
  overdueDues: number
  activeLoans: number
  activeOrApprovedLoans: number
  overdueLoans: number
  overdueInstallments: number
}

function evaluateMemberViability(detail: MemberDetail): MemberViability {
  const minMembershipMonths = MIN_MEMBERSHIP_MONTHS
  const savings = detail.financial.savings
  const loans = detail.financial.loans
  const monthsFromJoinedOn = fullMonthsSince(detail.member.joinedOn)
  const monthsAsMember = monthsFromJoinedOn ?? detail.membership.monthsAsMember
  const savingsTotal = savings.balances.total
  const savingsNumber = Number(savingsTotal)
  const hasSavings = Number.isFinite(savingsNumber) && savingsNumber > 0
  const reasons: string[] = []

  if (detail.member.status !== 'active') {
    reasons.push(
      `Estado del socio: ${statusLabel(detail.member.status)}. Se requiere estado Activo para un crédito.`,
    )
  }
  if (monthsAsMember < minMembershipMonths) {
    reasons.push(
      `Antigüedad insuficiente: tiene ${monthsAsMember} ${monthsAsMember === 1 ? 'mes' : 'meses'}, se requieren ${minMembershipMonths} meses.`,
    )
  }
  if (!hasSavings) {
    reasons.push('No registra saldo de ahorro en la Caja.')
  }
  if (savings.overdueDues > 0) {
    reasons.push(
      `Registra ${savings.overdueDues} cuota(s) de aportación vencida(s) por ${money(savings.pendingAmount)}.`,
    )
  }
  if (loans.overdue > 0 || loans.overdueInstallments > 0) {
    reasons.push(
      `Registra ${loans.overdue} crédito(s) vencido(s)${loans.overdueInstallments > 0 ? ` y ${loans.overdueInstallments} cuota(s) vencida(s)` : ''}.`,
    )
  }

  return {
    viable: reasons.length === 0,
    reasons,
    memberStatus: detail.member.status,
    joinedOn: detail.member.joinedOn,
    monthsAsMember,
    minMembershipMonths,
    savingsTotal,
    hasSavings,
    paidDues: savings.paidDues,
    expectedDues: savings.expectedDues,
    pendingDues: savings.pendingDues,
    overdueDues: savings.overdueDues,
    activeLoans: loans.active,
    activeOrApprovedLoans: loans.activeOrApproved,
    overdueLoans: loans.overdue,
    overdueInstallments: loans.overdueInstallments,
  }
}

function MemberViabilityCard({ detail }: { detail: MemberDetail }) {
  const viability = evaluateMemberViability(detail)
  const { viable } = viability

  return (
    <Card
      className={cn(
        'border-2 shadow-sm',
        viable ? 'border-[#2f855a] bg-[#f0fdf4]' : 'border-[#c53030] bg-[#fef2f2]',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-black/10 px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={cn(
              'mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg',
              viable ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#fee2e2] text-[#b91c1c]',
            )}
          >
            {viable ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-slate-950">Dictamen de viabilidad del socio</h2>
              <Badge
                tone={viable ? 'green' : 'red'}
                className="px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide"
              >
                {viable ? 'Viable' : 'No viable'}
              </Badge>
            </div>
            <p className="mt-1 text-xs font-medium text-slate-700">
              {detail.member.memberCode} · {detail.person.name}
            </p>
          </div>
        </div>
        <p className="text-[10.5px] font-medium text-slate-600">
          Datos reales del expediente del socio
        </p>
      </div>

      <div className="space-y-3 p-4 sm:p-5">
        <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3 lg:grid-cols-6">
          <ViabilityTile
            label="Estado del socio"
            value={statusLabel(viability.memberStatus)}
            ok={viability.memberStatus === 'active'}
          />
          <ViabilityTile
            label="Antigüedad en la Caja"
            value={`${number(viability.monthsAsMember)} / ${number(viability.minMembershipMonths)} meses`}
            ok={viability.monthsAsMember >= viability.minMembershipMonths}
            hint={`Ingreso: ${dateOnly(viability.joinedOn)} · Mínimo: ${number(viability.minMembershipMonths)} meses`}
          />
          <ViabilityTile
            label="Total de ahorro"
            value={money(viability.savingsTotal)}
            ok={viability.hasSavings}
            hint="Certificados + ahorro + fondo voluntario"
          />
          <ViabilityTile
            label="Aportes pagados"
            value={`${money(viability.paidDues)} / ${money(viability.expectedDues)}`}
            ok={viability.overdueDues === 0}
            hint={`Pendientes: ${number(viability.pendingDues)} · Vencidas: ${number(viability.overdueDues)}`}
          />
          <ViabilityTile
            label="Créditos activos"
            value={number(viability.activeLoans)}
            ok
            hint={`Activos o aprobados: ${number(viability.activeOrApprovedLoans)}`}
          />
          <ViabilityTile
            label="Créditos vencidos"
            value={number(viability.overdueLoans)}
            ok={viability.overdueLoans === 0 && viability.overdueInstallments === 0}
            hint={
              viability.overdueInstallments > 0
                ? `${number(viability.overdueInstallments)} cuota(s) vencida(s)`
                : 'Sin mora registrada'
            }
          />
        </div>

        {viability.reasons.length > 0 ? (
          <div className="rounded-lg border border-[#c53030] bg-white p-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#8b1e1e]">
              Motivos por los que el socio no es viable
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs font-medium text-slate-950">
              {viability.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="rounded-lg border border-[#2f855a] bg-white px-3 py-2 text-xs font-semibold text-[#14532d]">
            El socio es viable: está activo, cumple la antigüedad mínima, registra ahorro, sus
            aportaciones están al día y no tiene créditos vencidos.
          </p>
        )}
      </div>
    </Card>
  )
}

function ViabilityTile({
  label,
  value,
  ok,
  hint,
}: {
  label: string
  value: string
  ok: boolean
  hint?: string
}) {
  return (
    <div
      className={cn(
        'rounded-lg border bg-white p-3',
        ok ? 'border-[#9fd3b5]' : 'border-[#e7a3a0]',
      )}
    >
      <p className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-600">{label}</p>
      <p className="mt-1 flex items-center gap-1.5 text-sm font-bold tabular-nums text-slate-950">
        {ok ? (
          <CheckCircle2 size={13} className="shrink-0 text-[#166534]" aria-hidden="true" />
        ) : (
          <AlertTriangle size={13} className="shrink-0 text-[#b91c1c]" aria-hidden="true" />
        )}
        <span>{value}</span>
      </p>
      {hint ? <p className="mt-0.5 text-[10.5px] font-medium text-slate-600">{hint}</p> : null}
    </div>
  )
}

function SectionCard({
  title,
  description,
  icon,
  children,
}: {
  title: string
  description?: string
  icon?: ReactNode
  children: ReactNode
}) {
  return (
    <Card>
      <CardHeader title={title} description={description} icon={icon} />
      <div className="p-4 sm:p-5">{children}</div>
    </Card>
  )
}

function TextInput({
  label,
  name,
  value,
  onChange,
  placeholder,
  type = 'text',
  className,
}: {
  label: string
  name: keyof CreditRequestValues
  value: string
  onChange: (value: string) => void
  placeholder?: string
  type?: string
  className?: string
}) {
  return (
    <Field label={label} htmlFor={name} className={className}>
      <Input
        id={name}
        name={name}
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  )
}

function SelectInput({
  label,
  name,
  value,
  onChange,
  options,
  placeholder = 'Selecciona…',
  className,
}: {
  label: string
  name: keyof CreditRequestValues
  value: string
  onChange: (value: string) => void
  options: readonly string[]
  placeholder?: string
  className?: string
}) {
  return (
    <Field label={label} htmlFor={name} className={className}>
      <Select
        id={name}
        name={name}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </Select>
    </Field>
  )
}

function RadioGroup({
  name,
  value,
  onChange,
  options,
}: {
  name: string
  value: string
  onChange: (value: string) => void
  options: Array<{ value: string; label: string }>
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => {
        const checked = value === option.value
        return (
          <label
            key={option.value}
            className={cn(
              'inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-[13px] font-medium transition-colors',
              checked
                ? 'border-[var(--primary)] bg-[var(--accent)] text-[var(--primary)]'
                : 'border-[var(--border)] bg-white text-[var(--foreground)] hover:bg-[var(--muted)]',
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={checked}
              onChange={() => onChange(option.value)}
              className="h-4 w-4 accent-[var(--primary)]"
            />
            {option.label}
          </label>
        )
      })}
    </div>
  )
}
