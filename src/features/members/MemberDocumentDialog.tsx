import { useEffect, useState } from 'react'
import { FileUp } from 'lucide-react'
import { Alert, Button, Field, Input, Modal } from '@/components/ui'
import { useUploadCedulaPdf } from '@/features/members/hooks'
import {
  MEMBER_CEDULA_PDF_MAX_BYTES,
  formatFileSize,
  validateCedulaPdfFile,
} from '@/features/members/schemas'
import { getErrorMessage } from '@/lib/forms'

export const memberDocumentTypeLabels: Record<string, string> = {
  cedula: 'Cédula de identidad',
  planilla_luz: 'Planilla de luz',
  solicitud_ingreso: 'Solicitud de ingreso',
  contrato: 'Contrato',
  certificado_aporte: 'Certificado de aportación',
  otro: 'Otro documento',
}

/**
 * Carga/reemplazo del PDF de la cédula de identidad del socio mediante
 * `multipart/form-data` contra `/members/:id/cedula-pdf`.
 * Solo acepta PDF (`application/pdf`) de hasta 5 MB.
 */
export function MemberDocumentDialog({
  open,
  onClose,
  memberId,
  memberName,
  currentFileName,
}: {
  open: boolean
  onClose: () => void
  memberId: string
  memberName: string
  currentFileName?: string | null
}) {
  const mutation = useUploadCedulaPdf()
  const [file, setFile] = useState<File | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)
  const [inputKey, setInputKey] = useState(0)

  useEffect(() => {
    if (!open) {
      setFile(null)
      setLocalError(null)
      setInputKey((key) => key + 1)
    }
  }, [open])

  function onSelect(nextFile: File | null) {
    setLocalError(null)
    if (!nextFile) {
      setFile(null)
      return
    }

    const error = validateCedulaPdfFile(nextFile)
    if (error) {
      setFile(null)
      setLocalError(error)
      setInputKey((key) => key + 1)
      return
    }

    setFile(nextFile)
  }

  async function submit() {
    setLocalError(null)

    if (!file) {
      setLocalError('Selecciona el archivo PDF de la cédula de identidad.')
      return
    }

    const validationError = validateCedulaPdfFile(file)
    if (validationError) {
      setLocalError(validationError)
      return
    }

    try {
      await mutation.mutateAsync({ memberId, file })
      setFile(null)
      onClose()
    } catch (error) {
      setLocalError(getErrorMessage(error))
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={currentFileName ? 'Reemplazar cédula de identidad (PDF)' : 'Cargar cédula de identidad (PDF)'}
      description={`${memberName}. El archivo queda vinculado al expediente digital del socio.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Cancelar
          </Button>
          <Button loading={mutation.isPending} onClick={() => void submit()}>
            {currentFileName ? 'Reemplazar PDF' : 'Guardar PDF'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {localError ? <Alert tone="error">{localError}</Alert> : null}

        {currentFileName ? (
          <Alert tone="info" title="Archivo actual">
            {currentFileName}. Al guardar un nuevo PDF se reemplazará el archivo anterior.
          </Alert>
        ) : null}

        <Field
          label="Archivo PDF de la cédula"
          required
          hint={`Solo formato PDF (application/pdf). Tamaño máximo 5 MB (${formatFileSize(
            MEMBER_CEDULA_PDF_MAX_BYTES,
          )}).`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Input
              key={inputKey}
              type="file"
              accept="application/pdf,.pdf"
              onChange={(event) => onSelect(event.target.files?.[0] ?? null)}
            />
          </div>
        </Field>

        {file ? (
          <div className="flex items-center gap-2 rounded-lg border border-[#cfe6da] bg-[#f2f9f5] px-3 py-2.5 text-xs text-[#1b6f56]">
            <FileUp size={15} />
            <span className="min-w-0 flex-1 truncate font-semibold">{file.name}</span>
            <span className="shrink-0 tabular-nums">{formatFileSize(file.size)}</span>
          </div>
        ) : null}

        <Alert tone="info" title="Almacenamiento seguro">
          El PDF se guarda en el servidor de la Caja en <code>/uploads/socios/cedulas/</code> y
          solo puede consultarse desde la ficha del socio con una sesión autorizada.
        </Alert>
      </div>
    </Modal>
  )
}
