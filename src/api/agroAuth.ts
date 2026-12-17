import { apiClient } from '@/lib/apiClient'
import type { AuthSession, ChangePasswordResponse } from '@/types/auth'

const PUBLIC_OPTIONS = { auth: false, skipAuthRefresh: true } as const

/** Inicia sesión con correo, usuario o cédula contra `/auth/login`. */
export function loginWithIdentifier(identifier: string, password: string): Promise<AuthSession> {
  return apiClient.post<AuthSession>(
    '/auth/login',
    { identifier: identifier.trim(), password },
    PUBLIC_OPTIONS,
  )
}

export async function forgotPasswordRequest(email: string): Promise<{ devResetToken?: string }> {
  const response = await apiClient.raw('/auth/forgot-password', {
    method: 'POST',
    body: { email: email.trim().toLowerCase() },
    ...PUBLIC_OPTIONS,
  })
  return { devResetToken: response.headers.get('X-Password-Reset-Token') ?? undefined }
}

export function changePasswordRequest(
  currentPassword: string,
  newPassword: string,
): Promise<ChangePasswordResponse> {
  return apiClient.post<ChangePasswordResponse>('/auth/change-password', {
    currentPassword,
    newPassword,
  })
}
