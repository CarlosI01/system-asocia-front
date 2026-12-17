import { apiClient } from '@/lib/apiClient'
import type { PaginationMeta } from '@/types/api'

export type AuditEvent = {
  id: string
  action: string
  outcome: string
  entity: { schema: string; table: string; id: string | null }
  actor: { userId: string | null; name: string | null; email: string | null; roles: string[] } | null
  actorRoles: string[]
  reason: string | null
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  requestId: string | null
  occurredAt: string
}

export type AuditResponse = {
  data: AuditEvent[]
  meta: PaginationMeta & { filters: Record<string, unknown> }
  traceId?: string
}

export type AuditFilters = {
  eventType?: string
  entitySchema?: string
  entityTable?: string
  outcome?: string
  search?: string
  from?: string
  to?: string
  page: number
  limit: number
  sort?: 'asc' | 'desc'
}

export const auditApi = {
  events(filters: AuditFilters, signal?: AbortSignal) {
    return apiClient.get<AuditResponse>('/audit/events', { query: filters, signal })
  },
}
