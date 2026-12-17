import { z } from 'zod'

const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato YYYY-MM-DD.')
  .optional()
  .or(z.literal(''))

const money = z.string().trim().regex(/^\d+(\.\d{1,2})?$/, 'Monto inválido (máximo 2 decimales).')
const optionalMoney = z.string().trim().regex(/^\d+(\.\d{1,2})?$/, 'Monto inválido.').optional().or(z.literal(''))

export const coverageSchema = z.object({
  code: z.string().trim().min(2, 'Código requerido.').max(40),
  name: z.string().trim().min(3, 'Nombre requerido.').max(140),
  coverageKind: z.string().trim().min(2).max(35),
  insurerName: z.string().trim().max(160).optional().or(z.literal('')),
  premiumAmount: z.string().trim().regex(/^\d+(\.\d{1,4})?$/, 'Prima inválida.'),
  fixedDeathBenefit: optionalMoney,
  coverageDurationMonths: z.coerce.number().int().min(1).max(600).optional(),
  effectiveFrom: isoDate,
  active: z.boolean(),
})

export const policySchema = z.object({
  memberId: z.string().uuid('Selecciona un socio.'),
  programVersionId: z.string().uuid('Selecciona una versión del plan.'),
  startsOn: isoDate,
  endsOn: isoDate,
  status: z.enum(['pending', 'active']),
})

export const beneficiarySchema = z.object({
  memberId: z.string().uuid('Selecciona un socio.'),
  givenNames: z.string().trim().min(1, 'Nombres requeridos.').max(140),
  familyNames: z.string().trim().min(1, 'Apellidos requeridos.').max(140),
  relationship: z.string().trim().min(2, 'Indica la relación.').max(40),
  allocationPercent: z.string().trim().regex(/^\d+(\.\d{1,2})?$/, 'Porcentaje inválido.'),
  identityType: z.string().trim().max(24).optional().or(z.literal('')),
  identityNumber: z.string().trim().max(40).optional().or(z.literal('')),
  birthDate: isoDate,
})

export const claimSchema = z.object({
  memberId: z.string().uuid('Selecciona un socio.'),
  coverageId: z.string().uuid('Selecciona una póliza.'),
  claimType: z.string().trim().min(2, 'Indica el tipo de reclamo.').max(30),
  occurredOn: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha requerida.'),
  requestedAmount: money,
  reason: z.string().trim().min(3, 'Describe el reclamo.').max(2000),
})

export type CoverageForm = z.infer<typeof coverageSchema>
export type PolicyForm = z.infer<typeof policySchema>
export type BeneficiaryForm = z.infer<typeof beneficiarySchema>
export type ClaimForm = z.infer<typeof claimSchema>
