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
import {
  CREDIT_SIGNED_DOCUMENT_LABELS,
  CREDIT_SIGNED_DOCUMENT_TYPES,
  creditApi,
  type CreditApplicationDetail,
  type CreditDocumentUploadPayload,
  type CreditSignedDocument,
  type CreditSignedDocumentType,
} from '@/features/credit/api'
import { useUploadSignedDocument } from '@/features/credit/hooks'
import { readCreditDocumentFile } from '@/features/credit/creditDocuments'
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

  const activeCommitteeMembers = committeeMembers
    .filter((member) => member.activo !== false)
    .sort((left, right) => (left.orden ?? 0) - (right.orden ?? 0))
  const members: CommitteeMember[] =
    activeCommitteeMembers.length > 0
      ? activeCommitteeMembers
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
    solicitante_cedula: application.memberIdentityNumber ?? '',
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

function SignedDocumentSlot({
  applicationId,
  documentType,
  signedDoc,
  allowUpload,
  onUploaded,
  onFeedback,
}: {
  applicationId: string
  documentType: CreditSignedDocumentType
  signedDoc: CreditSignedDocument | null | undefined
  allowUpload: boolean
  onUploaded?: () => void
  onFeedback: (message: string) => void
}) {
  const upload = useUploadSignedDocument()
  const inputRef = useRef<HTMLInputElement | null>(null)
  const previewUrlRef = useRef<string | null>(null)
  const [file, setFile] = useState<CreditDocumentUploadPayload | null>(null)
  const [fileError, setFileError] = useState('')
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
      const { blob, contentType } = await creditApi.signedDocumentFile(
        applicationId,
        true,
        documentType,
      )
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
      const { blob } = await creditApi.signedDocumentFile(applicationId, false, documentType)
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download =
        signedDoc?.fileName?.trim() ||
        `${CREDIT_SIGNED_DOCUMENT_LABELS[documentType].replace(/\s+/g, '_')}_${applicationId.slice(0, 8)}.pdf`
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

  async function handleFile(selected: File | undefined) {
    setFileError('')
    if (!selected) {
      setFile(null)
      return
    }
    try {
      setFile(await readCreditDocumentFile(selected))
    } catch (error) {
      setFile(null)
      if (inputRef.current) inputRef.current.value = ''
      setFileError(error instanceof Error ? error.message : 'No se pudo leer el archivo.')
    }
  }

  async function handleUpload() {
    setFileError('')
    setActionError('')
    if (!file) {
      setFileError('Selecciona el documento firmado en PDF o imagen antes de enviar.')
      return
    }
    try {
      await upload.mutateAsync({
        applicationId,
        input: {
          documentType,
          fileName: file.fileName,
          contentType: file.contentType,
          contentBase64: file.contentBase64,
        },
      })
      setFile(null)
      if (inputRef.current) inputRef.current.value = ''
      onFeedback(`${CREDIT_SIGNED_DOCUMENT_LABELS[documentType]} subida correctamente.`)
      clearPreview()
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
          <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[var(--accent)] text-[var(--primary)]">
            <FileText size={14} />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-800">
              {CREDIT_SIGNED_DOCUMENT_LABELS[documentType]}
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
              {signedDoc
                ? `Archivo firmado: ${signedDoc.fileName ?? 'documento adjunto'} · ${dateTime(signedDoc.registeredAt)}`
                : 'Pendiente de subir el documento firmado en PDF o imagen.'}
            </p>
          </div>
        </div>
        <Badge tone={signedDoc ? 'green' : 'amber'}>
          {signedDoc ? 'Firmado adjunto' : 'Falta firmado'}
        </Badge>
      </div>

      {signedDoc ? (
        <div className="mt-2.5 space-y-2">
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
              Descargar
            </Button>
          </div>
          {previewUrl ? (
            <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-[#fafbfa]">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-3 py-2">
                <p className="text-[11px] font-semibold text-slate-800">
                  Vista previa · {CREDIT_SIGNED_DOCUMENT_LABELS[documentType]}
                </p>
                <Button size="sm" variant="ghost" onClick={clearPreview}>
                  Cerrar
                </Button>
              </div>
              {isPdf ? (
                <iframe
                  title={`Vista previa ${CREDIT_SIGNED_DOCUMENT_LABELS[documentType]}`}
                  src={previewUrl}
                  className="h-[360px] w-full bg-white"
                />
              ) : (
                <div className="flex max-h-[360px] justify-center overflow-auto bg-white p-3">
                  <img
                    src={previewUrl}
                    alt={CREDIT_SIGNED_DOCUMENT_LABELS[documentType]}
                    className="max-h-[340px] max-w-full object-contain"
                  />
                </div>
              )}
            </div>
          ) : null}
        </div>
      ) : null}

      {actionError ? (
        <div className="mt-2.5">
          <Alert tone="error">{actionError}</Alert>
        </div>
      ) : null}

      {allowUpload ? (
        <div className="mt-2.5 space-y-2 rounded-lg border border-dashed border-[var(--border-strong,#b8c7bd)] bg-[#fafbfa] p-3">
          <Field
            label="Subir PDF o imagen firmada (máx. 3 MB)"
            hint="PDF, JPG, PNG o WEBP. La solicitud pasa a Gerencia cuando estén subidas Resolución, Pagaré y Acta."
          >
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,application/pdf,image/jpeg,image/png,image/webp"
              className="block w-full rounded-lg border border-[var(--input)] bg-white px-3 py-2 text-xs text-slate-900"
              onChange={(event) => void handleFile(event.target.files?.[0])}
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
          <div className="flex justify-end">
            <Button
              size="sm"
              icon={<Upload size={14} />}
              loading={upload.isPending}
              onClick={() => void handleUpload()}
            >
              {signedDoc ? 'Reemplazar firmado' : 'Subir firmado'}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export function SignedDocumentPanel({
  applicationId,
  status,
  signedDocument,
  signedDocuments,
  signedDocumentsComplete,
  allowUpload = false,
  onUploaded,
}: {
  applicationId: string
  status: string
  signedDocument?: CreditSignedDocument | null
  signedDocuments?: Partial<Record<CreditSignedDocumentType, CreditSignedDocument | null>> | null
  signedDocumentsComplete?: boolean
  allowUpload?: boolean
  onUploaded?: () => void
}) {
  const [feedback, setFeedback] = useState('')
  const docs = signedDocuments ?? {
    resolucion_firmada: null,
    pagare_firmado: null,
    acta_firmada: null,
  }
  const hasAnyNew = CREDIT_SIGNED_DOCUMENT_TYPES.some((type) => Boolean(docs[type]))
  const legacySigned = !hasAnyNew && Boolean(signedDocument)
  const complete =
    Boolean(signedDocumentsComplete) ||
    CREDIT_SIGNED_DOCUMENT_TYPES.every((type) => Boolean(docs[type])) ||
    legacySigned
  const uploadedCount = CREDIT_SIGNED_DOCUMENT_TYPES.filter((type) => Boolean(docs[type])).length

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[#fafbfa] p-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-700">
            Documentos firmados del Comité
          </p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
            Sube los 3 documentos firmados (Resolución, Pagaré y Acta) ligados a esta solicitud.
            Son requisito previo para enviarla a Gerencia (EN_REVISION_GERENCIA).
          </p>
        </div>
        <Badge tone={complete ? 'green' : 'amber'}>
          {complete ? '3/3 firmados' : `${uploadedCount}/3 firmados`}
        </Badge>
      </div>

      {feedback ? <Alert tone="success">{feedback}</Alert> : null}
      {legacySigned ? (
        <Alert tone="info">
          Esta solicitud conserva un documento firmado del flujo anterior. Para el flujo nuevo se
          requieren Resolución, Pagaré y Acta firmados.
        </Alert>
      ) : null}

      <div className="grid gap-2 lg:grid-cols-1">
        {CREDIT_SIGNED_DOCUMENT_TYPES.map((documentType) => (
          <SignedDocumentSlot
            key={documentType}
            applicationId={applicationId}
            documentType={documentType}
            signedDoc={docs[documentType]}
            allowUpload={allowUpload}
            onUploaded={onUploaded}
            onFeedback={setFeedback}
          />
        ))}
      </div>

      {status === 'pendiente_firma' ? (
        <p className="text-[11px] leading-relaxed text-slate-600">
          Al completar los 3 documentos firmados la solicitud pasa automáticamente a
          EN_REVISION_GERENCIA.
        </p>
      ) : null}
    </div>
  )
}
