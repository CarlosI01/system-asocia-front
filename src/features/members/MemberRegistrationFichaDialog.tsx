import { Printer } from 'lucide-react'
import { Button, Modal } from '@/components/ui'
import type { MemberDetail } from '@/features/members/api'
import { MemberRegistrationFicha } from '@/features/members/MemberRegistrationFicha'
import {
  DEFAULT_AUTHORIZATION_TEXT,
  DEFAULT_TERMS_TEXT,
} from '@/features/members/schemas'

export function MemberRegistrationFichaDialog({
  open,
  onClose,
  data,
  authorizationText,
  termsText,
}: {
  open: boolean
  onClose: () => void
  data: MemberDetail
  authorizationText?: string | null
  termsText?: string | null
}) {
  if (!open) return null

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Ficha de Inscripción"
      description={`${data.person.name} · ${data.member.memberCode}`}
      size="xl"
      printable
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cerrar
          </Button>
          <Button icon={<Printer size={15} />} onClick={() => window.print()}>
            Imprimir / Guardar PDF
          </Button>
        </>
      }
    >
      <div className="ficha-preview-scroll">
        <MemberRegistrationFicha
          data={data}
          authorizationText={authorizationText?.trim() || DEFAULT_AUTHORIZATION_TEXT}
          termsText={termsText?.trim() || DEFAULT_TERMS_TEXT}
        />
      </div>
    </Modal>
  )
}
