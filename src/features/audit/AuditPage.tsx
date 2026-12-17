import { useState } from 'react'
import { Search, ShieldCheck } from 'lucide-react'
import { Badge, Button, Card, CardHeader, DataTable, Field, Input, PageHeader, Pagination, Select, type Column } from '@/components/ui'
import { ErrorState } from '@/components/ui/States'
import { useAuditEvents } from '@/features/audit/hooks'
import type { AuditEvent } from '@/features/audit/api'
import { dateTime, statusLabel } from '@/lib/format'
import { getErrorMessage } from '@/lib/forms'

export default function AuditPage() {
  const [page, setPage] = useState(1)
  const [eventType, setEventType] = useState('')
  const [entitySchema, setEntitySchema] = useState('')
  const [outcome, setOutcome] = useState('')
  const [search, setSearch] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [sort, setSort] = useState<'asc' | 'desc'>('desc')

  const events = useAuditEvents({
    page,
    limit: 20,
    eventType: eventType.trim() || undefined,
    entitySchema: entitySchema.trim() || undefined,
    outcome: outcome || undefined,
    search: search.trim() || undefined,
    from: from || undefined,
    to: to || undefined,
    sort,
  })

  const columns: Array<Column<AuditEvent>> = [
    { key: 'date', header: 'Fecha', cell: (row) => <span className="whitespace-nowrap text-[12px]">{dateTime(row.occurredAt)}</span> },
    { key: 'action', header: 'Evento', cell: (row) => <span className="font-mono text-[11px]">{row.action}</span> },
    { key: 'outcome', header: 'Resultado', cell: (row) => <Badge tone={row.outcome === 'success' ? 'green' : row.outcome === 'denied' ? 'amber' : 'red'}>{statusLabel(row.outcome)}</Badge> },
    { key: 'entity', header: 'Entidad', cell: (row) => <span className="font-mono text-[10.5px] text-[var(--muted-foreground)]">{row.entity.schema}.{row.entity.table}</span> },
    { key: 'actor', header: 'Actor', cell: (row) => <div><p className="font-medium">{row.actor?.name ?? 'Sistema'}</p><p className="text-[10.5px] text-[var(--muted-foreground)]">{row.actor?.email ?? row.actorRoles.join(', ')}</p></div> },
    { key: 'request', header: 'Request ID', cell: (row) => <span className="font-mono text-[10px] text-[var(--muted-foreground)]">{row.requestId ?? '—'}</span> },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Fiscalización"
        title="Auditoría"
        description="Registro de eventos y acciones del sistema para fiscalización y control interno."
      />

      <Card>
        <CardHeader
          title="Búsqueda y filtros"
          description="Filtra por evento, entidad, resultado o rango de fechas."
          icon={<ShieldCheck size={16} />}
          actions={<Badge tone="gray">{events.data?.meta.total ?? 0} eventos</Badge>}
        />
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Búsqueda" className="sm:col-span-2">
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]" />
              <Input className="pl-9" placeholder="Buscar evento o detalle" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} />
            </div>
          </Field>
          <Field label="Tipo de evento">
            <Input placeholder="auth.login" value={eventType} onChange={(event) => { setEventType(event.target.value); setPage(1) }} />
          </Field>
          <Field label="Entidad">
            <Input placeholder="core" value={entitySchema} onChange={(event) => { setEntitySchema(event.target.value); setPage(1) }} />
          </Field>
          <Field label="Resultado">
            <Select value={outcome} onChange={(event) => { setOutcome(event.target.value); setPage(1) }}>
              <option value="">Todos los resultados</option>
              <option value="success">Exitoso</option>
              <option value="failure">Fallido</option>
              <option value="denied">Denegado</option>
            </Select>
          </Field>
          <Field label="Desde">
            <Input type="date" value={from} onChange={(event) => { setFrom(event.target.value); setPage(1) }} />
          </Field>
          <Field label="Hasta">
            <Input type="date" value={to} onChange={(event) => { setTo(event.target.value); setPage(1) }} />
          </Field>
          <Field label="Orden">
            <Select value={sort} onChange={(event) => setSort(event.target.value as 'asc' | 'desc')}>
              <option value="desc">Más recientes</option>
              <option value="asc">Más antiguos</option>
            </Select>
          </Field>
          <div className="flex items-end sm:col-span-2 lg:col-span-4 lg:justify-end">
            <Button variant="secondary" icon={<ShieldCheck size={15} />} onClick={() => events.refetch()}>
              Actualizar
            </Button>
          </div>
        </div>

        {events.isError ? (
          <ErrorState message={getErrorMessage(events.error)} onRetry={() => events.refetch()} />
        ) : (
          <>
            <DataTable columns={columns} rows={events.data?.data ?? []} rowKey={(row) => row.id} loading={events.isPending} emptyTitle="Sin eventos de auditoría" emptyDescription="Ajusta los filtros o el rango de fechas." />
            <Pagination meta={events.data?.meta} onChange={setPage} />
          </>
        )}
      </Card>
    </div>
  )
}
