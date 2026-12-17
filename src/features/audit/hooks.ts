import { useQuery } from '@tanstack/react-query'
import { auditApi, type AuditFilters } from '@/features/audit/api'
import { useQueryScope } from '@/lib/queryScope'

export const auditKeys = {
  all: (scope: string) => ['audit', scope] as const,
  events: (scope: string, filters: AuditFilters) => [...auditKeys.all(scope), 'events', filters] as const,
}

export function useAuditEvents(filters: AuditFilters) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: auditKeys.events(scope, filters),
    queryFn: ({ signal }) => auditApi.events(filters, signal),
  })
}
