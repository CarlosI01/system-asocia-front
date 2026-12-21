import { z } from 'zod'

/* ------------------------------------------------------------------ */
/* Catálogos y validaciones compartidas del Módulo 1 de Socios         */
/* ------------------------------------------------------------------ */

export const memberStatusValues = [
  'pending',
  'active',
  'warning',
  'suspended',
  'withdrawn',
  'deceased',
  'inactivo_liquidado',
] as const

/**
 * Estados operativos del selector de alta/edición:
 * - Activo -> `active` (enum real de core.member_status).
 * - Inactivo -> `withdrawn` (baja/retiro; permite reingreso a `active`).
 * No se crean estados nuevos: `inactivo_liquidado` queda reservado para liquidaciones.
 */
export const memberOperationalStatusValues = ['active', 'withdrawn'] as const
export const memberTerminalStatusValues = ['deceased', 'inactivo_liquidado'] as const

export const memberIdentityTypes = ['CEDULA', 'PASAPORTE', 'RUC'] as const
export type MemberIdentityType = (typeof memberIdentityTypes)[number]

export const memberIdentityLabels: Record<MemberIdentityType, string> = {
  CEDULA: 'Cédula',
  PASAPORTE: 'Pasaporte',
  RUC: 'RUC',
}

export const MEMBER_CEDULA_PDF_MAX_BYTES = 5 * 1024 * 1024
export const MEMBER_PLANILLA_LUZ_MAX_BYTES = 5 * 1024 * 1024
export const MEMBER_PLANILLA_LUZ_ACCEPT = 'application/pdf,image/jpeg,image/png,image/webp,.pdf,.jpg,.jpeg,.png,.webp'

export const DEFAULT_AUTHORIZATION_TEXT =
  'Autorizo a la Caja de Ahorro de la Asociación 15 de Septiembre a solicitar, verificar, conservar y tratar mi información personal y financiera para la gestión de mi membresía, ahorros, créditos y demás servicios institucionales.'
export const DEFAULT_TERMS_TEXT =
  'He leído y acepto los términos y condiciones de la Caja de Ahorro.'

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

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const authorizationCheckbox = z
  .boolean()
  .refine((value) => value, 'Debes autorizar a la Caja de Ahorro para continuar.')

const termsCheckbox = z
  .boolean()
  .refine((value) => value, 'Debes leer y aceptar los términos y condiciones de la Caja de Ahorro.')

const memberBaseSchema = z.object({
  givenNames: z.string().trim().min(1, 'Los nombres son obligatorios.').max(140),
  familyNames: z.string().trim().min(1, 'Los apellidos son obligatorios.').max(140),
  birthDate: isoDateRequired.refine(
    (value) => isAtLeast18(value),
    'El socio debe tener al menos 18 años cumplidos.',
  ),
  birthPlace: optionalText(160),
  nationality: optionalText(80),
  occupation: optionalText(160),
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
  city: optionalText(120),
  province: optionalText(120),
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
  isSocio15Septiembre: z.enum(['si', 'no', ''], {
    message: 'Indica si es socio de la asociación 15 de septiembre.',
  }),
  representedByMemberId: optionalText(64),
  beneficiaryFullName: optionalText(280),
  beneficiaryIdentityNumber: optionalText(10),
  beneficiaryRelationship: optionalText(80),
  authorizationAccepted: authorizationCheckbox,
  termsAccepted: termsCheckbox,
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

function validateRepresentative(
  data: { isSocio15Septiembre?: string; representedByMemberId?: string },
  ctx: z.RefinementCtx,
): void {
  if (data.isSocio15Septiembre !== 'no') return

  const representativeId = data.representedByMemberId?.trim() ?? ''
  if (!representativeId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['representedByMemberId'],
      message: 'Selecciona al socio que lo(a) representa.',
    })
    return
  }

  if (!uuidPattern.test(representativeId)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['representedByMemberId'],
      message: 'Selecciona un socio válido del padrón.',
    })
  }
}

