import { useMemo, useState } from 'react'
import { Calculator, CheckCircle2, TrendingUp } from 'lucide-react'
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  Field,
  FormGrid,
  Input,
  Modal,
  PageHeader,
  Pagination,
  StatCard,
  Textarea,
  type Column,
} from '@/components/ui'
import { ErrorState, LoadingState } from '@/components/ui/States'
import { ReceiptDetailModal } from '@/features/receipts/ReceiptDetailModal'
import { useAuthStore } from '@/stores/useAuthStore'
import {
  useCreateProfitDistribution,
  usePreviewProfitDistribution,
  useProfitDistribution,
  useProfitDistributions,
} from '@/features/profit-distributions/hooks'
import type {
  ProfitDistributionAllocation,
  ProfitDistributionListItem,
  ProfitDistributionPreview,
} from '@/features/profit-distributions/api'
import { profitDistributionSchema } from '@/features/profit-distributions/schemas'
import { dateOnly, money, number, statusLabel, todayIso } from '@/lib/format'
import { getErrorMessage, useZodForm } from '@/lib/forms'

function previousMonth(): string {
  const today = new Date(`${todayIso()}T00:00:00Z`)
  today.setUTCMonth(today.getUTCMonth() - 1)
  return today.toISOString().slice(0, 7)
}

