import { z } from 'zod'

const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato YYYY-MM-DD.')
  .optional()
  .or(z.literal(''))

const money = z.string().trim().regex(/^\d+(\.\d{1,2})?$/, 'Monto inválido (máximo 2 decimales).')
const moneyOptional = z.string().trim().regex(/^\d+(\.\d{1,2})?$/, 'Monto inválido.').optional().or(z.literal(''))

export const policySchema = z.object({
  code: z.string().trim().min(2, 'Código requerido.').max(40),
  name: z.string().trim().min(3, 'Nombre requerido.').max(120),
  description: z.string().trim().max(2000).optional().or(z.literal('')),
  minAmount: money,
  maxAmount: money,
  minTermMonths: z.coerce.number().int().min(1).max(600),
  maxTermMonths: z.coerce.number().int().min(1).max(600),
  interestRatePercent: z.string().trim().regex(/^\d+(\.\d{1,6})?$/, 'Tasa inválida.'),
  interestRatePeriod: z.enum(['annual', 'monthly']),
  amortizationMethod: z.enum(['french', 'constant_principal', 'simple_interest', 'outstanding_balance']),
  paymentFrequencyMonths: z.coerce.number().int().refine((value) => [1, 2, 3, 6, 12].includes(value), 'Frecuencia inválida.'),
  minMembershipMonths: z.coerce.number().int().min(0).max(600),
  minContributionMonths: z.coerce.number().int().min(0).max(600),
  contributionLookbackMonths: z.coerce.number().int().min(1).max(120),
  maxActiveLoans: z.coerce.number().int().min(1).max(20),
  requireGuarantor: z.boolean(),
  limitBySavings: z.boolean(),
  savingsMultiplier: moneyOptional,
  limitByPaymentCapacity: z.boolean(),
  paymentCapacityRatio: z.string().trim().regex(/^\d+(\.\d{1,6})?$/, 'Factor inválido.'),
})

export const eligibilitySchema = z.object({
  memberId: z.string().uuid('Selecciona un socio.'),
  policyId: z.string().uuid('Selecciona una política.'),
  termMonths: z.coerce.number().int().min(1).max(600),
  amount: money,
  monthlyIncome: moneyOptional,
  monthlyExpenses: moneyOptional,
  monthlyDebts: moneyOptional,
  cutoffDate: isoDate,
})

export const applicationSchema = z.object({
  memberId: z.string().uuid('Selecciona un socio.'),
  policyId: z.string().uuid('Selecciona una política.'),
  amount: money,
  termMonths: z.coerce.number().int().min(1).max(600),
  purpose: z.string().trim().min(3, 'Describe el destino del crédito.').max(1000),
  monthlyIncome: moneyOptional,
  monthlyExpenses: moneyOptional,
  monthlyDebts: moneyOptional,
  observations: z.string().trim().max(2000).optional().or(z.literal('')),
  submit: z.boolean(),
})

export const loanPaymentSchema = z.object({
  amount: money,
  method: z.enum(['cash', 'bank_transfer', 'bank_deposit', 'card', 'check', 'other']),
  paidAt: isoDate,
  externalReference: z.string().trim().max(120).optional().or(z.literal('')),
  note: z.string().trim().max(1000).optional().or(z.literal('')),
})

export const extensionRequestSchema = z.object({
  reason: z.string().trim().min(5, 'Describe el motivo de la prórroga (mínimo 5 caracteres).').max(4000),
  requestedDueOn: isoDate,
  documentReference: z.string().trim().max(160).optional().or(z.literal('')),
})

export type PolicyForm = z.infer<typeof policySchema>
export type ExtensionRequestForm = z.infer<typeof extensionRequestSchema>
export type EligibilityForm = z.infer<typeof eligibilitySchema>
export type ApplicationForm = z.infer<typeof applicationSchema>
export type LoanPaymentForm = z.infer<typeof loanPaymentSchema>
