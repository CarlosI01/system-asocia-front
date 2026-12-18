import { useEffect, useState } from 'react'
import { FileUp } from 'lucide-react'
import { Alert, Button, Field, Input, Modal } from '@/components/ui'
import { useUploadPlanillaLuz } from '@/features/members/hooks'
import {
  MEMBER_PLANILLA_LUZ_ACCEPT,
  MEMBER_PLANILLA_LUZ_MAX_BYTES,
  formatFileSize,
  validatePlanillaLuzFile,
} from '@/features/members/schemas'
import { getErrorMessage } from '@/lib/forms'

/**
 * Carga/reemplazo de la planilla de luz del socio mediante
 * `multipart/form-data` contra `/members/:id/planilla-luz`.
 * Acepta PDF o imagen (JPG, PNG, WEBP) de hasta 5 MB.
 */
export function MemberPlanillaLuzDialog({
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
  const mutation = useUploadPlanillaLuz()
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

    const error = validatePlanillaLuzFile(nextFile)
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
      setLocalError('Selecciona el archivo PDF o imagen de la planilla de luz.')
      return
    }

    const validationError = validatePlanillaLuzFile(file)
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
      title={
        currentFileName
          ? 'Reemplazar planilla de luz'
          : 'Cargar planilla de luz'
      }
      description={`${memberName}. El archivo queda vinculado al expediente digital del socio.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Cancelar
          </Button>
          <Button loading={mutation.isPending} onClick={() => void submit()}>
            {currentFileName ? 'Reemplazar archivo' : 'Guardar planilla'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {localError ? <Alert tone="error">{localError}</Alert> : null}

        {currentFileName ? (
          <Alert tone="info" title="Archivo actual">
            {currentFileName}. Al guardar un nuevo archivo se reemplazará la planilla anterior.
          </Alert>
        ) : null}

        <Field
          label="Archivo de la planilla de luz"
          required
          hint={`PDF o imagen (JPG, PNG, WEBP). Tamaño máximo 5 MB (${formatFileSize(
            MEMBER_PLANILLA_LUZ_MAX_BYTES,
          )}).`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Input
              key={inputKey}
              type="file"
              accept={MEMBER_PLANILLA_LUZ_ACCEPT}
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
          La planilla de luz se guarda en el expediente digital del socio y solo puede consultarse
          desde su ficha con una sesión autorizada.
        </Alert>
      </div>
    </Modal>
  )
}
