import { useState } from 'react'
import { CalendarDays, Download, FileSpreadsheet, FileText } from 'lucide-react'
import { Alert, Badge, Button, Card, CardHeader, DataTable, Field, Input, PageHeader, Select } from '@/components/ui'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States'
import { useDownloadReport, useReport, useReportCatalog } from '@/features/reports/hooks'
import { currentPeriod, dateTime, todayIso } from '@/lib/format'
import { getErrorMessage } from '@/lib/forms'

const reportLabels: Record<string, string> = {
  summary: 'Resumen general',
  'fund-statement': 'Estado por fondo',
  'loan-portfolio': 'Cartera de créditos',
  contributions: 'Aportaciones',
  'savings-accounts': 'Cuentas de ahorro',
  'profit-distributions': 'Distribuciones de rendimientos',
  receipts: 'Comprobantes',
  insurance: 'Seguro',
  governance: 'Gobernanza',
}

function reportLabel(key: string): string {
  return reportLabels[key] ?? key.replace(/-/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}

export default function ReportsPage() {
  const catalog = useReportCatalog()
  const [key, setKey] = useState('summary')
  const [mode, setMode] = useState<'period' | 'range'>('period')
  const [period, setPeriod] = useState(currentPeriod())
  const [from, setFrom] = useState('')
  const [to, setTo] = useState(todayIso())

  const params = mode === 'period' ? { period } : { from: from || undefined, to: to || undefined }
  const report = useReport(key, params)
  const download = useDownloadReport()
  const selectedCatalogItem = (catalog.data ?? []).find((item) => item.key === key)

  return (
    <div>
      <PageHeader
        eyebrow="Reportes institucionales"
        title="Reportes"
        description="Consolidados institucionales con datos reales y exportación CSV segura."
        actions={
          <Button
            variant="secondary"
            icon={<Download size={15} />}
            loading={download.isPending}
            onClick={() => download.mutate({ key, params })}
          >
            Descargar CSV
          </Button>
        }
      />

      {download.isError ? <div className="mb-3"><Alert tone="error">{getErrorMessage(download.error)}</Alert></div> : null}

      <Card>
        <CardHeader
          title="Configuración del reporte"
          description="Selecciona el consolidado y el rango de fechas que deseas consultar."
          icon={<FileText size={16} />}
        />
        <div className="flex flex-wrap items-end gap-3 p-4">
          <Field label="Reporte" className="min-w-56 flex-1" hint={selectedCatalogItem?.description}>
            <Select value={key} onChange={(event) => setKey(event.target.value)}>
              {(catalog.data ?? []).map((item) => (
                <option key={item.key} value={item.key}>{reportLabel(item.key)}</option>
              ))}
            </Select>
          </Field>
          <Field label="Modo" className="w-40">
            <Select value={mode} onChange={(event) => setMode(event.target.value as 'period' | 'range')}>
              <option value="period">Período</option>
              <option value="range">Rango de fechas</option>
            </Select>
          </Field>
          {mode === 'period' ? (
            <Field label="Período" className="w-44">
              <Input type="month" value={period} onChange={(event) => setPeriod(event.target.value || currentPeriod())} />
            </Field>
          ) : (
            <>
              <Field label="Desde" className="w-40">
                <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
              </Field>
              <Field label="Hasta" className="w-40">
                <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
              </Field>
            </>
          )}
        </div>
      </Card>

      {catalog.isError ? <div className="mt-4"><ErrorState message={getErrorMessage(catalog.error)} onRetry={() => catalog.refetch()} /></div> : null}

      <div className="mt-4">
        {report.isError ? (
          <ErrorState message={getErrorMessage(report.error)} onRetry={() => report.refetch()} />
        ) : report.isPending ? (
          <LoadingState label="Generando reporte…" />
        ) : report.data ? (
          <div className="space-y-4">
            <Card>
              <CardHeader
                title={reportLabel(report.data.meta.reportKey)}
                description={`${report.data.meta.range.from} a ${report.data.meta.range.to} · ${dateTime(report.data.meta.generatedAt)} · ${report.data.meta.organization.code}`}
                icon={<FileText size={16} />}
                actions={<Badge tone="blue">{report.data.table.rows.length} filas</Badge>}
              />
              <div className="p-4">
                {report.data.table.rows.length === 0 ? (
                  <EmptyState title="Reporte sin filas" description="El rango seleccionado no tiene datos." icon={<FileSpreadsheet size={18} />} />
                ) : (
                  <DataTable
                    columns={report.data.table.columns.map((column) => {
                      const numeric = /valor|monto|saldo|capital|total|pendiente|interés|interes|tasa/i.test(column.label)
                      return {
                        key: column.key,
                        header: column.label,
                        className: numeric ? 'text-right' : undefined,
                        headerClassName: numeric ? 'text-right' : undefined,
                        cell: (row: Record<string, unknown>) => {
                          const value = row[column.key]
                          return value === null || value === undefined || value === '' ? '—' : String(value)
                        },
                      }
                    })}
                    rows={report.data.table.rows}
                    rowKey={(row) => JSON.stringify(row).slice(0, 80)}
                  />
                )}
              </div>
            </Card>

            <Card>
              <CardHeader title="Resumen estructurado" description="Detalle de datos del reporte para verificación." icon={<CalendarDays size={16} />} />
              <pre className="max-h-80 overflow-auto border-t border-[var(--border)] bg-[#fafbfa] p-4 text-[11px] leading-relaxed text-[var(--muted-foreground)]">
                {JSON.stringify(report.data.data, null, 2)}
              </pre>
            </Card>
          </div>
        ) : null}
      </div>
    </div>
  )
}
