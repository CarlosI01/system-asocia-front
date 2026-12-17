import { apiClient } from '@/lib/apiClient'
import { clearSession } from '@/lib/session'
import type { AuthSession, ChangePasswordResponse } from '@/types/auth'
import type { ChangePasswordInput, ForgotPasswordInput, LoginInput, RegisterInput } from '@/features/auth/schemas'

const PUBLIC_OPTIONS = { auth: false, skipAuthRefresh: true } as const

export function login(input: LoginInput): Promise<AuthSession> {
  return apiClient.post<AuthSession>('/auth/login', input, PUBLIC_OPTIONS)
}

export function register(input: RegisterInput): Promise<AuthSession> {
  const { name, email, password } = input
  return apiClient.post<AuthSession>('/auth/register', { name, email, password }, PUBLIC_OPTIONS)
}

export async function logout(): Promise<void> {
  try {
    await apiClient.post<void>('/auth/logout')
  } finally {
    // Aunque el servidor no responda, la sesión local y la caché se destruyen.
    clearSession()
  }
}

export type ForgotPasswordResult = {
  /** Solo en desarrollo: el backend expone `X-Password-Reset-Token`. */
  devResetToken?: string
}

export async function forgotPassword(input: ForgotPasswordInput): Promise<ForgotPasswordResult> {
  const response = await apiClient.raw('/auth/forgot-password', {
    method: 'POST',
    body: input,
    ...PUBLIC_OPTIONS,
  })

  return {
    devResetToken: response.headers.get('X-Password-Reset-Token') ?? undefined,
  }
}

export type ResetPasswordPayload = {
  token: string
  password: string
}

export function resetPassword(input: ResetPasswordPayload): Promise<void> {
  return apiClient.post<void>(
    '/auth/reset-password',
    { token: input.token, password: input.password },
    PUBLIC_OPTIONS,
  )
}

export function changePassword(input: ChangePasswordInput): Promise<ChangePasswordResponse> {
  return apiClient.post<ChangePasswordResponse>('/auth/change-password', {
    currentPassword: input.currentPassword,
    newPassword: input.newPassword,
  })
}
