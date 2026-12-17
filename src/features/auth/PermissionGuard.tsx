import type { ReactNode } from 'react'
import { useAuthStore } from '@/stores/useAuthStore'

type PermissionGuardProps = {
  /** Permiso o lista de permisos reales del backend (p. ej. `members.manage`). */
  permissions: string | readonly string[]
  /** `any` (por defecto) exige uno; `all` exige todos. */
  mode?: 'any' | 'all'
  fallback?: ReactNode
  children: ReactNode
}

/**
 * Guard de permisos de UI. No sustituye la autorización del backend: solo
 * evita renderizar acciones para las que el usuario no tiene permiso efectivo.
 * El rol `admin` es comodín, igual que en `requirePermission` del servidor.
 */
export function PermissionGuard({
  permissions,
  mode = 'any',
  fallback = null,
  children,
}: PermissionGuardProps) {
  const can = useAuthStore((state) => state.can)
  const canAny = useAuthStore((state) => state.canAny)
  const required = typeof permissions === 'string' ? [permissions] : permissions

  const allowed = mode === 'all' ? required.every((permission) => can(permission)) : canAny(required)

  return allowed ? <>{children}</> : <>{fallback}</>
}

export function usePermission(permission: string): boolean {
  return useAuthStore((state) => state.can(permission))
}

export function useAnyPermission(permissions: readonly string[]): boolean {
  return useAuthStore((state) => state.canAny(permissions))
}
