import { z } from 'zod'

export const organizationSchema = z.object({
  legalName: z.string().trim().min(3, 'Ingresa la razón social.').max(180),
  displayName: z.string().trim().min(2, 'Ingresa el nombre visible.').max(140),
  timezone: z.string().trim().min(1, 'La zona horaria es obligatoria.').max(64),
  currency: z.string().trim().length(3, 'Usa un código ISO de 3 letras.').transform((value) => value.toUpperCase()),
  reason: z.string().trim().max(500).optional(),
})

export const settingsSchema = z.object({
  contributionAmount: z
    .string()
    .trim()
    .regex(/^\d{1,12}(\.\d{1,2})?$/, 'Monto inválido (máximo 2 decimales).'),
  dueDay: z.coerce.number().int().min(1, 'Entre 1 y 28.').max(28, 'Entre 1 y 28.'),
  graceDays: z.coerce.number().int().min(0).max(60),
  refundable: z.boolean(),
  finesEnabled: z.boolean(),
  fineAmount: z
    .string()
    .trim()
    .regex(/^\d{1,12}(\.\d{1,2})?$/, 'Monto inválido (máximo 2 decimales).'),
  mandatoryMeetingTypes: z.string().trim().min(1, 'Indica al menos un tipo de reunión.'),
  justificationDays: z.coerce.number().int().min(0).max(60),
  requiresApproval: z.boolean(),
  maxFailedLoginAttempts: z.coerce.number().int().min(1).max(20),
  lockoutMinutes: z.coerce.number().int().min(1).max(1440),
  reason: z.string().trim().max(500).optional(),
})

export const memberRolesSchema = z.object({
  roleCodes: z.array(z.string()).min(1, 'Selecciona al menos un rol.'),
  reason: z.string().trim().max(500).optional(),
})

export type OrganizationInput = z.infer<typeof organizationSchema>
export type SettingsInput = z.infer<typeof settingsSchema>
