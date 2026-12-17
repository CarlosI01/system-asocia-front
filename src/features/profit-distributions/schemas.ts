import { z } from 'zod'

export const profitDistributionSchema = z.object({
  period: z.string().trim().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Usa el formato YYYY-MM.'),
  totalAmount: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, 'Monto inválido (máximo 2 decimales).')
    .refine((value) => Number(value) > 0, 'El monto debe ser mayor que cero.'),
  notes: z.string().trim().max(2000).optional().or(z.literal('')),
})

export type ProfitDistributionForm = z.infer<typeof profitDistributionSchema>
