import { Printer } from 'lucide-react'
import { Button, Modal } from '@/components/ui'
import type { MemberDetail } from '@/features/members/api'
import { MemberRegistrationFicha } from '@/features/members/MemberRegistrationFicha'
import {
  DEFAULT_AUTHORIZATION_TEXT,
  DEFAULT_TERMS_TEXT,
} from '@/features/members/schemas'

const LEGACY_AUTHORIZATION_TEXTS = new Set([
  'Autorizo a la Caja de Ahorro de la Asociación 15 de Septiembre a solicitar, verificar, conservar y tratar mi información personal y financiera para la gestión de mi membresía, ahorros, créditos y demás servicios institucionales.',
])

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

  const configuredAuthorizationText = authorizationText?.trim()
  const resolvedAuthorizationText =
    configuredAuthorizationText && !LEGACY_AUTHORIZATION_TEXTS.has(configuredAuthorizationText)
      ? configuredAuthorizationText
      : DEFAULT_AUTHORIZATION_TEXT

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
          <p className="no-print mr-auto max-w-md text-left text-[11px] leading-snug text-[var(--muted-foreground)]">
            Sugerencia: desmarca «Encabezados y pies de página» en el diálogo de impresión si aún
            aparecen.
          </p>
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
          authorizationText={resolvedAuthorizationText}
          termsText={termsText?.trim() || DEFAULT_TERMS_TEXT}
        />
      </div>
    </Modal>
  )
}
