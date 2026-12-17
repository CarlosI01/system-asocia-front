import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { notificationsApi } from '@/features/notifications/api'
import { useQueryScope } from '@/lib/queryScope'

export const notificationKeys = {
  all: (scope: string) => ['notifications', scope] as const,
  list: (scope: string, params: Record<string, unknown>) => [...notificationKeys.all(scope), 'list', params] as const,
  unread: (scope: string) => [...notificationKeys.all(scope), 'unread'] as const,
}

export function useNotifications(params: { filter: string; kind?: string; search?: string; page: number; limit: number }) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: notificationKeys.list(scope, params),
    queryFn: ({ signal }) => notificationsApi.list(params, signal),
  })
}

export function useUnreadNotifications(enabled = true) {
  const scope = useQueryScope()
  return useQuery({
    queryKey: notificationKeys.unread(scope),
    queryFn: ({ signal }) => notificationsApi.unreadCount(signal),
    select: (response) => response.data.unread,
    enabled,
    retry: false,
    staleTime: 30_000,
    refetchInterval: 60_000,
  })
}

export function useMarkNotificationRead() {
  const client = useQueryClient()
  const scope = useQueryScope()
  return useMutation({
    mutationFn: (notificationId: string) => notificationsApi.markRead(notificationId),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: notificationKeys.all(scope) })
    },
  })
}

export function useMarkAllNotificationsRead() {
  const client = useQueryClient()
  const scope = useQueryScope()
  return useMutation({
    mutationFn: (input: { kind?: string }) => notificationsApi.markAllRead(input),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: notificationKeys.all(scope) })
    },
  })
}
