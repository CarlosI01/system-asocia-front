import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Upload,
} from 'lucide-react'
import { Alert, Badge, Button, Field } from '@/components/ui'
import { creditApi, type CreditApplicationDetail, type CreditSignedDocument } from '@/features/credit/api'
import { useUploadSignedDocument } from '@/features/credit/hooks'
import {
  creditRequestPdfFileName,
  generateCreditRequestPdf,
  type CreditRequestValues,
} from '@/features/credit/creditRequestPdf'
import type { CommitteeMember } from '@/features/configuration/api'
import { dateTime } from '@/lib/format'
import { getErrorMessage } from '@/lib/forms'

const EMPTY_VALUES: CreditRequestValues = {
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
  desembolso: '',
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

export function buildApplicationPdfValues(
  application: CreditApplicationDetail,
  committeeMembers: CommitteeMember[] = [],
): CreditRequestValues {
  const committeeDecision =
    application.decisions.find(
      (decision) => decision.stage === 'comite' || decision.stage === 'committee',
    ) ?? null
  const submitted = application.submittedAt ?? application.createdAt
  const fecha = typeof submitted === 'string' ? submitted.slice(0, 10) : ''

  const members: CommitteeMember[] =
    committeeMembers.length > 0
      ? committeeMembers
      : committeeDecision?.actorName
        ? [
            {
              nombre: committeeDecision.actorName,
              cedula: '',
              cargo: 'Comité de Crédito',
            },
          ]
        : []

  const values: CreditRequestValues = {
    ...EMPTY_VALUES,
    usuario_numero: application.member.memberCode,
    solicitud_numero: application.applicationCode,
    tipo_credito: application.product.name,
    fecha,
    solicitante_nombre: application.member.name,
    solicitante_telefono: application.memberPhone ?? '',
    monto_solicitado: application.recommendedAmount ?? application.amountRequested,
    plazo: `${application.termMonths} meses`,
    destino_credito: application.purpose,
    forma_pago_prestamo:
      application.modalidadPago === 'SOLO_INTERES'
        ? 'intereses_mensuales'
        : application.modalidadPago === 'CAPITAL_MAS_INTERES'
          ? 'capital_mas_interes'
          : '',
    observaciones: application.publicObservations ?? '',
    comite_observacion: committeeDecision?.reason ?? '',
  }

  const slots = [1, 2, 3, 4] as const
  slots.forEach((slot, index) => {
    const member = members[index]
    if (!member) return
    values[`comite_${slot}_nombre`] = member.nombre
    values[`comite_${slot}_cedula`] = member.cedula
    values[`comite_${slot}_cargo`] = member.cargo
  })

  return values
}

export async function downloadApplicationPdf(
  application: CreditApplicationDetail,
  committeeMembers: CommitteeMember[] = [],
): Promise<string> {
  const values = buildApplicationPdfValues(application, committeeMembers)
  const bytes = await generateCreditRequestPdf(values)
  const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const fileName = creditRequestPdfFileName(values)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return fileName
}

type PickedFile = {
  fileName: string
  contentType: string
  contentBase64: string
}

const MAX_SIGNED_FILE_BYTES = 5 * 1024 * 1024
const ALLOWED_SIGNED_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
])

