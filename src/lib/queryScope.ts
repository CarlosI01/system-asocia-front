import { useAuthStore } from '@/stores/useAuthStore'

/**
 * Clave de alcance para TanStack Query. Incluye usuario y roles efectivos para
 * que un cambio de sesión nunca reutilice caché de otro usuario/rol.
 */
export function useQueryScope(): string {
  const userId = useAuthStore((state) => state.user?.id ?? 'anon')
  const roles = useAuthStore((state) => state.roles)
  const roleSignature = [...roles].sort().join('|') || 'no-roles'
  return `${userId}:${roleSignature}`
}

export function queryScope(userId: string | undefined, roles: string[]): string {
  return `${userId ?? 'anon'}:${[...roles].sort().join('|') || 'no-roles'}`
}
