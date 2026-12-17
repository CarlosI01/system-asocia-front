import { z } from 'zod'

/* ------------------------------------------------------------------ */
/* Catálogos y validaciones compartidas del Módulo 1 de Socios         */
/* ------------------------------------------------------------------ */

export const memberStatusValues = ['pending', 'active', 'warning', 'suspended', 'withdrawn', 'deceased'] as const

export const memberIdentityTypes = ['CEDULA', 'PASAPORTE', 'RUC'] as const
export type MemberIdentityType = (typeof memberIdentityTypes)[number]

export const memberIdentityLabels: Record<MemberIdentityType, string> = {
  CEDULA: 'Cédula',
  PASAPORTE: 'Pasaporte',
  RUC: 'RUC',
}

export const MEMBER_CEDULA_PDF_MAX_BYTES = 5 * 1024 * 1024

/** Normaliza los valores históricos (`cedula`, `passport`, `ruc`…) al catálogo actual. */
export function normalizeIdentityType(value: string | null | undefined): MemberIdentityType | '' {
  if (!value) return ''

  const normalized = value
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[\s._-]/g, '')

  if (normalized === 'CEDULA' || normalized === 'CI' || normalized === 'CC') return 'CEDULA'
  if (normalized === 'PASAPORTE' || normalized === 'PASSPORT') return 'PASAPORTE'
  if (normalized === 'RUC') return 'RUC'
  return ''
}

export function identityTypeLabel(value: string | null | undefined): string {
  const normalized = normalizeIdentityType(value)
  if (normalized) return memberIdentityLabels[normalized]
  return value?.trim() || 'Sin documento'
}

export function normalizeDocumentNumberInput(type: string, value: string): string {
  const raw = value.trim().toUpperCase()
  if (type === 'PASAPORTE') return raw.replace(/[\s.\-]/g, '')
  return raw.replace(/[\s.\-]/g, '')
}

export function documentNumberError(type: string, value: string): string | null {
  const normalized = normalizeDocumentNumberInput(type, value)

  if (!normalized) return 'El número de documento es obligatorio.'

  if (type === 'CEDULA') {
    if (!/^[0-9]{10}$/.test(normalized)) {
      return 'La cédula debe tener exactamente 10 dígitos numéricos'
    }
    return null
  }

  if (type === 'RUC') {
    if (!/^\d{13}$/.test(normalized)) {
      return 'El RUC debe tener exactamente 13 dígitos numéricos.'
    }
    return null
  }

  if (type === 'PASAPORTE') {
    if (!/^[A-Z0-9]{5,20}$/.test(normalized)) {
      return 'El pasaporte debe tener entre 5 y 20 caracteres alfanuméricos.'
    }
    return null
  }

  return 'Selecciona el tipo de documento.'
}

export function ageInYears(birthDate: string, today = new Date()): number {
  const [year, month, day] = birthDate.split('-').map(Number)
  if (!year || !month || !day) return -1

  let age = today.getFullYear() - year
  const currentMonth = today.getMonth() + 1
  const currentDay = today.getDate()

  if (currentMonth < month || (currentMonth === month && currentDay < day)) {
    age -= 1
  }

  return age
}

export function isAtLeast18(birthDate: string): boolean {
  return ageInYears(birthDate) >= 18
}

/** Fecha local de hoy en formato YYYY-MM-DD (para valores por defecto). */
export function todayLocalIso(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/* ------------------------------------------------------------------ */
/* Esquemas de formulario                                              */
/* ------------------------------------------------------------------ */

const isoDateRequired = z
  .string()
  .trim()
  .min(1, 'La fecha es obligatoria.')
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato YYYY-MM-DD.')
  .refine((value) => {
    const [year, month, day] = value.split('-').map(Number)
    if (!year || !month || !day) return false
    const date = new Date(year, month - 1, day)
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
  }, 'La fecha no es válida.')

const optionalText = (max: number) => z.string().trim().max(max).optional().or(z.literal(''))

const memberBaseSchema = z.object({
  givenNames: z.string().trim().min(1, 'Los nombres son obligatorios.').max(140),
  familyNames: z.string().trim().min(1, 'Los apellidos son obligatorios.').max(140),
  email: z
    .string()
    .trim()
    .min(1, 'El correo electrónico es obligatorio.')
    .email('Ingresa un correo electrónico válido.')
    .max(255),
  phone: z
    .string()
    .trim()
    .regex(/^\d{10}$/, 'El teléfono debe tener exactamente 10 dígitos numéricos.'),
  address: optionalText(300).refine(
    (value) => !value || value.length >= 5,
    'La dirección debe tener al menos 5 caracteres.',
  ),
  identityType: z
    .string()
    .trim()
    .refine(
      (value) => (memberIdentityTypes as readonly string[]).includes(value),
      'Selecciona el tipo de documento.',
    ),
  identityNumber: z
    .string()
    .trim()
    .min(1, 'El número de documento es obligatorio.')
    .max(60, 'El número de documento es demasiado largo.'),
  birthDate: isoDateRequired.refine(
    (value) => isAtLeast18(value),
    'El socio debe tener al menos 18 años cumplidos.',
  ),
  reason: optionalText(180),
  note: optionalText(2000),
})

function validateDocumentNumber(
  data: { identityType: string; identityNumber: string },
  ctx: z.RefinementCtx,
): void {
  const message = documentNumberError(data.identityType, data.identityNumber)
  if (message) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['identityNumber'],
      message,
    })
  }
}

