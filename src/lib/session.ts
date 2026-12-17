import { queryClient } from '@/lib/queryClient'
import { useAuthStore } from '@/stores/useAuthStore'

let redirectingToLogin = false

/**
 * Limpieza total de una sesión. Es obligatorio vaciar la caché de TanStack
 * Query para que ningún dato del usuario anterior quede visible al siguiente.
 */
export function clearSession(): void {
  useAuthStore.getState().reset()
  queryClient.clear()
}

/**
 * Cierre por sesión inválida/expirada. El redirect se hace una sola vez para
 * evitar bucles cuando varias peticiones reciben 401 en paralelo.
 */
export function endSession(): void {
  clearSession()

  if (typeof window === 'undefined' || redirectingToLogin) return
  if (window.location.pathname === '/login') return

  redirectingToLogin = true
  window.location.assign('/login')
}
