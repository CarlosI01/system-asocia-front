import { z, type ZodError } from 'zod'

export type AuthScreen = 'login' | 'register' | 'forgot'

export type AuthFormValues = {
  name: string
  email: string
  password: string
  confirmPassword: string
}

export type FieldErrors<T extends string> = Partial<Record<T, string>>
export type AuthFormErrors = FieldErrors<keyof AuthFormValues>

const emailField = z
  .string()
  .trim()
  .min(1, 'El correo electrónico es obligatorio.')
  .max(254, 'El correo electrónico es demasiado largo.')
  .email('Ingresa un correo electrónico válido.')
  .transform((value) => value.toLowerCase())

const loginPasswordField = z
  .string()
  .min(1, 'La contraseña es obligatoria.')
  .max(72, 'La contraseña no puede superar 72 caracteres.')

const newPasswordField = z
  .string()
  .min(8, 'Usa al menos 8 caracteres.')
  .max(72, 'La contraseña no puede superar 72 caracteres.')
  .regex(/[A-Za-z]/, 'Incluye al menos una letra.')
  .regex(/\d/, 'Incluye al menos un número.')

export const loginSchema = z.object({
  email: emailField,
  password: loginPasswordField,
})

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'El nombre debe tener al menos 2 caracteres.')
      .max(160, 'El nombre no puede superar 160 caracteres.'),
    email: emailField,
    password: newPasswordField,
    confirmPassword: z.string().min(1, 'Confirma tu contraseña.'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Las contraseñas no coinciden.',
    path: ['confirmPassword'],
  })

export const forgotPasswordSchema = z.object({
  email: emailField,
})

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(1, 'El token de recuperación es obligatorio.'),
    password: newPasswordField,
    confirmPassword: z.string().min(1, 'Confirma tu contraseña.'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Las contraseñas no coinciden.',
    path: ['confirmPassword'],
  })

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Escribe tu contraseña actual.'),
    newPassword: newPasswordField,
    confirmPassword: z.string().min(1, 'Confirma tu nueva contraseña.'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    message: 'Las contraseñas no coinciden.',
    path: ['confirmPassword'],
  })
  .refine((values) => values.newPassword !== values.currentPassword, {
    message: 'La nueva contraseña debe ser diferente a la actual.',
    path: ['newPassword'],
  })

export type LoginInput = z.infer<typeof loginSchema>
export type RegisterInput = z.infer<typeof registerSchema>
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>

/**
 * Convierte los issues de Zod en errores por campo para los formularios
 * controlados de la capa de autenticación.
 */
export function zodFieldErrors<T extends string>(
  error: ZodError,
  fields: readonly T[],
): Partial<Record<T, string>> {
  const errors: Partial<Record<T, string>> = {}
  const allowed = new Set<string>(fields)

  for (const issue of error.issues) {
    const key = issue.path[0]
    if (typeof key !== 'string' || !allowed.has(key)) continue
    if (!errors[key as T]) errors[key as T] = issue.message
  }

  return errors
}
