import { apiClient } from '@/lib/apiClient'
import type { ApiEnvelope, PaginationMeta } from '@/types/api'

export type NotificationItem = {
  id: string
  memberId: string
  kind: string
  title: string
  message: string
  read: boolean
  readAt: string | null
  createdAt: string
  relatedEntity: { type: string; id: string } | null
}

export type NotificationsResponse = {
  data: NotificationItem[]
  meta: PaginationMeta & { unread: number }
  traceId?: string
}

export const notificationsApi = {
  list(
    params: { filter: string; kind?: string; search?: string; page: number; limit: number },
    signal?: AbortSignal,
  ) {
    return apiClient.get<NotificationsResponse>('/notifications', { query: params, signal })
  },
  unreadCount(signal?: AbortSignal) {
    return apiClient.get<ApiEnvelope<{ memberId: string; unread: number; count: number }>>(
      '/notifications/unread-count',
      { signal },
    )
  },
  markRead(notificationId: string) {
    return apiClient.patch<ApiEnvelope<NotificationItem>>(`/notifications/${notificationId}/read`)
  },
  markAllRead(input: { kind?: string } = {}) {
    return apiClient.post<ApiEnvelope<{ updated: number; memberId: string; unread: number }>>(
      '/notifications/read-all',
      input,
    )
  },
}
