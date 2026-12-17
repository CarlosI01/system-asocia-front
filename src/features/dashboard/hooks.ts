import { useQuery } from '@tanstack/react-query'
import { dashboardApi } from '@/features/dashboard/api'
import { useQueryScope } from '@/lib/queryScope'

export const dashboardKeys = {
  all: (scope: string) => ['dashboard', scope] as const,
  summary: (scope: string, period: string) => [...dashboardKeys.all(scope), 'summary', period] as const,
}

export function useDashboardSummary(period: string) {
  const scope = useQueryScope()

  return useQuery({
    queryKey: dashboardKeys.summary(scope, period),
    queryFn: ({ signal }) => dashboardApi.summary(period, signal),
    select: (response) => response.data,
  })
}
