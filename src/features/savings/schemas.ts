import { z } from 'zod'

const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato YYYY-MM-DD.')
  .optional()
  .or(z.literal(''))

const requiredIsoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato YYYY-MM-DD.')

export const paymentMethods = ['cash', 'bank_transfer', 'bank_deposit', 'card', 'check', 'other'] as const

export const savingsAccountTypes = [
  'contribution_certificate',
  'ordinary_savings',
  'voluntary_credit_fund',
] as const

export const savingsAccountLabels: Record<(typeof savingsAccountTypes)[number], string> = {
  contribution_certificate: 'Certificados de Aportación',
  ordinary_savings: 'Fondo de la Caja',
  voluntary_credit_fund: 'Ahorro Anual',
}

export const accountMovementMethods = ['cash', 'bank_transfer'] as const

export const permanenceCommitments = ['free', '90', '180', '360'] as const

export const permanenceCommitmentLabels: Record<(typeof permanenceCommitments)[number], string> = {
  free: 'Libre / Según liquidez',
  '90': '90 días',
  '180': '180 días',
  '360': '360 días',
}

export const accountMovementSchema = z
  .object({
    memberId: z.string().uuid('Selecciona un socio.'),
    accountType: z.enum(savingsAccountTypes),
    direction: z.enum(['deposit', 'withdrawal']),
    amount: z
      .string()
      .trim()
      .regex(/^\d+(\.\d{1,2})?$/, 'Monto inválido (máximo 2 decimales).')
      .refine((value) => Number(value) > 0, 'El monto debe ser mayor que cero.'),
    method: z.enum(accountMovementMethods),
    valueDate: requiredIsoDate,
    period: z
      .string()
      .trim()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Usa el formato YYYY-MM.')
      .optional()
      .or(z.literal('')),
    externalReference: z.string().trim().max(120).optional().or(z.literal('')),
    commitment: z.enum(permanenceCommitments).optional().or(z.literal('')),
    note: z.string().trim().max(1000).optional().or(z.literal('')),
  })
  .refine(
    (value) => value.method !== 'bank_transfer' || Boolean(value.externalReference?.trim()),
    {
      path: ['externalReference'],
      message: 'Ingresa el número de referencia o comprobante bancario para transferencias.',
    },
  )

export type AccountMovementForm = z.infer<typeof accountMovementSchema>

export const contributionSchema = z.object({
  memberId: z.string().uuid('Selecciona un socio.'),
  period: z.string().trim().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Usa el formato YYYY-MM.'),
  amount: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, 'Monto inválido (máximo 2 decimales).')
    .refine((value) => Number(value) > 0, 'El monto debe ser mayor que cero.'),
  method: z.enum(paymentMethods),
  paidAt: isoDate,
  externalReference: z.string().trim().max(120).optional().or(z.literal('')),
  note: z.string().trim().max(1000).optional().or(z.literal('')),
  confirmed: z.boolean(),
})

export const voluntaryFundMovementSchema = z.object({
  memberId: z.string().uuid('Selecciona un socio.'),
  amount: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, 'Monto inválido (máximo 2 decimales).')
    .refine((value) => Number(value) > 0, 'El monto debe ser mayor que cero.'),
  method: z.enum(paymentMethods),
  occurredAt: isoDate,
  externalReference: z.string().trim().max(120).optional().or(z.literal('')),
  note: z.string().trim().max(1000).optional().or(z.literal('')),
})

export type VoluntaryFundMovementForm = z.infer<typeof voluntaryFundMovementSchema>

export const reverseContributionSchema = z.object({
  receiptId: z.string().uuid('El comprobante debe ser un UUID.'),
  reason: z.string().trim().min(3, 'Indica el motivo del reverso.').max(500),
  reversedAt: isoDate,
})

export type ContributionForm = z.infer<typeof contributionSchema>
export type ReverseContributionForm = z.infer<typeof reverseContributionSchema>
