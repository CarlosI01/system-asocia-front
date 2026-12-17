import { useMutation, useQueryClient } from '@tanstack/react-query'
import { clearSession } from '@/lib/session'
import { useAuthStore } from '@/stores/useAuthStore'
import {
  changePassword,
  forgotPassword,
  login,
  logout,
  register,
  resetPassword,
  type ResetPasswordPayload,
} from '@/features/auth/api'
import type { ChangePasswordInput, ForgotPasswordInput, LoginInput, RegisterInput } from '@/features/auth/schemas'

export const authKeys = {
  all: ['auth'] as const,
  me: () => [...authKeys.all, 'me'] as const,
}

export function useLogin() {
  const queryClientInstance = useQueryClient()
  const setSession = useAuthStore((state) => state.setSession)

  return useMutation({
    mutationFn: (input: LoginInput) => login(input),
    onMutate: () => {
      // Evita mostrar caché de una sesión anterior. Se limpia antes de navegar
      // para no cancelar las consultas que monta el panel autenticado.
      queryClientInstance.clear()
    },
    onSuccess: (session) => {
      setSession(session)
    },
  })
}

export function useRegister() {
  const queryClientInstance = useQueryClient()
  const setSession = useAuthStore((state) => state.setSession)

  return useMutation({
    mutationFn: (input: RegisterInput) => register(input),
    onMutate: () => {
      queryClientInstance.clear()
    },
    onSuccess: (session) => {
      setSession(session)
    },
  })
}

export function useLogout() {
  return useMutation({
    mutationFn: () => logout(),
    onSettled: () => {
      // Obligatorio incluso si el servidor falla: no dejamos sesión ni caché local.
      clearSession()
    },
  })
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: (input: ForgotPasswordInput) => forgotPassword(input),
  })
}

export function useResetPassword() {
  return useMutation({
    mutationFn: (input: ResetPasswordPayload) => resetPassword(input),
    onSuccess: () => {
      // El backend revoca todas las sesiones y refresh tokens al restablecer.
      clearSession()
    },
  })
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (input: ChangePasswordInput) => changePassword(input),
  })
}
