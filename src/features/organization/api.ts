import { apiClient } from '@/lib/apiClient'
import type { ApiEnvelope } from '@/types/api'

export type Organization = {
  id: string
  code: string
  legalName: string
  displayName: string
  timezone: string
  currency: string
  status: string
  createdAt: string
}

export type ContributionSettings = {
  id: string
  code: string
  version: number
  amount: string
  dueDay: number
  graceDays: number
  effectiveFrom: string
  effectiveTo: string | null
  refundable: boolean
  status: string
  createdAt: string
}

export type FineSettings = {
  id: string
  version: number
  enabled: boolean
  amount: string
  mandatoryMeetingTypes: string[]
  justificationDays: number
  requiresApproval: boolean
  effectiveFrom: string
  effectiveTo: string | null
}

export type SecuritySettings = {
  jwtAccessTtlSeconds: number
  refreshAbsoluteDays: number
  refreshIdleDays: number
  maxFailedLoginAttempts: number
  lockoutMinutes: number
  requireStepUpForMoney: boolean
  allowPasskeys: boolean
  updatedAt: string
}

export type OrganizationSettings = {
  organization: Organization
  contribution: ContributionSettings | null
  fines: FineSettings | null
  security: SecuritySettings | null
  defaults: {
    contribution: { amount: string; dueDay: number; graceDays: number; refundable: boolean }
    fines: { enabled: boolean; amount: string; mandatoryMeetingTypes: string[]; justificationDays: number; requiresApproval: boolean }
    security: Omit<SecuritySettings, 'updatedAt'>
  }
}

export type RoleSummary = {
  id: string
  code: string
  displayName: string
  description: string | null
  isSystem: boolean
  permissions: string[]
  assignedUsers: number
}

export type PermissionSummary = { id: string; code: string; description: string | null }

export type MemberRoleSummary = {
  member: { id: string; memberCode: string; name: string; status: string }
  user: { id: string; username: string; email: string; status: string }
  roles: Array<{ id: string; code: string; displayName: string; isSystem: boolean }>
  permissions: string[]
}

export const organizationApi = {
  getCurrent(signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<Organization>>('/organizations/current', { signal })
  },
  updateCurrent(input: Record<string, unknown>) {
    return apiClient.patch<ApiEnvelope<Organization>>('/organizations/current', input)
  },
  getSettings(signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<OrganizationSettings>>('/organizations/current/settings', { signal })
  },
  updateSettings(input: Record<string, unknown>) {
    return apiClient.patch<ApiEnvelope<OrganizationSettings>>('/organizations/current/settings', input)
  },
  listRoles(signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<RoleSummary[]>>('/roles', { signal })
  },
  listPermissions(signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<PermissionSummary[]>>('/permissions', { signal })
  },
  getMemberRoles(memberId: string, signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<MemberRoleSummary>>(`/members/${memberId}/roles`, { signal })
  },
  setMemberRoles(memberId: string, input: { roleCodes: string[]; reason?: string }) {
    return apiClient.put<ApiEnvelope<MemberRoleSummary>>(`/members/${memberId}/roles`, input)
  },
}
