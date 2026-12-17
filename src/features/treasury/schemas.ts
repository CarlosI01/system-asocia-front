import { z } from 'zod'

const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato YYYY-MM-DD.')
  .optional()
  .or(z.literal(''))

export const fundCodes = ['savings', 'insurance', 'loan', 'fine'] as const
export const movementTypes = ['deposit', 'withdrawal', 'income', 'expense'] as const
export const paymentMethods = ['cash', 'bank_transfer', 'bank_deposit', 'card', 'check', 'other'] as const

export const movementSchema = z
  .object({
    fund: z.enum(fundCodes),
    type: z.enum(movementTypes),
    amount: z.string().trim().regex(/^\d+(\.\d{1,2})?$/, 'Monto inválido (máximo 2 decimales).'),
    description: z.string().trim().min(3, 'Describe el movimiento.').max(500),
    memberId: z.string().uuid('Socio inválido.').optional().or(z.literal('')),
    occurredAt: isoDate,
    method: z.enum(paymentMethods),
    externalReference: z.string().trim().max(120).optional().or(z.literal('')),
    note: z.string().trim().max(1000).optional().or(z.literal('')),
  })
  .refine((value) => !value.memberId || (value.fund === 'savings' && (value.type === 'deposit' || value.type === 'withdrawal')), {
    message: 'Los movimientos por socio solo aplican al fondo de ahorro en depósito o retiro.',
    path: ['memberId'],
  })

export type MovementForm = z.infer<typeof movementSchema>
