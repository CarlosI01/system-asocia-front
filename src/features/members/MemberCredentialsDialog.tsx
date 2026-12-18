import { useState } from 'react'
import { Check, Copy, MessageCircle, Printer, ShieldCheck } from 'lucide-react'
import { Alert, Button, Modal } from '@/components/ui'
import type { MemberInitialCredentials } from '@/features/members/api'
import {
  buildCredentialsWhatsAppMessage,
  formatPhoneForDisplay,
  normalizeEcuadorPhone,
  portalAccessUrl,
  sendWhatsAppMessage,
} from '@/lib/whatsapp'

type Props = {
  open: boolean
  onClose: () => void
  memberName: string
  memberCode?: string | null
  phone?: string | null
  credentials: MemberInitialCredentials
  /** Aviso opcional (por ejemplo, si el socio se creó pero el PDF de la cédula no se pudo guardar). */
  notice?: string | null
  /** Muestra la confirmación de alta con la opción de imprimir la Ficha de Inscripción. */
  onPrintFicha?: () => void
}

export function MemberCredentialsDialog({
  open,
  onClose,
  memberName,
  memberCode,
  phone,
  credentials,
  notice,
  onPrintFicha,
}: Props) {
  const [copied, setCopied] = useState(false)
  const accessUrl = portalAccessUrl()
  const hasValidPhone = Boolean(normalizeEcuadorPhone(phone))

  const message = buildCredentialsWhatsAppMessage({
    memberName,
    memberCode,
    username: credentials.username,
    temporaryPassword: credentials.temporaryPassword,
    accessUrl,
    loginKind: credentials.loginKind,
  })

  async function copyCredentials() {
    const text = [
      'ASOCIA · Acceso al Portal de Socios',
      `Socio: ${memberName}${memberCode ? ` (${memberCode})` : ''}`,
      `Usuario: ${credentials.username}`,
      `Contraseña temporal: ${credentials.temporaryPassword}`,
      `Enlace de acceso: ${accessUrl}`,
      'Al ingresar deberás establecer tu contraseña definitiva.',
    ].join('\n')

    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      setCopied(false)
    }
  }

  function sendCredentials() {
    sendWhatsAppMessage({
      phone,
      memberName,
      message,
    })
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={onPrintFicha ? 'Socio registrado correctamente' : 'Credenciales del Portal de Socios'}
      description={
        onPrintFicha
          ? 'El socio y su aportación inicial fueron registrados. Imprime su Ficha de Inscripción o cierra para hacerlo después desde su ficha.'
          : 'Estos datos se muestran una sola vez. Compártelos únicamente con el socio.'
      }
      size="md"
      footer={
        <>
          <Button
            variant="secondary"
            icon={copied ? <Check size={15} /> : <Copy size={15} />}
            onClick={() => void copyCredentials()}
          >
            {copied ? 'Copiado' : 'Copiar datos'}
          </Button>
          <Button
            variant="secondary"
            icon={<MessageCircle size={15} />}
            onClick={sendCredentials}
          >
            Enviar credenciales por WhatsApp
          </Button>
          {onPrintFicha ? (
            <Button icon={<Printer size={15} />} onClick={onPrintFicha}>
              Imprimir Ficha de Inscripción
            </Button>
          ) : null}
          <Button variant={onPrintFicha ? 'secondary' : 'primary'} onClick={onClose}>
            {onPrintFicha ? 'Cerrar' : 'Entendido'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {notice ? (
          <Alert tone="warning" title="PDF de la cédula pendiente">
            {notice}
          </Alert>
        ) : null}

        <div className="rounded-xl border border-[#cfe6da] bg-[#f0faf5] p-4 text-xs text-[var(--primary)]">
          <p className="flex items-center gap-2 font-semibold">
            <ShieldCheck size={16} /> Acceso listo para {memberName}
          </p>
          <p className="mt-1 opacity-80">
            {memberCode ? `Código ${memberCode}. ` : ''}
            Al iniciar sesión por primera vez se le pedirá cambiar la contraseña temporal.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[var(--border)] bg-white p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
              Usuario / cédula
            </p>
            <p className="mt-1 break-all font-mono text-sm font-semibold text-[var(--foreground)]">
              {credentials.username}
            </p>
            <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">
              Ingreso por{' '}
              {credentials.loginKind === 'identity'
                ? 'cédula'
                : credentials.loginKind === 'email'
                  ? 'correo'
                  : 'código de socio'}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-white p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
              Contraseña temporal
            </p>
            <p className="mt-1 break-all font-mono text-sm font-semibold text-[var(--foreground)]">
              {credentials.temporaryPassword}
            </p>
            <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">
              Debe cambiarla al primer ingreso.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--muted)] px-3 py-2 text-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
            Enlace de acceso
          </p>
          <p className="mt-1 break-all font-mono text-[11px] font-semibold text-[var(--foreground)]">
            {accessUrl}
          </p>
        </div>

        {hasValidPhone ? (
          <Alert tone="info" title="WhatsApp disponible">
            Se enviará al número {formatPhoneForDisplay(phone)} con usuario, contraseña temporal y
            enlace de acceso.
          </Alert>
        ) : (
          <Alert tone="warning" title="Sin teléfono válido">
            El socio no tiene un teléfono registrado o el formato no es válido. Actualiza su contacto
            en la ficha del socio para usar el envío por WhatsApp.
          </Alert>
        )}

        <Alert tone="warning" title="Datos sensibles">
          La contraseña no se vuelve a mostrar. Si se pierde, restablece el acceso desde la ficha del
          socio.
        </Alert>
      </div>
    </Modal>
  )
}