export function SignedDocumentPanel({
  applicationId,
  status,
  signedDocument,
  allowUpload = false,
  onUploaded,
}: {
  applicationId: string
  status: string
  signedDocument?: CreditSignedDocument | null
  allowUpload?: boolean
  onUploaded?: () => void
}) {
  const upload = useUploadSignedDocument()
  const inputRef = useRef<HTMLInputElement | null>(null)
  const previewUrlRef = useRef<string | null>(null)
  const [file, setFile] = useState<PickedFile | null>(null)
  const [fileError, setFileError] = useState('')
  const [feedback, setFeedback] = useState('')
  const [actionError, setActionError] = useState('')
  const [loadingPreview, setLoadingPreview] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [previewType, setPreviewType] = useState('')

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    }
  }, [])

  function clearPreview() {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = null
    }
    setPreviewUrl(null)
    setPreviewType('')
  }

  async function handlePreview() {
    setActionError('')
    setLoadingPreview(true)
    try {
      const { blob, contentType } = await creditApi.signedDocumentFile(applicationId, true)
      clearPreview()
      const url = URL.createObjectURL(blob)
      previewUrlRef.current = url
      setPreviewUrl(url)
      setPreviewType(contentType)
    } catch (error) {
      setActionError(getErrorMessage(error))
    } finally {
      setLoadingPreview(false)
    }
  }

  async function handleDownload() {
    setActionError('')
    setDownloading(true)
    try {
      const { blob } = await creditApi.signedDocumentFile(applicationId, false)
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download =
        signedDocument?.fileName?.trim() ||
        `Solicitud_firmada_${applicationId.slice(0, 8)}.pdf`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (error) {
      setActionError(getErrorMessage(error))
    } finally {
      setDownloading(false)
    }
  }

  function handleFile(selected: File | undefined) {
    setFileError('')
    setFeedback('')
    if (!selected) {
      setFile(null)
      return
    }
    if (selected.size > MAX_SIGNED_FILE_BYTES) {
      setFile(null)
      setFileError('El archivo supera el límite de 5 MB. Comprime el PDF o la imagen e inténtalo de nuevo.')
      return
    }
    if (!ALLOWED_SIGNED_TYPES.has(selected.type)) {
      setFile(null)
      setFileError('Formato no permitido. Sube un PDF, JPG, PNG o WEBP firmado.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setFile({
        fileName: selected.name,
        contentType: selected.type,
        contentBase64: String(reader.result ?? ''),
      })
    }
    reader.onerror = () => {
      setFile(null)
      setFileError('No se pudo leer el archivo seleccionado.')
    }
    reader.readAsDataURL(selected)
  }

  async function handleUpload() {
    setFileError('')
    setFeedback('')
    setActionError('')
    if (!file) {
      setFileError('Selecciona el documento firmado en PDF o imagen antes de enviar.')
      return
    }
    try {
      await upload.mutateAsync({
        applicationId,
        input: {
          fileName: file.fileName,
          contentType: file.contentType,
          contentBase64: file.contentBase64,
        },
      })
      setFile(null)
      if (inputRef.current) inputRef.current.value = ''
      setFeedback(
        status === 'pendiente_firma'
          ? 'Documento firmado subido correctamente. La solicitud fue enviada a Gerencia (EN_REVISION_GERENCIA).'
          : 'Documento firmado actualizado correctamente.',
      )
      onUploaded?.()
    } catch (error) {
      setFileError(getErrorMessage(error))
    }
  }

  const isPdf = previewType.includes('pdf')

  return (
    <div className="rounded-xl border border-[var(--border)] bg-white p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--accent)] text-[var(--primary)]">
            <FileText size={15} />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-700">
              Documento firmado · Comité, Garante y Responsable (Socio)
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
              {signedDocument
                ? 'Archivo firmado adjunto a la solicitud. Gerencia debe revisarlo antes de su dictamen.'
                : 'Aún no se ha subido el documento firmado. Sin este archivo no se puede enviar la solicitud a Gerencia.'}
            </p>
          </div>
        </div>
        <Badge tone={signedDocument ? 'green' : 'amber'}>
          {signedDocument ? 'Firmado adjunto' : 'Falta documento firmado'}
        </Badge>
      </div>

      {signedDocument ? (
        <div className="mt-3 space-y-2">
          <div className="grid gap-2 rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3 text-[11.5px] sm:grid-cols-3">
            <div className="min-w-0 sm:col-span-2">
              <p className="text-[10.5px] font-medium text-slate-600">Archivo</p>
              <p className="break-words font-semibold text-slate-950">
                {signedDocument.fileName ?? 'Documento firmado'}
              </p>
            </div>
            <div>
              <p className="text-[10.5px] font-medium text-slate-600">Fecha de carga</p>
              <p className="font-semibold text-slate-950">
                {dateTime(signedDocument.registeredAt)}
              </p>
            </div>
            <div className="sm:col-span-3">
              <p className="text-[10.5px] font-medium text-slate-600">Usuario que subió el archivo</p>
              <p className="font-semibold text-slate-950">
                {signedDocument.registeredByName ?? signedDocument.registeredBy ?? 'Usuario del sistema'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              icon={<Eye size={14} />}
              loading={loadingPreview}
              onClick={() => void handlePreview()}
            >
              Vista previa
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon={<Download size={14} />}
              loading={downloading}
              onClick={() => void handleDownload()}
            >
              Descargar firmado
            </Button>
          </div>
          {previewUrl ? (
            <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-[#fafbfa]">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-3 py-2">
                <p className="text-[11px] font-semibold text-slate-800">
                  Vista previa del documento firmado
                </p>
                <Button size="sm" variant="ghost" onClick={clearPreview}>
                  Cerrar vista previa
                </Button>
              </div>
              {isPdf ? (
                <iframe
                  title="Vista previa del documento firmado"
                  src={previewUrl}
                  className="h-[420px] w-full bg-white"
                />
              ) : (
                <div className="flex max-h-[420px] justify-center overflow-auto bg-white p-3">
                  <img
                    src={previewUrl}
                    alt="Documento firmado"
                    className="max-h-[400px] max-w-full object-contain"
                  />
                </div>
              )}
            </div>
          ) : null}
        </div>
      ) : null}

      {actionError ? (
        <div className="mt-3">
          <Alert tone="error">{actionError}</Alert>
        </div>
      ) : null}
      {feedback ? (
        <div className="mt-3">
          <Alert tone="success">{feedback}</Alert>
        </div>
      ) : null}

      {allowUpload ? (
        <div className="mt-3 space-y-2 rounded-lg border border-dashed border-[var(--border-strong,#b8c7bd)] bg-[#fafbfa] p-3">
          <Field
            label={
              status === 'pendiente_firma'
                ? 'Subir PDF o imagen firmada para enviar a Gerencia'
                : 'Reemplazar documento firmado'
            }
            hint="Firmas requeridas: integrantes del Comité de Crédito, Garante (si aplica) y Responsable (Socio). PDF, JPG, PNG o WEBP hasta 5 MB."
          >
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,application/pdf,image/jpeg,image/png,image/webp"
              className="block w-full rounded-lg border border-[var(--input)] bg-white px-3 py-2 text-xs text-slate-900"
              onChange={(event) => handleFile(event.target.files?.[0])}
            />
          </Field>
          {file ? (
            <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--primary)]">
              <CheckCircle2 size={13} /> Archivo listo: {file.fileName}
            </p>
          ) : null}
          {fileError ? (
            <p className="flex items-start gap-1.5 text-[11.5px] font-medium text-[var(--destructive)]">
              <AlertTriangle size={13} className="mt-0.5 shrink-0" /> {fileError}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-600">
              {status === 'pendiente_firma'
                ? 'Al subir el documento firmado la solicitud pasa a EN_REVISION_GERENCIA.'
                : 'Si reemplazas el archivo, Gerencia verá la versión más reciente.'}
            </span>
            <Button
              size="sm"
              icon={<Upload size={14} />}
              loading={upload.isPending}
              onClick={() => void handleUpload()}
            >
              {status === 'pendiente_firma'
                ? 'Subir documento firmado y enviar a Gerencia'
                : 'Subir documento firmado'}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
