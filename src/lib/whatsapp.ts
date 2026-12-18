/**
 * Utilidad centralizada de WhatsApp para el Panel Administrativo de ASOCIA.
 *
 * Normaliza teléfonos ecuatorianos, construye mensajes profesionales y abre
 * WhatsApp Web / App mediante enlaces `https://wa.me/...`.
 *
 * No modifica datos en el backend: solo compone y abre un mensaje. Por eso es
 * seguro exponerla también a perfiles de solo lectura como `auditor_contador`.
 */

export const WHATSAPP_BRAND = 'Caja de Ahorro Innovación Agro'
export const ECUADOR_DIAL_CODE = '593'

export type WhatsAppPhoneReason = 'missing' | 'invalid'

export type WhatsAppSendResult =
  | { status: 'opened'; phone: string; url: string }
  | { status: 'missing_phone'; reason: 'missing'; message: string }
  | { status: 'invalid_phone'; reason: 'invalid'; message: string }

export type SendWhatsAppOptions = {
  phone?: string | null
  message: string
  memberName?: string | null
  /** Permite reemplazar la alerta nativa por una alerta propia de la interfaz. */
  onIssue?: (issue: { reason: WhatsAppPhoneReason; message: string }) => void
}

function digitsOnly(value: string): string {
  return value.replace(/\D/g, '')
}

/**
 * Normaliza un teléfono ecuatoriano al formato internacional sin `+`.
 *
 * Reglas principales:
 * - `09XXXXXXXX` → `5939XXXXXXXX`
 * - `5939XXXXXXXX` → `5939XXXXXXXX`
 * - `9XXXXXXXX` → `5939XXXXXXXX`
 * - `0XXXXXXXX` (fijo) → `593XXXXXXXX`
 * - Números internacionales con `+` se conservan (solo dígitos).
 */
export function normalizeEcuadorPhone(value: string | null | undefined): string | null {
  if (!value) return null

  const raw = value.trim()
  if (!raw) return null

  const hasPlus = raw.startsWith('+')
  const digits = digitsOnly(raw)
  if (!digits) return null

  if (digits.startsWith(ECUADOR_DIAL_CODE)) {
    const national = digits.slice(ECUADOR_DIAL_CODE.length)
    if (national.length >= 8 && national.length <= 9) {
      return `${ECUADOR_DIAL_CODE}${national}`
    }
    return null
  }

  if (digits.length === 10 && digits.startsWith('09')) {
    return `${ECUADOR_DIAL_CODE}${digits.slice(1)}`
  }

  if (digits.length === 9 && digits.startsWith('9')) {
    return `${ECUADOR_DIAL_CODE}${digits}`
  }

  if (digits.length === 9 && digits.startsWith('0')) {
    return `${ECUADOR_DIAL_CODE}${digits.slice(1)}`
  }

  if (digits.length === 8) {
    return `${ECUADOR_DIAL_CODE}${digits}`
  }

  if (hasPlus && digits.length >= 10 && digits.length <= 15) {
    return digits
  }

  return null
}

export function isValidWhatsAppPhone(value: string | null | undefined): boolean {
  return normalizeEcuadorPhone(value) !== null
}

export function formatPhoneForDisplay(value: string | null | undefined): string {
  if (!value) return 'Sin teléfono'
  const normalized = normalizeEcuadorPhone(value)
  if (!normalized) return value

  if (normalized.startsWith(ECUADOR_DIAL_CODE)) {
    const national = normalized.slice(ECUADOR_DIAL_CODE.length)
    if (national.length === 9) {
      return `+593 ${national.slice(0, 1)} ${national.slice(1, 5)} ${national.slice(5)}`
    }
    return `+593 ${national}`
  }

  return `+${normalized}`
}

export function whatsAppUrl(phone: string, message: string): string {
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
}

