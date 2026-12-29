import { creditApi, type CreditApplicationDetail, type CreditDocumentUploadPayload } from '@/features/credit/api'
import type { SystemConfiguration } from '@/features/configuration/api'
import { getErrorMessage } from '@/lib/forms'
import {
  buildCommitteePdfData,
  creditFileName,
  generateActaPdf,
  generatePagarePdf,
  generateResolucionPdf,
} from '@/features/credit/committeeDocumentsPdf'

export const CREDIT_DOCUMENT_MAX_BYTES = 3 * 1024 * 1024
export const CREDIT_DOCUMENT_ALLOWED_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const

export async function readCreditDocumentFile(
  file: File,
): Promise<CreditDocumentUploadPayload> {
  if (file.size > CREDIT_DOCUMENT_MAX_BYTES) {
    throw new Error('El archivo supera el límite de 3 MB. Comprime el PDF o la imagen e inténtalo de nuevo.')
  }
  if (!(CREDIT_DOCUMENT_ALLOWED_TYPES as readonly string[]).includes(file.type)) {
    throw new Error('Formato no permitido. Adjunta un PDF, JPG, PNG o WEBP.')
  }
  const contentBase64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'))
    reader.readAsDataURL(file)
  })
  if (contentBase64.length < 16) {
    throw new Error('El archivo seleccionado está vacío o no es válido.')
  }
  return {
    fileName: file.name,
    contentType: file.type,
    contentBase64,
  }
}

export function triggerPdfDownload(bytes: Uint8Array, fileName: string): void {
  const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export type CommitteeDocumentKind = 'resolucion' | 'pagare' | 'acta'

export async function downloadCommitteeDocuments(input: {
  application: CreditApplicationDetail
  configuration?: SystemConfiguration | null
  kinds?: CommitteeDocumentKind[]
  silent?: boolean
}): Promise<{ downloaded: string[]; error: string | null }> {
  const { application, configuration, kinds = ['resolucion', 'pagare', 'acta'] } = input
  try {
    let scheduleRows = null
    const loanId = application.loan?.id ?? null
    if (loanId) {
      try {
        const scheduleResponse = await creditApi.schedule(loanId)
        scheduleRows = scheduleResponse.data.data
      } catch {
        scheduleRows = null
      }
    }
    const data = buildCommitteePdfData(application, configuration, scheduleRows)
    const downloaded: string[] = []
    for (const kind of kinds) {
      let bytes: Uint8Array
      let fileName: string
      if (kind === 'resolucion') {
        bytes = await generateResolucionPdf(data.resolucion)
        fileName = creditFileName.resolucion(application.applicationCode)
      } else if (kind === 'pagare') {
        bytes = await generatePagarePdf(data.pagare)
        fileName = creditFileName.pagare(application.applicationCode)
      } else {
        bytes = await generateActaPdf(data.acta)
        fileName = creditFileName.acta(application.applicationCode)
      }
      triggerPdfDownload(bytes, fileName)
      downloaded.push(fileName)
      await new Promise((resolve) => window.setTimeout(resolve, 180))
    }
    return { downloaded, error: null }
  } catch (error) {
    return { downloaded: [], error: getErrorMessage(error) }
  }
}
