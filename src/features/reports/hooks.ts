import { useMutation, useQuery } from '@tanstack/react-query'
import { reportsApi } from '@/features/reports/api'
import { useQueryScope } from '@/lib/queryScope'

export const reportKeys = {
  all: (scope: string) => ['reports', scope] as const,
  catalog: (scope: string) => [...reportKeys.all(scope), 'catalog'] as const,
  report: (scope: string, key: string, params: Record<string, unknown>) => [...reportKeys.all(scope), key, params] as const,
}

export function useReportCatalog() {
  const scope = useQueryScope()
  return useQuery({
    queryKey: reportKeys.catalog(scope),
    queryFn: ({ signal }) => reportsApi.catalog(signal),
    select: (response) => response.data,
    staleTime: 5 * 60_000,
  })
}

export function useReport(key: string, params: { period?: string; from?: string; to?: string }, enabled = true) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: reportKeys.report(scope, key, params),
    queryFn: ({ signal }) => reportsApi.get(key, params, signal),
    enabled: Boolean(key) && enabled,
  })
}

export function useDownloadReport() {
  return useMutation({
    mutationFn: ({ key, params }: { key: string; params: { period?: string; from?: string; to?: string } }) =>
      reportsApi.downloadCsv(key, params),
    onSuccess: ({ blob, filename }) => {
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = filename
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
    },
  })
}
