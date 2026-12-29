import { useEffect, useRef, useState } from 'react'
import { Download, Eye, FileText } from 'lucide-react'
import { Alert, Button, Card, Modal } from '@/components/ui'
import type { CreditApplicationDetail } from '@/features/credit/api'
import {
  buildApplicationPdfValues,
  downloadApplicationPdf,
} from '@/features/credit/CreditWorkflow'
import { creditRequestPdfFileName, generateCreditRequestPdf } from '@/features/credit/creditRequestPdf'
import type { CommitteeMember } from '@/features/configuration/api'
import { getErrorMessage } from '@/lib/forms'

export function CreditRequestPdfActions({
  application,
  committeeMembers = [],
}: {
  application: CreditApplicationDetail
  committeeMembers?: CommitteeMember[]
}) {
  const previewUrlRef = useRef<string | null>(null)
  const [loading, setLoading] = useState<'view' | 'download' | null>(null)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState<{ url: string; fileName: string } | null>(null)

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    }
  }, [])

  function closePreview() {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = null
    }
    setPreview(null)
  }

  async function handleView() {
    setError('')
    setLoading('view')
    try {
      const values = buildApplicationPdfValues(application, committeeMembers)
      const bytes = await generateCreditRequestPdf(values)
      const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' })
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
      const url = URL.createObjectURL(blob)
      previewUrlRef.current = url
      setPreview({ url, fileName: creditRequestPdfFileName(values) })
    } catch (caught) {
      setError(getErrorMessage(caught))
    } finally {
      setLoading(null)
    }
  }

  async function handleDownload() {
    setError('')
    setLoading('download')
    try {
      await downloadApplicationPdf(application, committeeMembers)
    } catch (caught) {
      setError(getErrorMessage(caught))
    } finally {
      setLoading(null)
    }
  }

  return (
    <>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 p-3">
          <div className="flex min-w-0 items-start gap-2">
            <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--accent)] text-[var(--primary)]">
              <FileText size={15} />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-950">
                Solicitud de Crédito oficial (PDF A4 · 6 secciones)
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-700">
                Documento oficial de 2 páginas con los datos de la solicitud y los bloques de firma.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              icon={<Eye size={14} />}
              loading={loading === 'view'}
              disabled={loading !== null}
              onClick={() => void handleView()}
            >
              Ver Solicitud (PDF)
            </Button>
            <Button
              size="sm"
              icon={<Download size={14} />}
              loading={loading === 'download'}
              disabled={loading !== null}
              onClick={() => void handleDownload()}
            >
              Descargar Solicitud
            </Button>
          </div>
        </div>
        {error ? (
          <div className="px-3 pb-3">
            <Alert tone="error">{error}</Alert>
          </div>
        ) : null}
      </Card>

      <Modal
        open={Boolean(preview)}
        onClose={closePreview}
        title={preview?.fileName ?? 'Solicitud de Crédito (PDF)'}
        description="Vista previa del PDF oficial A4 de 2 páginas (6 secciones)."
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={closePreview}>
              Cerrar
            </Button>
            <Button
              icon={<Download size={14} />}
              loading={loading === 'download'}
              onClick={() => void handleDownload()}
            >
              Descargar Solicitud
            </Button>
          </>
        }
      >
        {preview ? (
          <iframe
            title="Vista previa de la Solicitud de Crédito"
            src={preview.url}
            className="h-[72vh] w-full rounded-lg border border-[var(--border)] bg-white"
          />
        ) : null}
      </Modal>
    </>
  )
}