export function ProfitDistributionPanel() {
  const canDistribute = useAuthStore((state) => state.can('credit.profit_distribute'))
  const [page, setPage] = useState(1)
  const [periodFilter, setPeriodFilter] = useState('')
  const [detailId, setDetailId] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [receiptDetailId, setReceiptDetailId] = useState<string | null>(null)

  const list = useProfitDistributions({
    period: periodFilter || undefined,
    page,
    limit: 20,
  })
  const detail = useProfitDistribution(detailId)

  const columns: Array<Column<ProfitDistributionListItem>> = [
    { key: 'batch', header: 'Lote', cell: (row) => <span className="font-mono text-[11px] font-semibold">{row.batchNumber}</span> },
    { key: 'period', header: 'Período', cell: (row) => row.period },
    { key: 'total', header: 'Monto', cell: (row) => <span className="tabular-nums">{money(row.totalAmount)}</span>, className: 'text-right', headerClassName: 'text-right' },
    { key: 'distributed', header: 'Distribuido', cell: (row) => <span className="tabular-nums">{money(row.distributedAmount)}</span>, className: 'text-right', headerClassName: 'text-right' },
    { key: 'allocations', header: 'Socios', cell: (row) => number(row.allocations), className: 'text-right', headerClassName: 'text-right' },
    { key: 'status', header: 'Estado', cell: (row) => <Badge tone={row.status === 'posted' ? 'green' : 'gray'}>{statusLabel(row.status)}</Badge> },
    { key: 'posted', header: 'Fecha', cell: (row) => row.postedAt ? dateOnly(row.postedAt) : '—' },
    { key: 'action', header: '', cell: (row) => <Button size="sm" variant="secondary" onClick={() => setDetailId(row.id)}>Ver</Button>, className: 'text-right', headerClassName: 'text-right' },
  ]

  const allocationColumns: Array<Column<ProfitDistributionAllocation>> = [
    { key: 'member', header: 'Socio', cell: (row) => <div><p className="font-medium">{row.memberName}</p><p className="text-[11px] text-[var(--muted-foreground)]">{row.memberCode}</p></div> },
    { key: 'average', header: 'Saldo promedio', cell: (row) => <span className="tabular-nums">{money(row.averageBalance)}</span>, className: 'text-right', headerClassName: 'text-right' },
    { key: 'weighted', header: 'Capital × días', cell: (row) => <span className="tabular-nums">{row.weightedBalance}</span>, className: 'text-right', headerClassName: 'text-right' },
    { key: 'ratio', header: 'Participación', cell: (row) => `${(Number(row.weightRatio) * 100).toFixed(4)}%`, className: 'text-right', headerClassName: 'text-right' },
    { key: 'amount', header: 'Rendimiento', cell: (row) => <span className="font-semibold text-[var(--primary)] tabular-nums">{money(row.allocatedAmount)}</span>, className: 'text-right', headerClassName: 'text-right' },
    {
      key: 'receipt',
      header: 'Comprobante',
      cell: (row) =>
        row.receipt ? (
          <button
            type="button"
            className="text-left"
            onClick={() => setReceiptDetailId(row.receipt!.id)}
          >
            <p className="font-mono text-[11px] font-semibold text-[var(--primary)]">{row.receipt.receiptNumber}</p>
            <p className="text-[11px] text-[var(--muted-foreground)]">{row.receipt.medioPago} · {money(row.receipt.interest)}</p>
          </button>
        ) : (
          '—'
        ),
    },
  ]

  return (
    <div className="space-y-3">
      <div className="toolbar-surface justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-white px-2.5 py-1.5 text-xs text-[var(--muted-foreground)]">
            <input type="month" value={periodFilter} onChange={(event) => { setPeriodFilter(event.target.value); setPage(1) }} className="bg-transparent text-xs text-[var(--foreground)] outline-none" aria-label="Filtrar período" />
          </label>
          <Badge tone="blue">{number(list.data?.meta.total ?? 0)} distribuciones</Badge>
          {!canDistribute ? <Badge tone="gray">Solo lectura</Badge> : null}
        </div>
        {canDistribute ? (
          <Button icon={<Calculator size={15} />} onClick={() => setOpen(true)}>
            Acreditar rendimientos
          </Button>
        ) : null}
      </div>

      <Card>
        {list.isError ? <ErrorState message={getErrorMessage(list.error)} onRetry={() => list.refetch()} /> : (
          <>
            <DataTable columns={columns} rows={list.data?.data ?? []} rowKey={(row) => row.id} loading={list.isPending} emptyTitle="Sin distribuciones registradas" emptyDescription="Crea la primera distribución de rendimientos de un período cerrado." />
            <Pagination meta={list.data?.meta} onChange={setPage} />
          </>
        )}
      </Card>

      {detailId ? (
        <Modal
          open
          onClose={() => setDetailId(null)}
          title={detail.data ? `Distribución ${detail.data.batchNumber}` : 'Distribución'}
          description={detail.data ? `Período ${detail.data.period} · ${detail.data.daysInPeriod} días · ${money(detail.data.totalAmount)}` : undefined}
          footer={<Button variant="secondary" onClick={() => setDetailId(null)}>Cerrar</Button>}
        >
          {detail.isPending ? <LoadingState /> : detail.isError ? <ErrorState message={getErrorMessage(detail.error)} onRetry={() => detail.refetch()} /> : detail.data ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <StatCard label="Monto total" value={money(detail.data.totalAmount)} icon={<TrendingUp size={15} />} />
                <StatCard label="Asignaciones" value={number(detail.data.allocations.length)} tone="green" icon={<CheckCircle2 size={15} />} />
              </div>
              {detail.data.journalEntry ? (
                <Alert tone="info" title={`Asiento ${detail.data.journalEntry.entryNumber}`}>
                  {detail.data.journalEntry.description}
                </Alert>
              ) : null}
              <DataTable columns={allocationColumns} rows={detail.data.allocations} rowKey={(row) => row.id} emptyTitle="Sin asignaciones" />
            </div>
          ) : null}
        </Modal>
      ) : null}

      <ReceiptDetailModal receiptId={receiptDetailId} onClose={() => setReceiptDetailId(null)} />

      {open ? <DistributionDialog onClose={() => setOpen(false)} /> : null}
    </div>
  )
}

export default function ProfitDistributionPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Rendimientos de crédito"
        title="Distribución de rendimientos"
        description="Reparte intereses netos del período entre los socios según el capital y el tiempo mantenido en el Ahorro Anual."
      />
      <ProfitDistributionPanel />
    </div>
  )
}

