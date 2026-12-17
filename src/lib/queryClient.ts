import { QueryClient } from '@tanstack/react-query'

const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404, 409, 422])

function getStatus(error: unknown): number | undefined {
  if (error && typeof error === 'object' && 'status' in error) {
    const status = (error as { status?: unknown }).status
    return typeof status === 'number' ? status : undefined
  }

  return undefined
}

/**
 * Reintentos inteligentes:
 * - Nunca reintenta errores de contrato/autorización (4xx).
 * - Reintenta como máximo 2 veces fallos de red o 5xx.
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  const status = getStatus(error)

  if (status !== undefined && NON_RETRYABLE_STATUSES.has(status)) return false
  if (status !== undefined && status >= 400 && status < 500) return false

  return failureCount < 2
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: shouldRetryQuery,
    },
    mutations: {
      retry: false,
    },
  },
})
