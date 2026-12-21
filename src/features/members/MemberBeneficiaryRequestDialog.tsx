import { Printer } from 'lucide-react'
import { Button, Modal } from '@/components/ui'
import type { MemberDetail } from '@/features/members/api'
import { MemberBeneficiaryRequestSheet } from '@/features/members/MemberBeneficiaryRequestSheet'

export function MemberBeneficiaryRequestDialog({
  open,
  onClose,
  data,
}: {
  open: boolean
  onClose: () => void
  data: MemberDetail
}) {
  if (!open) return null

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Solicitud de Registro de Beneficiario"
      description={`${data.person.name} · ${data.member.memberCode}`}
      size="xl"
      printable
      footer={
        <>
          <p className="no-print mr-auto max-w-md text-left text-[11px] leading-snug text-[var(--muted-foreground)]">
            Sugerencia: desmarca «Encabezados y pies de página» en el diálogo de impresión
            si aún aparecen.
          </p>
          <Button variant="secondary" onClick={onClose}>
            Cerrar
          </Button>
          <Button
            className="no-print"
            icon={<Printer size={15} />}
            onClick={() => window.print()}
          >
            Imprimir / Guardar PDF
          </Button>
        </>
      }
    >
      <div className="beneficiario-solicitud-preview">
        <MemberBeneficiaryRequestSheet data={data} />
      </div>
    </Modal>
  )
}
