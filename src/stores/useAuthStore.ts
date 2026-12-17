import { create } from 'zustand'
import type { AuthSession, AuthUser } from '@/types/auth'

type AuthState = {
  user: AuthUser | null
  accessToken: string | null
  refreshToken: string | null
  roles: string[]
  permissions: string[]
  isAuthenticated: boolean
  setSession: (session: AuthSession) => void
  setTokens: (tokens: { accessToken: string; refreshToken?: string | null }) => void
  can: (permission: string) => boolean
  canAny: (permissions: readonly string[]) => boolean
  reset: () => void
}

const anonymousState = {
  user: null,
  accessToken: null,
  refreshToken: null,
  roles: [] as string[],
  permissions: [] as string[],
  isAuthenticated: false,
}

const ADMIN_ROLE = 'admin'

function normalizeList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

/**
 * Sesión exclusivamente en memoria. Deliberadamente no se usa `persist`:
 * el access token no se escribe en localStorage/sessionStorage y, al recargar,
 * el usuario vuelve a autenticarse (o el refresh token se obtiene por un canal
 * seguro cuando el backend migre a cookie HttpOnly).
 */
export const useAuthStore = create<AuthState>((set, get) => ({
  ...anonymousState,

  setSession: (session) => {
    const roles = normalizeList(session.user.roles)
    const permissions = normalizeList(session.user.permissions)

    set({
      user: session.user,
      accessToken: session.accessToken,
      refreshToken: session.refreshToken ?? null,
      roles,
      permissions,
      isAuthenticated: Boolean(session.accessToken),
    })
  },

  setTokens: ({ accessToken, refreshToken }) => {
    set((state) => ({
      accessToken,
      refreshToken: refreshToken ?? state.refreshToken,
      // Nunca se declara autenticado sin usuario: evita que un refresh tardío
      // "resucite" una sesión que ya fue cerrada.
      isAuthenticated: Boolean(accessToken && state.user),
    }))
  },

  can: (permission) => {
    const { roles, permissions } = get()
    if (!permission) return false
    // El backend trata `admin` como comodín; el cliente replica la misma regla
    // solo para la experiencia de usuario. La autorización real es del servidor.
    return roles.includes(ADMIN_ROLE) || permissions.includes(permission)
  },

  canAny: (required) => {
    if (required.length === 0) return false
    const { roles, permissions } = get()
    if (roles.includes(ADMIN_ROLE)) return true
    return required.some((permission) => permissions.includes(permission))
  },

  reset: () => {
    set({ ...anonymousState, roles: [], permissions: [] })
  },
}))
