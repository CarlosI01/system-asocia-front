import { apiClient } from '@/lib/apiClient'
import type { ApiEnvelope } from '@/types/api'

export type ReportCatalogItem = { key: string; description: string }

export type ReportTable = {
  columns: Array<{ key: string; label: string }>
  rows: Array<Record<string, unknown>>
}

export type ReportResponse = {
  data: Record<string, unknown>
  meta: {
    reportKey: string
    generatedAt: string
    range: { from: string; to: string; period: string }
    organization: { id: string; code: string; currency: string; timezone: string }
  }
  table: ReportTable
  traceId?: string
}

export const reportsApi = {
  catalog(signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<ReportCatalogItem[]>>('/reports', { signal })
  },
  get(key: string, params: { period?: string; from?: string; to?: string }, signal?: AbortSignal) {
    return apiClient.get<ReportResponse>(`/reports/${key}`, {
      query: { ...params, format: 'json' },
      signal,
    })
  },
  async downloadCsv(key: string, params: { period?: string; from?: string; to?: string }) {
    const response = await apiClient.raw(`/reports/${key}`, {
      query: { ...params, format: 'csv' },
    })
    const blob = await response.blob()
    const disposition = response.headers.get('Content-Disposition') ?? ''
    const match = disposition.match(/filename="([^"]+)"/)
    return { blob, filename: match?.[1] ?? `asocia-${key}.csv` }
  },
}