export function whatsAppShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`
}

function openUrl(url: string): void {
  if (typeof window === 'undefined') return

  // Un ancla real evita que el navegador bloquee la ventana como popup.
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.target = '_blank'
  anchor.rel = 'noopener noreferrer'
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
}

export function openWhatsAppUrl(url: string): void {
  openUrl(url)
}

/**
 * Abre WhatsApp con un mensaje prellenado.
 * Si el socio no tiene teléfono o el formato es inválido, muestra una alerta
 * clara y no abre ninguna ventana.
 */
export function sendWhatsAppMessage(options: SendWhatsAppOptions): WhatsAppSendResult {
  const { phone, message, memberName, onIssue } = options
  const name = memberName?.trim()

  if (!phone?.trim()) {
    const text = `El socio${name ? ` ${name}` : ''} no tiene un número de teléfono registrado. Actualiza su contacto en la ficha del socio antes de enviar el mensaje por WhatsApp.`
    if (onIssue) onIssue({ reason: 'missing', message: text })
    else if (typeof window !== 'undefined') window.alert(text)
    return { status: 'missing_phone', reason: 'missing', message: text }
  }

  const normalized = normalizeEcuadorPhone(phone)
  if (!normalized) {
    const text = `El teléfono ${phone} del socio${name ? ` ${name}` : ''} no tiene un formato válido. Usa un número de Ecuador, por ejemplo 09 9999 9999.`
    if (onIssue) onIssue({ reason: 'invalid', message: text })
    else if (typeof window !== 'undefined') window.alert(text)
    return { status: 'invalid_phone', reason: 'invalid', message: text }
  }

  const url = whatsAppUrl(normalized, message)
  openUrl(url)
  return { status: 'opened', phone: normalized, url }
}

/** Comparte un mensaje sin destinatario fijo, ideal para grupos de socios. */
export function shareWhatsAppMessage(message: string): void {
  openUrl(whatsAppShareUrl(message))
}

export function portalAccessUrl(): string {
  if (typeof window === 'undefined') return '/login'
  return `${window.location.origin}/login`
}

function cleanLines(lines: Array<string | null | undefined>): string {
  return lines
    .filter((line): line is string => line !== null && line !== undefined)
    .join('\n')
}

function brandFooter(): string {
  return cleanLines(['', 'Gracias por formar parte de nuestra Caja de Ahorro.', '', `— ${WHATSAPP_BRAND}`, 'Sistema ASOCIA'])
}

export type ReceiptWhatsAppInput = {
  memberName?: string | null
  memberCode?: string | null
  receiptNumber: string
  accountLabel: string
  amount: string
  medioPago: string
  valueDate?: string | null
  balance?: string | null
  operation?: string | null
  capital?: string | null
  interest?: string | null
  penalty?: string | null
  reference?: string | null
  previousBalance?: string | null
  status?: string | null
}

/**
 * Mensaje ejecutivo del comprobante. Usa viñetas y negritas de WhatsApp para
 * que el socio pueda leer el resumen incluso sin abrir la imagen adjunta.
 */
export function buildReceiptWhatsAppMessage(input: ReceiptWhatsAppInput): string {
  const greeting = input.memberName ? `Hola ${input.memberName},` : 'Hola,'
  const memberLine = input.memberCode
    ? `• *Socio:* ${input.memberName ?? ''} (${input.memberCode})`.trim()
    : input.memberName
      ? `• *Socio:* ${input.memberName}`
      : null

  return cleanLines([
    '*CAJA DE AHORRO Y CRÉDITO “INNOVACIÓN AGRO”*',
    '_Vinces, Los Ríos - Ecuador_',
    '',
    '*COMPROBANTE OFICIAL DE TRANSACCIÓN*',
    `*${input.receiptNumber}*`,
    '',
    greeting,
    '',
    input.operation ? `📄 *Operación:* ${input.operation}` : null,
    memberLine,
    `• *Cuenta:* ${input.accountLabel}`,
    `• *Monto total:* ${input.amount}`,
    input.capital ? `• *Capital:* ${input.capital}` : null,
    input.interest ? `• *Interés:* ${input.interest}` : null,
    input.penalty ? `• *Mora / penalidad:* ${input.penalty}` : null,
    `• *Medio de pago:* ${input.medioPago}`,
    input.reference ? `• *Referencia bancaria:* ${input.reference}` : null,
    `• *Fecha valor:* ${input.valueDate ?? 'No registrada'}`,
    input.previousBalance ? `• *Saldo anterior:* ${input.previousBalance}` : null,
    `• *Saldo actualizado:* ${input.balance ?? 'No disponible'}`,
    '',
    `✅ *Estado:* ${input.status ?? 'VALIDADO'}`,
    '',
    'Este mensaje resume tu operación. Conserva el comprobante como respaldo.',
    brandFooter(),
  ])
}

export type CredentialsWhatsAppInput = {
  memberName: string
  memberCode?: string | null
  username: string
  temporaryPassword: string
  accessUrl?: string
  loginKind?: 'identity' | 'email' | 'memberCode'
}

export function buildCredentialsWhatsAppMessage(input: CredentialsWhatsAppInput): string {
  const loginHint =
    input.loginKind === 'identity'
      ? 'Ingresa con tu número de cédula.'
      : input.loginKind === 'email'
        ? 'Ingresa con tu correo registrado.'
        : input.loginKind === 'memberCode'
          ? 'Ingresa con tu código de socio.'
          : null

  return cleanLines([
    `Hola ${input.memberName},`,
    '',
    'Tu acceso al Portal de Socios ya está listo.',
    input.memberCode ? `Código de socio: ${input.memberCode}` : null,
    `Usuario: ${input.username}`,
    loginHint,
    `Contraseña temporal: ${input.temporaryPassword}`,
    `Enlace de acceso: ${input.accessUrl ?? portalAccessUrl()}`,
    '',
    'Por seguridad, al ingresar deberás establecer tu contraseña definitiva.',
    brandFooter(),
  ])
}

export type LoanReminderWhatsAppInput = {
  memberName?: string | null
  memberCode?: string | null
  loanNumber: string
  installmentNo: number | string
  dueOn: string
  principal: string
  interest: string
  penalty?: string | null
  total: string
  status?: string | null
}

export function buildLoanReminderWhatsAppMessage(input: LoanReminderWhatsAppInput): string {
  return cleanLines([
    input.memberName ? `Hola ${input.memberName},` : 'Hola,',
    '',
    `Te recordamos la cuota de tu crédito ${input.loanNumber} en la Caja de Ahorro:`,
    '',
    input.memberCode ? `Socio: ${input.memberCode}` : null,
    `Cuota N.º: ${input.installmentNo}`,
    `Fecha de vencimiento: ${input.dueOn}`,
    `Capital: ${input.principal}`,
    `Interés: ${input.interest}`,
    `Mora: ${input.penalty ?? 'No aplica / según política vigente'}`,
    `Total a pagar: ${input.total}`,
    input.status ? `Estado: ${input.status}` : null,
    '',
    'Si ya realizaste el pago, por favor comparte el comprobante con la administración.',
    brandFooter(),
  ])
}

export type MeetingAnnouncementWhatsAppInput = {
  title: string
  meetingType?: string | null
  startsAt: string
  mode?: string | null
  location?: string | null
  agenda?: string[]
  confirmationDeadline?: string | null
  description?: string | null
}

export function buildMeetingAnnouncementWhatsAppMessage(
  input: MeetingAnnouncementWhatsAppInput,
): string {
  const agenda = input.agenda?.filter((item) => item.trim()) ?? []

  return cleanLines([
    'CONVOCATORIA',
    '',
    `*${input.title}*`,
    input.meetingType ? `Tipo de reunión: ${input.meetingType}` : null,
    `Fecha y hora: ${input.startsAt}`,
    input.mode ? `Modalidad: ${input.mode}` : null,
    input.location ? `Lugar: ${input.location}` : null,
    input.description ? `Detalle: ${input.description}` : null,
    input.confirmationDeadline ? `Confirmar hasta: ${input.confirmationDeadline}` : null,
    '',
    agenda.length > 0 ? 'Orden del día:' : null,
    ...agenda.map((item, index) => `${index + 1}. ${item}`),
    '',
    'Por favor confirma tu asistencia.',
    brandFooter(),
  ])
}

/** Convierte el `agenda` del backend (string[] u objetos) a líneas legibles. */
export function formatAgendaItems(value: unknown): string[] {
  if (!Array.isArray(value)) return []

  return value
    .map((item) => {
      if (typeof item === 'string') return item.trim()
      if (item && typeof item === 'object') {
        const record = item as Record<string, unknown>
        const candidate = record.title ?? record.name ?? record.description ?? record.text
        if (typeof candidate === 'string') return candidate.trim()
      }
      return ''
    })
    .filter(Boolean)
}

export type CreditApprovedWhatsAppInput = {
  memberName: string
  productName: string
  amount: string | number
  termMonths: number
  modality: string
}

export function creditModalityLabel(modality: string): string {
  if (modality === 'SOLO_INTERES') return 'Solo interés'
  if (modality === 'CAPITAL_MAS_INTERES') return 'Capital + interés'
  return modality
}

/**
 * Plantilla de WhatsApp para avisar al socio que Gerencia aprobó su crédito
 * (o que ya fue desembolsado). Se envía por deep-link gratuito `wa.me`.
 */
export function buildCreditApprovedWhatsAppMessage(input: CreditApprovedWhatsAppInput): string {
  const numeric = Number(input.amount)
  const amountText = Number.isFinite(numeric) ? `$${numeric.toFixed(2)}` : String(input.amount)

  return `Hola ${input.memberName}, la Caja de Ahorro Innovación del Agro te informa que tu solicitud de ${input.productName} por ${amountText} a ${input.termMonths} meses (${creditModalityLabel(input.modality)}) ha sido APROBADA por Gerencia. Por favor acércate a retirar tu desembolso.`
}