function DistributionDialog({ onClose }: { onClose: () => void }) {
  const preview = usePreviewProfitDistribution()
  const create = useCreateProfitDistribution()
  const [previewData, setPreviewData] = useState<ProfitDistributionPreview | null>(null)
  const form = useZodForm(profitDistributionSchema, {
    period: previousMonth(),
    totalAmount: '',
    notes: '',
  })

  const columns = useMemo<Array<Column<ProfitDistributionPreview['allocations'][number]>>>(() => [
    { key: 'member', header: 'Socio', cell: (row) => <div><p className="font-medium">{row.memberName}</p><p className="text-[11px] text-[var(--muted-foreground)]">{row.memberCode}</p></div> },
    { key: 'average', header: 'Saldo promedio', cell: (row) => <span className="tabular-nums">{money(row.averageBalance)}</span>, className: 'text-right', headerClassName: 'text-right' },
    { key: 'weight', header: 'Capital × días', cell: (row) => <span className="tabular-nums">{row.weightedBalance}</span>, className: 'text-right', headerClassName: 'text-right' },
    { key: 'ratio', header: 'Participación', cell: (row) => `${(Number(row.weightRatio) * 100).toFixed(4)}%`, className: 'text-right', headerClassName: 'text-right' },
    { key: 'amount', header: 'Rendimiento', cell: (row) => <span className="font-semibold tabular-nums">{money(row.allocatedAmount)}</span>, className: 'text-right', headerClassName: 'text-right' },
  ], [])

  function doPreview() {
    const parsed = form.validate()
    if (!parsed) return
    preview.mutate(
      { period: parsed.period, totalAmount: parsed.totalAmount },
      { onSuccess: (response) => setPreviewData(response.data) },
    )
  }

  function submit() {
    const parsed = form.validate()
    if (!parsed) return
    create.mutate(
      {
        input: {
          period: parsed.period,
          totalAmount: parsed.totalAmount,
          notes: parsed.notes || undefined,
        },
      },
      { onSuccess: onClose },
    )
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Acreditar rendimientos"
      description="El sistema calcula el saldo promedio diario del Ahorro Anual y reparte el monto en centavos exactos."
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button variant="secondary" loading={preview.isPending} onClick={doPreview}>Previsualizar</Button><Button loading={create.isPending} onClick={submit} disabled={!previewData}>Acreditar rendimientos</Button></>}
    >
      <div className="space-y-4">
        {preview.isError ? <Alert tone="error">{getErrorMessage(preview.error)}</Alert> : null}
        {create.isError ? <Alert tone="error">{getErrorMessage(create.error)}</Alert> : null}
        <FormGrid>
          <Field label="Período cerrado" required error={form.errors.period}>
            <Input type="month" value={form.values.period} onChange={(event) => { form.setValue('period', event.target.value); setPreviewData(null) }} />
          </Field>
          <Field label="Intereses/utilidades netas" required error={form.errors.totalAmount}>
            <Input type="number" min="0.01" step="0.01" inputMode="decimal" value={form.values.totalAmount} onChange={(event) => { form.setValue('totalAmount', event.target.value); setPreviewData(null) }} />
          </Field>
        </FormGrid>
        <Field label="Nota" error={form.errors.notes}>
          <Textarea rows={2} value={form.values.notes} onChange={(event) => form.setValue('notes', event.target.value)} />
        </Field>

        {previewData ? (
          <div className="space-y-3 rounded-xl border border-[var(--border)] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold">Vista previa del reparto</span>
              <Badge tone="green">{money(previewData.totalAmount)} · {dateOnly(previewData.periodStart)} a {dateOnly(previewData.periodEnd)}</Badge>
            </div>
            <DataTable columns={columns} rows={previewData.allocations} rowKey={(row) => row.memberId} emptyTitle="Sin saldos voluntarios en el período" />
          </div>
        ) : (
          <Alert tone="info" title="Previsualiza antes de distribuir">
            La distribución se contabiliza contra los ingresos netos del fondo de crédito y genera un comprobante por socio. No se puede repetir el mismo período.
          </Alert>
        )}
      </div>
    </Modal>
  )
}