export const createMemberSchema = memberBaseSchema
  .extend({
    birthPlace: z.string().trim().min(2, 'El lugar de nacimiento es obligatorio.').max(160),
    nationality: z.string().trim().min(2, 'La nacionalidad es obligatoria.').max(80),
    occupation: z.string().trim().min(2, 'La actividad laboral es obligatoria.').max(160),
    address: z.string().trim().min(5, 'La dirección es obligatoria.').max(300),
    city: z.string().trim().min(2, 'La ciudad es obligatoria.').max(120),
    province: z.string().trim().min(2, 'La provincia es obligatoria.').max(120),
    isSocio15Septiembre: z.enum(['si', 'no'], {
      message: 'Indica si es socio de la asociación 15 de septiembre.',
    }),
    beneficiaryFullName: z
      .string()
      .trim()
      .min(2, 'Los nombres y apellidos del beneficiario son obligatorios.')
      .max(280),
    beneficiaryIdentityNumber: z
      .string()
      .trim()
      .regex(/^\d{10}$/, 'La cédula del beneficiario debe tener exactamente 10 dígitos numéricos.'),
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
  .superRefine((data, ctx) => {
    validateDocumentNumber(data, ctx)
    validateRepresentative(data, ctx)
  })

export const updateMemberSchema = memberBaseSchema
  .extend({
    status: z.enum(memberStatusValues),
    version: z.coerce.number().int().min(1),
  })
  .superRefine((data, ctx) => {
    validateDocumentNumber(data, ctx)
    validateRepresentative(data, ctx)

    const beneficiaryName = data.beneficiaryFullName?.trim() ?? ''
    const beneficiaryIdentity = data.beneficiaryIdentityNumber?.trim() ?? ''

    if (beneficiaryName || beneficiaryIdentity) {
      if (beneficiaryName.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['beneficiaryFullName'],
          message: 'Ingresa los nombres y apellidos del beneficiario.',
        })
      }
      if (!/^\d{10}$/.test(beneficiaryIdentity)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['beneficiaryIdentityNumber'],
          message: 'La cédula del beneficiario debe tener exactamente 10 dígitos numéricos.',
        })
      }
    }
  })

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
  const beneficiaryFullName = input.beneficiaryFullName?.trim() ?? ''
  const beneficiaryIdentityNumber = input.beneficiaryIdentityNumber
    ?.replace(/\D/g, '')
    .slice(0, 10)

  const payload: Record<string, unknown> = {
    givenNames: input.givenNames.trim(),
    familyNames: input.familyNames.trim(),
    email: input.email.trim().toLowerCase(),
    phone: input.phone.replace(/\D/g, ''),
    address: input.address?.trim() || undefined,
    city: input.city?.trim() || undefined,
    province: input.province?.trim() || undefined,
    birthPlace: input.birthPlace?.trim() || undefined,
    nationality: input.nationality?.trim() || undefined,
    occupation: input.occupation?.trim() || undefined,
    identityType,
    identityNumber: normalizeDocumentNumberInput(identityType, input.identityNumber),
    birthDate: input.birthDate,
    isSocio15Septiembre:
      input.isSocio15Septiembre === 'si'
        ? true
        : input.isSocio15Septiembre === 'no'
          ? false
          : undefined,
    representedByMemberId:
      input.isSocio15Septiembre === 'no'
        ? input.representedByMemberId?.trim() || undefined
        : undefined,
    beneficiary:
      beneficiaryFullName && beneficiaryIdentityNumber
        ? {
            fullName: beneficiaryFullName,
            identityNumber: beneficiaryIdentityNumber,
            relationship: input.beneficiaryRelationship?.trim() || undefined,
          }
        : undefined,
    authorizationAccepted: input.authorizationAccepted,
    termsAccepted: input.termsAccepted,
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
    payload.status = (input as UpdateMemberForm).status
    payload.version = (input as UpdateMemberForm).version
  }

  return Object.fromEntries(
    Object.entries(payload).filter(([, value]) => value !== undefined),
  )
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

/**
 * Valida la planilla de luz (PDF o imagen JPG/PNG/WEBP) antes de subirla.
 */
export function validatePlanillaLuzFile(file: File): string | null {
  const name = file.name.toLowerCase()
  const contentType = file.type.toLowerCase()

  const isPdf = contentType === 'application/pdf' && name.endsWith('.pdf')
  const isJpeg =
    (contentType === 'image/jpeg' || contentType === 'image/jpg') &&
    (name.endsWith('.jpg') || name.endsWith('.jpeg'))
  const isPng = contentType === 'image/png' && name.endsWith('.png')
  const isWebp = contentType === 'image/webp' && name.endsWith('.webp')

  if (!isPdf && !isJpeg && !isPng && !isWebp) {
    return 'La planilla de luz debe ser un archivo PDF o una imagen (JPG, PNG o WEBP).'
  }
  if (file.size <= 0) return 'El archivo de la planilla de luz está vacío.'
  if (file.size > MEMBER_PLANILLA_LUZ_MAX_BYTES) {
    return 'La planilla de luz no puede superar los 5 MB.'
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
