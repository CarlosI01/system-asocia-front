import { useEffect, type PropsWithChildren } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { ModuleErrorBoundary } from '@/app/ModuleErrorBoundary'
import { queryClient } from '@/lib/queryClient'
import { useAuthStore } from '@/stores/useAuthStore'

if (import.meta.env.DEV && typeof window !== 'undefined') {
  ;(window as Window & { __ASOCIA_DEBUG__?: unknown }).__ASOCIA_DEBUG__ = {
    queryClient,
    authStore: useAuthStore,
  }

}

/**
 * Providers globales de la aplicación. Mantiene sincronizada la caché de
 * TanStack Query con la sesión: cualquier transición a `isAuthenticated=false`
 * —logout explícito, reset del store o sesión revocada— vacía la caché.
 */
export function AppProviders({ children }: PropsWithChildren) {
  useEffect(() => {
    return useAuthStore.subscribe((state, previous) => {
      if (previous.isAuthenticated && !state.isAuthenticated) {
        queryClient.clear()
      }
    })
  }, [])

  return (
    <QueryClientProvider client={queryClient}>
      <ModuleErrorBoundary moduleName="la aplicación">{children}</ModuleErrorBoundary>
    </QueryClientProvider>
  )
}
