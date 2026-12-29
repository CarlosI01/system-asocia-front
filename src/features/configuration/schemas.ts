import { z } from 'zod'

export const configurationSchema = z.object({
  montoAportacionMensual: z
    .string()
    .trim()
    .regex(/^\d{1,12}(\.\d{1,2})?$/, 'Usa un número positivo con hasta 2 decimales.')
    .refine((value) => Number(value) > 0, 'El monto debe ser mayor que cero.'),
  permiteExcepcionMonto: z.boolean(),
  mesCierreAnual: z.coerce.number().int().min(1, 'Selecciona un mes válido.').max(12),
  montoMinimoFondoVoluntario: z
    .string()
    .trim()
    .regex(/^\d{1,12}(\.\d{1,2})?$/, 'Usa un número positivo con hasta 2 decimales.')
    .refine((value) => Number(value) >= 0, 'El monto no puede ser negativo.'),
  reason: z.string().trim().max(500).optional(),
})

export type ConfigurationForm = z.infer<typeof configurationSchema>

const moneyText = z
  .string()
  .trim()
  .regex(/^\d{1,12}(\.\d{1,2})?$/, 'Usa un número positivo con hasta 2 decimales.')

export const institutionalConfigurationSchema = configurationSchema.extend({
  montoAportacionInicial: moneyText.refine(
    (value) => Number(value) >= 0,
    'El monto del Aporte Inicial no puede ser negativo.',
  ),
  montoGastoAdministrativo: moneyText.refine(
    (value) => Number(value) >= 0,
    'El gasto administrativo no puede ser negativo.',
  ),
  montoGastoAdministrativoAhorroMensual: moneyText.refine(
    (value) => Number(value) >= 0,
    'El gasto administrativo por ahorro mensual no puede ser negativo.',
  ),
  plazoMinimoRetiroAhorroDias: z.coerce
    .number()
    .int('Usa un número entero de días.')
    .min(0, 'No puede ser negativo.')
    .max(3650, 'Máximo 3650 días.'),
  montoMultaInasistenciaReunion: moneyText.refine(
    (value) => Number(value) >= 0,
    'La multa no puede ser negativa.',
  ),
  periodoVigenciaTasasAnio: z.coerce
    .number()
    .int('Usa un año de 4 dígitos.')
    .min(2000, 'Año inválido.')
    .max(2100, 'Año inválido.'),
  tasaInteresCreditoMensual: z
    .string()
    .trim()
    .regex(/^\d{1,3}(\.\d{1,4})?$/, 'Usa un porcentaje positivo con hasta 4 decimales.')
    .refine((value) => Number(value) >= 0 && Number(value) <= 100, {
      message: 'La tasa mensual debe estar entre 0% y 100%.',
    }),
  planillaLuzObligatoria: z.boolean(),
  textoAutorizacionCaja: z
    .string()
    .trim()
    .min(10, 'El texto de autorización debe tener al menos 10 caracteres.')
    .max(2000, 'Máximo 2000 caracteres.'),
  textoTerminosCondiciones: z
    .string()
    .trim()
    .min(10, 'El texto de términos y condiciones debe tener al menos 10 caracteres.')
    .max(2000, 'Máximo 2000 caracteres.'),
  comiteIntegrantes: z
    .array(
      z.object({
        nombre: z.string().trim().max(160, 'Máximo 160 caracteres.'),
        cedula: z.string().trim().max(40, 'Máximo 40 caracteres.'),
        cargo: z.string().trim().max(120, 'Máximo 120 caracteres.'),
      }),
    )
    .max(4, 'El PDF oficial admite hasta 4 integrantes del Comité.'),
  creditoGastosAdministrativos: moneyText.refine(
    (value) => Number(value) >= 0,
    'Los gastos administrativos del crédito no pueden ser negativos.',
  ),
  creditoDesgravamen: moneyText.refine(
    (value) => Number(value) >= 0,
    'El desgravamen no puede ser negativo.',
  ),
  creditoAutoridades: z.object({
    presidentaNombre: z.string().trim().max(160, 'Máximo 160 caracteres.'),
    presidentaCedula: z.string().trim().max(40, 'Máximo 40 caracteres.'),
    secretariaNombre: z.string().trim().max(160, 'Máximo 160 caracteres.'),
    secretariaCedula: z.string().trim().max(40, 'Máximo 40 caracteres.'),
    vocalNombre: z.string().trim().max(160, 'Máximo 160 caracteres.'),
    vocalCedula: z.string().trim().max(40, 'Máximo 40 caracteres.'),
    gerenteNombre: z.string().trim().max(160, 'Máximo 160 caracteres.'),
    gerenteCedula: z.string().trim().max(40, 'Máximo 40 caracteres.'),
  }),
  ciudadCredito: z
    .string()
    .trim()
    .min(2, 'La ciudad debe tener al menos 2 caracteres.')
    .max(120, 'Máximo 120 caracteres.'),
})

export type InstitutionalConfigurationForm = z.infer<typeof institutionalConfigurationSchema>

export const MONTH_OPTIONS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const