export const createMemberSchema = memberBaseSchema
  .extend({
    joinedOn: isoDateRequired,
    status: z.enum(memberStatusValues),
    recommendedByMemberId: z
      .string()
      .uuid('Selecciona un socio activo del padrón.')
      .optional()
      .or(z.literal('')),
    initialContributionMethod: z.enum(['cash', 'bank_transfer']),
    initialContributionReference: optionalText(120),
  })
  .superRefine(validateDocumentNumber)

export const updateMemberSchema = memberBaseSchema
  .extend({
    version: z.coerce.number().int().min(1),
  })
  .superRefine(validateDocumentNumber)

export const changeMemberStatusSchema = z.object({
  status: z.enum(memberStatusValues),
  reason: z.string().trim().min(3, 'Indica el motivo (mínimo 3 caracteres).').max(180),
  effectiveOn: isoDateRequired.optional().or(z.literal('')),
  note: optionalText(2000),
  contributionMissesAtDecision: z.string().trim().optional().or(z.literal('')),
  version: z.coerce.number().int().min(1),
})

export type CreateMemberForm = z.infer<typeof createMemberSchema>
export type UpdateMemberForm = z.infer<typeof updateMemberSchema>
export type ChangeMemberStatusForm = z.infer<typeof changeMemberStatusSchema>

export function toMemberPayload(input: CreateMemberForm | UpdateMemberForm, isEdit = false) {
  const identityType = normalizeIdentityType(input.identityType) || input.identityType

  const payload: Record<string, unknown> = {
    givenNames: input.givenNames.trim(),
    familyNames: input.familyNames.trim(),
    email: input.email.trim().toLowerCase(),
    phone: input.phone.replace(/\D/g, ''),
    address: input.address?.trim() || undefined,
    identityType,
    identityNumber: normalizeDocumentNumberInput(identityType, input.identityNumber),
    birthDate: input.birthDate,
    reason: input.reason?.trim() || undefined,
    note: input.note?.trim() || undefined,
  }

  if (!isEdit) {
    const createInput = input as CreateMemberForm
    payload.joinedOn = createInput.joinedOn
    payload.status = createInput.status
    if (createInput.recommendedByMemberId?.trim()) {
      payload.recommendedByMemberId = createInput.recommendedByMemberId.trim()
    }
    payload.initialContributionMethod = createInput.initialContributionMethod
    payload.initialContributionReference =
      createInput.initialContributionReference?.trim() || undefined
  } else {
    payload.version = (input as UpdateMemberForm).version
  }

  return Object.fromEntries(Object.entries(payload).filter(([, value]) => value !== undefined))
}

/**
 * Valida el archivo PDF de la cédula antes de enviarlo al backend.
 * Devuelve un mensaje en español o `null` si es válido.
 */
export function validateCedulaPdfFile(file: File): string | null {
  const isPdfMime = file.type.toLowerCase() === 'application/pdf'
  const isPdfExtension = file.name.toLowerCase().endsWith('.pdf')

  if (!isPdfMime || !isPdfExtension) {
    return 'Solo se permite un archivo PDF (application/pdf) con extensión .pdf.'
  }
  if (file.size <= 0) return 'El archivo PDF está vacío.'
  if (file.size > MEMBER_CEDULA_PDF_MAX_BYTES) {
    return 'El PDF de la cédula no puede superar los 5 MB.'
  }
  return null
}

export function formatFileSize(bytes: number | string | null | undefined): string {
  const value = Number(bytes)
  if (!Number.isFinite(value) || value <= 0) return '—'
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`
  return `${(value / (1024 * 1024)).toFixed(1)} MB`
}
