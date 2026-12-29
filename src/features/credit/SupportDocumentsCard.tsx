import { useEffect, useRef, useState } from 'react'
import { Download, Eye, Paperclip } from 'lucide-react'
import { Alert, Badge, Button, Card, Modal } from '@/components/ui'
import {
  creditApi,
  type CreditApplicationDocument,
  type CreditChecklistItem,
  type CreditSupportDocumentType,
} from '@/features/credit/api'
import { dateTime } from '@/lib/format'
import { getErrorMessage } from '@/lib/forms'

type SupportDocumentItem = {
  type: CreditSupportDocumentType
  label: string
}

const SUPPORT_DOCUMENTS: readonly SupportDocumentItem[] = [
  { type: 'cedula', label: 'Cédula' },
  { type: 'planilla_luz', label: 'Planilla de luz' },
]

function extensionFor(contentType: string | null | undefined): string {
  const normalized = (contentType ?? '').toLowerCase()
  if (normalized.includes('pdf')) return 'pdf'
  if (normalized.includes('png')) return 'png'
  if (normalized.includes('webp')) return 'webp'
  return 'jpg'
}

export function SupportDocumentsCard({
  applicationId,
  documents,
  checklist,
}: {
  applicationId: string
  documents?: CreditApplicationDocument[] | null
  checklist?: CreditChecklistItem[] | null
}) {
  const previewUrlRef = useRef<string | null>(null)
  const [preview, setPreview] = useState<{
    type: CreditSupportDocumentType
    title: string
    url: string
    contentType: string
  } | null>(null)
  const [loading, setLoading] = useState<{
    type: CreditSupportDocumentType
    action: 'preview' | 'download'
  } | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    }
  }, [])

  function latestDocument(type: CreditSupportDocumentType): CreditApplicationDocument | null {
    const list = [...(documents ?? [])]
    // Respaldo: si el detalle no trae `documents` completos, usa el checklist.
    for (const item of checklist ?? []) {
      if (item.document && !list.some((doc) => doc.id === item.document?.id)) {
        list.push(item.document)
      }
    }
    for (let index = list.length - 1; index >= 0; index -= 1) {
      const item = list[index]
      if (item && item.documentType === type && item.fileId) return item
    }
    return null
  }

  function closePreview() {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = null
    }
    setPreview(null)
  }

  async function handlePreview(type: CreditSupportDocumentType, label: string) {
    setError('')
    setLoading({ type, action: 'preview' })
    try {
      const { blob, contentType } = await creditApi.applicationDocumentFile(
        applicationId,
        type,
        false,
      )
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
      const url = URL.createObjectURL(blob)
      previewUrlRef.current = url
      setPreview({
        type,
        title: `${label} · ${applicationId.slice(0, 8)}`,
        url,
        contentType,
      })
    } catch (caught) {
      setError(getErrorMessage(caught))
    } finally {
      setLoading(null)
    }
  }

  async function handleDownload(
    documentType: CreditSupportDocumentType,
    label: string,
    document: CreditApplicationDocument,
  ) {
    setError('')
    setLoading({ type: documentType, action: 'download' })
    try {
      const { blob, contentType } = await creditApi.applicationDocumentFile(
        applicationId,
        documentType,
        true,
      )
      const url = URL.createObjectURL(blob)
      const anchor = window.document.createElement('a')
      anchor.href = url
      anchor.download =
        document.fileName?.trim() ||
        `${label.replace(/\s+/g, '_')}_${applicationId.slice(0, 8)}.${extensionFor(contentType)}`
      window.document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (caught) {
      setError(getErrorMessage(caught))
    } finally {
      setLoading(null)
    }
  }

  const previewIsPdf = preview?.contentType.toLowerCase().includes('pdf') ?? false

  return (
    <>
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border)] px-4 py-3">
          <div className="flex min-w-0 items-start gap-2">
            <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--accent)] text-[var(--primary)]">
              <Paperclip size={15} />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-950">Documentos de respaldo</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-700">
                Cédula y planilla de luz renovadas y adjuntas a esta solicitud.
              </p>
            </div>
          </div>
        </div>
        <div className="space-y-3 p-4">
          {error ? <Alert tone="error">{error}</Alert> : null}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {SUPPORT_DOCUMENTS.map((item) => {
              const document = latestDocument(item.type)
              const attached = Boolean(document?.fileId)
              const previewLoading =
                loading?.type === item.type && loading.action === 'preview'
              const downloadLoading =
                loading?.type === item.type && loading.action === 'download'
              return (
                <div
                  key={item.type}
                  className="min-w-0 rounded-xl border border-[var(--border)] bg-[#fafbfa] p-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-800">
                        {item.label}
                      </p>
                      <p className="mt-1 break-words text-xs font-semibold text-slate-950">
                        {attached ? document?.fileName || 'Archivo adjunto' : 'Sin archivo adjunto'}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-700">
                        {attached
                          ? `Subido: ${dateTime(document?.registeredAt)}`
                          : 'No adjuntado en esta solicitud.'}
                      </p>
                    </div>
                    <Badge tone={attached ? 'green' : 'gray'}>
                      {attached ? 'Adjunto' : 'No adjuntado'}
                    </Badge>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<Eye size={13} />}
                      disabled={!attached}
                      loading={previewLoading}
                      onClick={() => void handlePreview(item.type, item.label)}
                    >
                      Ver
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<Download size={13} />}
                      disabled={!attached}
                      loading={downloadLoading}
                      onClick={() => {
                        if (document) {
                          void handleDownload(item.type, item.label, document)
                        }
                      }}
                    >
                      Descargar
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </Card>

      <Modal
        open={Boolean(preview)}
        onClose={closePreview}
        title={preview?.title ?? 'Vista previa'}
        description="Vista previa del documento de respaldo adjunto a la solicitud."
        size="xl"
        footer={
          <Button variant="secondary" onClick={closePreview}>
            Cerrar
          </Button>
        }
      >
        {preview ? (
          previewIsPdf ? (
            <iframe
              title={`Vista previa ${preview.title}`}
              src={preview.url}
              className="h-[68vh] w-full rounded-lg border border-[var(--border)] bg-white"
            />
          ) : (
            <div className="flex max-h-[68vh] justify-center overflow-auto rounded-lg border border-[var(--border)] bg-white p-3">
              <img
                src={preview.url}
                alt={preview.title}
                className="max-h-[64vh] max-w-full object-contain"
              />
            </div>
          )
        ) : null}
      </Modal>
    </>
  )
}
