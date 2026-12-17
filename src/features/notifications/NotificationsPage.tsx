import { useState } from 'react'
import { Bell, CheckCheck, MailOpen, Search } from 'lucide-react'
import { Alert, Badge, Button, Card, Input, PageHeader, Pagination, Tabs } from '@/components/ui'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States'
import { useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications } from '@/features/notifications/hooks'
import { dateTime, statusLabel } from '@/lib/format'
import { getErrorMessage } from '@/lib/forms'

const filters = [
  { key: 'all', label: 'Todas', icon: <Bell size={14} /> },
  { key: 'unread', label: 'No leídas', icon: <MailOpen size={14} /> },
  { key: 'read', label: 'Leídas', icon: <CheckCheck size={14} /> },
]

const kindLabels: Record<string, string> = {
  governance: 'Gobernanza',
  contributions: 'Aportaciones',
  savings: 'Ahorros',
  credit: 'Crédito',
  loans: 'Créditos',
  insurance: 'Seguro',
  fines: 'Multas',
  meetings: 'Reuniones',
  members: 'Socios',
  treasury: 'Tesorería',
  security: 'Seguridad',
  account: 'Cuenta',
}

function notificationKindLabel(kind: string): string {
  return kindLabels[kind] ?? statusLabel(kind)
}

export default function NotificationsPage() {
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const notifications = useNotifications({ filter, search: search.trim() || undefined, page, limit: 20 })
  const markRead = useMarkNotificationRead()
  const markAll = useMarkAllNotificationsRead()

  return (
    <div>
      <PageHeader
        eyebrow="Bandeja personal"
        title="Notificaciones"
        description="Avisos y novedades de tu cuenta y de la operación de la Caja."
        actions={
          <Button
            variant="secondary"
            icon={<CheckCheck size={15} />}
            loading={markAll.isPending}
            onClick={() => markAll.mutate({})}
          >
            Marcar todas como leídas
          </Button>
        }
      />

      {markAll.isError ? <Alert tone="error">{getErrorMessage(markAll.error)}</Alert> : null}

      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] p-3">
          <Tabs items={filters} value={filter} onChange={(value) => { setFilter(value); setPage(1) }} className="flex-1 border-0" />
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]" />
            <Input className="pl-9" placeholder="Buscar en asunto o mensaje" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} />
          </div>
        </div>

        {notifications.isError ? (
          <ErrorState message={getErrorMessage(notifications.error)} onRetry={() => notifications.refetch()} />
        ) : notifications.isPending ? (
          <LoadingState />
        ) : (notifications.data?.data.length ?? 0) === 0 ? (
          <EmptyState title="Bandeja vacía" description="No hay notificaciones para este filtro." icon={<Bell size={18} />} />
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {notifications.data?.data.map((item) => (
              <article key={item.id} className={`flex items-start gap-3 px-5 py-4 transition-colors hover:bg-[#fafcfb] ${item.read ? '' : 'bg-[#f7fbf8]'}`}>
                <span className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg ${item.read ? 'bg-[var(--muted)] text-[var(--muted-foreground)]' : 'bg-[var(--accent)] text-[var(--primary)]'}`}>
                  <Bell size={15} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold">{item.title}</p>
                    {!item.read ? <Badge tone="green">Nueva</Badge> : null}
                    <Badge tone="gray">{notificationKindLabel(item.kind)}</Badge>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--muted-foreground)]">{item.message}</p>
                  <p className="mt-1.5 text-[10.5px] text-[var(--muted-foreground)]">{dateTime(item.createdAt)}</p>
                </div>
                {!item.read ? (
                  <Button size="sm" variant="secondary" loading={markRead.isPending} onClick={() => markRead.mutate(item.id)}>
                    Marcar leída
                  </Button>
                ) : null}
              </article>
            ))}
          </div>
        )}
        <Pagination meta={notifications.data?.meta} onChange={setPage} />
      </Card>

      {markRead.isError ? <div className="mt-3"><Alert tone="error">{getErrorMessage(markRead.error)}</Alert></div> : null}
    </div>
  )
}
