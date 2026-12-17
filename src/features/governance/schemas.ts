import { z } from 'zod'

const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato YYYY-MM-DD.')
  .optional()
  .or(z.literal(''))

const isoDateTime = z.string().trim().min(10, 'Indica fecha y hora.').refine((value) => !Number.isNaN(Date.parse(value)), 'Fecha y hora inválidas.')

export const activitySchema = z.object({
  title: z.string().trim().min(3, 'Título requerido.').max(180),
  detail: z.string().trim().max(8000).optional().or(z.literal('')),
  priority: z.enum(['low', 'normal', 'high', 'urgent']),
  dueAt: z.string().trim().optional().or(z.literal('')),
  assigneeIds: z.array(z.string()),
})

export const meetingSchema = z.object({
  title: z.string().trim().min(3, 'Título requerido.').max(180),
  meetingType: z.string().trim().min(2, 'Tipo requerido.').max(35),
  startsAt: isoDateTime,
  mode: z.enum(['in_person', 'virtual', 'hybrid']),
  location: z.string().trim().max(250).optional().or(z.literal('')),
  description: z.string().trim().max(8000).optional().or(z.literal('')),
  agenda: z.string().trim().optional().or(z.literal('')),
  confirmationDeadline: z.string().trim().optional().or(z.literal('')),
  inviteeIds: z.array(z.string()),
})

export const closeMeetingSchema = z.object({
  minutes: z.string().trim().min(3, 'La minuta es obligatoria.').max(50000),
  agreements: z.string().trim().optional().or(z.literal('')),
  generateFines: z.boolean(),
  minutesPublic: z.boolean(),
})

export const respondMeetingSchema = z.object({
  response: z.enum(['confirm', 'cannot-attend']),
  justification: z.string().trim().max(4000).optional().or(z.literal('')),
})

export const justificationSchema = z.object({
  meetingId: z.string().uuid('Selecciona una reunión.'),
  memberId: z.string().uuid().optional().or(z.literal('')),
  explanation: z.string().trim().min(5, 'Explica el motivo.').max(4000),
})

export const reviewJustificationSchema = z.object({
  decision: z.enum(['approve', 'reject']),
  note: z.string().trim().min(3, 'Indica una nota.').max(2000),
})

export const fineRulesSchema = z.object({
  enabled: z.boolean(),
  fineAmount: z.string().trim().regex(/^\d+(\.\d{1,2})?$/, 'Monto inválido.'),
  mandatoryMeetingTypes: z.string().trim().min(1, 'Indica al menos un tipo.'),
  justificationDays: z.coerce.number().int().min(0).max(365),
  requiresApproval: z.boolean(),
})

export const payFineSchema = z.object({
  amount: z.string().trim().regex(/^\d+(\.\d{1,2})?$/, 'Monto inválido.'),
  method: z.enum(['cash', 'bank_transfer', 'bank_deposit', 'card', 'check', 'other']),
  paidAt: isoDate,
  externalReference: z.string().trim().max(120).optional().or(z.literal('')),
})

export const exemptFineSchema = z.object({
  reason: z.string().trim().min(3, 'Indica el motivo.').max(2000),
})

export type ActivityForm = z.infer<typeof activitySchema>
export type MeetingForm = z.infer<typeof meetingSchema>
export type CloseMeetingForm = z.infer<typeof closeMeetingSchema>
export type RespondMeetingForm = z.infer<typeof respondMeetingSchema>
export type JustificationForm = z.infer<typeof justificationSchema>
export type FineRulesForm = z.infer<typeof fineRulesSchema>
export type PayFineForm = z.infer<typeof payFineSchema>
