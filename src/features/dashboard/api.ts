import { apiClient } from '@/lib/apiClient'
import type { ApiEnvelope } from '@/types/api'

export type DashboardSummary = {
  period: string
  generatedAt: string
  organization: { id: string; code: string; displayName: string; currency: string; timezone: string }
  members: {
    total: number
    active: number
    warning: number
    suspended: number
    withdrawn: number
    deceased: number
    newInPeriod: number
  }
  savings: {
    period: string
    expectedInPeriod: string
    collectedInPeriod: string
    pendingInPeriod: string
    pendingDues: number
    overdueDues: number
    balance: string
    balances: {
      certificates: string
      ordinary: string
      voluntary: string
    }
  }
  funds: {
    totalBalance: string
    items: Array<{
      id: string
      code: string
      name: string
      kind: string
      currency: string
      restricted: boolean
      active: boolean
      balance: string
    }>
  }
  credit: {
    totalLoans: number
    activeLoans: number
    overdueLoans: number
    settledLoans: number
    totalPrincipal: string
    outstandingPrincipal: string
    outstandingInterest: string
    overdueInstallments: number
    overdueAmount: string
    applications: { total: number; byStatus: Record<string, number> }
  }
  insurance: {
    activeCoverages: number
    coveragesByStatus: Record<string, number>
    activePrograms: number
    claims: { total: number; open: number; approvedAmount: string; byStatus: Record<string, number> }
  }
  adminExpenses: {
    collected: string
    spent: string
    available: string
  }
  alerts: Array<{ code: string; severity: 'warning' | 'critical'; count: number; message: string }>
  recentActivity: Array<{
    type: 'audit' | 'activity'
    id: string
    title: string
    detail: string | null
    status: string
    occurredAt: string
  }>
}

export const dashboardApi = {
  summary(period: string | undefined, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<DashboardSummary>>('/dashboard/summary', {
      query: { period },
      signal,
    })
  },
}
