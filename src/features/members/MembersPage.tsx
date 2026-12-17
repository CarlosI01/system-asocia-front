import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Eye, Plus, Search, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Input, Select } from '@/components/ui/Field'
import { PageHeader } from '@/components/ui/PageHeader'
import { Pagination } from '@/components/ui/Pagination'
import { ErrorState } from '@/components/ui/States'
import { Badge, StatusBadge } from '@/components/ui/Badge'
import { MemberFormDialog } from '@/features/members/MemberFormDialog'
import { useMembers } from '@/features/members/hooks'
import { useAuthStore } from '@/stores/useAuthStore'
import type { MemberListItem } from '@/features/members/api'
import { dateOnly, statusLabel, initials } from '@/lib/format'
import { getErrorMessage } from '@/lib/forms'
import { identityTypeLabel } from '@/features/members/schemas'

const statuses = ['', 'pending', 'active', 'warning', 'suspended', 'withdrawn', 'deceased']

export default function MembersPage() {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [sort, setSort] = useState('memberCode:asc')
  const [createOpen, setCreateOpen] = useState(false)
  const canManage = useAuthStore((state) => state.can('members.manage'))

  const filters = { page, limit: 20, search: search.trim() || undefined, status: status || undefined, sort }
  const members = useMembers(filters)

  const columns: Array<Column<MemberListItem>> = [
    {
      key: 'member',
      header: 'Socio',
      cell: (row) => (
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--accent)] text-[11px] font-semibold text-[var(--primary)]">
            {initials(row.name)}
          </span>
          <div className="min-w-0">
            <p className="truncate font-medium text-[var(--foreground)]">{row.name}</p>
            <p className="truncate text-[11px] text-[var(--muted-foreground)]">
              {row.memberCode} · {row.primaryEmail ?? 'Sin correo'}
            </p>
          </div>
        </div>
      ),
    },
    { key: 'status', header: 'Estado', cell: (row) => <StatusBadge value={row.status} /> },
    { key: 'joined', header: 'Ingreso', cell: (row) => <span className="text-[12px]">{dateOnly(row.joinedOn)}</span> },
    {
      key: 'identity',
      header: 'Identificación',
      cell: (row) => (
        <span className="text-[12px] text-[var(--muted-foreground)]">
          {row.identityLast4 ? `${identityTypeLabel(row.identityType)} · ••••${row.identityLast4}` : '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      cell: (row) => (
        <Link
          to={`/members/${row.id}`}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-white px-3 text-xs font-semibold text-[var(--foreground)] shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition hover:border-[#cfd6d1] hover:bg-[#f5f7f5]"
        >
          <Eye size={14} /> Ver ficha
        </Link>
      ),
      className: 'text-right',
      headerClassName: 'text-right',
    },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Padrón de socios"
        title="Socios"
        description="Consulta, filtra y administra el padrón de la Caja de Ahorro."
        actions={
          canManage ? (
            <Button icon={<Plus size={15} />} onClick={() => setCreateOpen(true)}>
              Nuevo socio
            </Button>
          ) : undefined
        }
      />

      <Card>
        <div className="flex flex-col gap-3 border-b border-[var(--border)] p-4 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]" />
            <Input
              className="pl-9"
              placeholder="Buscar por nombre, código, identificación o correo"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              className="w-auto min-w-40"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
              }}
              aria-label="Filtrar por estado"
            >
              {statuses.map((value) => (
                <option key={value || 'all'} value={value}>
                  {value ? statusLabel(value) : 'Todos los estados'}
                </option>
              ))}
            </Select>
            <Select className="w-auto min-w-44" value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Ordenar">
              <option value="memberCode:asc">Código ascendente</option>
              <option value="memberCode:desc">Código descendente</option>
              <option value="name:asc">Nombre A-Z</option>
              <option value="name:desc">Nombre Z-A</option>
              <option value="joinedOn:desc">Ingreso más reciente</option>
              <option value="joinedOn:asc">Ingreso más antiguo</option>
            </Select>
            <Badge tone="gray">{members.data?.meta.total ?? 0} socios</Badge>
          </div>
        </div>

        {members.isError ? (
          <ErrorState message={getErrorMessage(members.error)} onRetry={() => members.refetch()} />
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={members.data?.data ?? []}
              rowKey={(row) => row.id}
              loading={members.isPending}
              emptyTitle="No hay socios que coincidan"
              emptyDescription="Ajusta los filtros o registra un nuevo socio."
            />
            <Pagination meta={members.data?.meta} onChange={setPage} />
          </>
        )}
      </Card>

      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[var(--border)] bg-white px-4 py-3 text-[11.5px] leading-relaxed text-[var(--muted-foreground)]">
        <ShieldCheck size={15} className="mt-0.5 shrink-0 text-[var(--primary-soft)]" />
        <p>
          Los perfiles con permisos de gestión ven el padrón completo. Cada socio consulta su propia ficha desde{' '}
          <Link to="/me" className="font-semibold text-[var(--primary)] hover:underline">
            Mi espacio
          </Link>
          .
        </p>
      </div>

      {createOpen ? (
        <MemberFormDialog open={createOpen} onClose={() => setCreateOpen(false)} />
      ) : null}
    </div>
  )
}
