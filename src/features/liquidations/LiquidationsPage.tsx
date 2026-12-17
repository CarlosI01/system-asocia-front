import { useEffect, useState } from 'react'
import { Ban, Calculator, FileCheck2, Printer, UserMinus, Wallet } from 'lucide-react'
import { Alert, Badge, Button, Card, CardHeader, DataTable, EmptyState, ErrorState, Field, FormGrid, Input, LoadingState, Modal, PageHeader, Pagination, Select, StatCard, Textarea, type Column } from '@/components/ui'
import { useMembers } from '@/features/members/hooks'
import {
  useExecuteLiquidation,
  useLiquidationDetail,
  useLiquidationPreview,
  useLiquidationsList,
} from '@/features/liquidations/hooks'
import type { LiquidationDetail, LiquidationListRow, LiquidationPreview } from '@/features/liquidations/api'
import { useAuthStore } from '@/stores/useAuthStore'
import { dateOnly, dateTime, money, number, statusLabel, todayIso } from '@/lib/format'
import { getErrorMessage } from '@/lib/forms'

function printActa() {
  window.print()
}

export default function LiquidationsPage() {
  const canExecute = useAuthStore((state) => state.canAny(['members.manage', 'savings.collect']))
  const members = useMembers({ page: 1, limit: 100, sort: 'memberCode:asc' })
  const [memberId, setMemberId] = useState('')
  const [page, setPage] = useState(1)
  const preview = useLiquidationPreview(memberId || null)
  const history = useLiquidationsList({ page, limit: 10 })
  const [detailId, setDetailId] = useState<string | null>(null)
  const detail = useLiquidationDetail(detailId)
  const [justCreated, setJustCreated] = useState<LiquidationDetail | null>(null)

  const columns: Array<Column<LiquidationListRow>> = [
    { key: 'number', header: 'Acta / Comprobante', cell: (row) => <div><p className="font-mono text-[11px] font-semibold">{row.settlementNumber}</p><p className="text-[10.5px] text-[var(--muted-foreground)]">{dateOnly(row.effectiveOn)}</p></div> },
    { key: 'member', header: 'Socio', cell: (row) => <div><p className="font-medium">{row.member.name}</p><p className="text-[10.5px] text-[var(--muted-foreground)]">{row.member.memberCode}</p></div> },
    { key: 'haberes', header: 'Haberes', cell: (row) => <span className="tabular-nums">{money(row.totalHaberes)}</span>, className: 'text-right', headerClassName: 'text-right' },
    { key: 'deductions', header: 'Deducciones', cell: (row) => <span className="tabular-nums">{money(row.totalDeductions)}</span>, className: 'text-right', headerClassName: 'text-right' },
    { key: 'net', header: 'Neto pagado', cell: (row) => <span className="font-semibold tabular-nums text-[var(--primary)]">{money(row.netPayable)}</span>, className: 'text-right', headerClassName: 'text-right' },
    { key: 'status', header: 'Estado', cell: (row) => <Badge tone={row.status === 'emitida' ? 'green' : 'gray'}>{statusLabel(row.status)}</Badge> },
    { key: 'action', header: '', cell: (row) => <Button size="sm" variant="secondary" onClick={() => setDetailId(row.id)}>Ver acta</Button>, className: 'text-right', headerClassName: 'text-right' },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Baja de socios"
        title="Baja y liquidación de haberes"
        description="Proceso formal de salida: bloqueo por créditos o garantías, cálculo automático de haberes y deducciones, acta/comprobante y cambio de estado a Inactivo liquidado."
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
        <div className="space-y-4">
          <Card>
            <CardHeader title="1. Seleccionar socio" description="Se validan créditos vigentes, garantías activas, multas pendientes y saldos de ahorro." icon={<UserMinus size={16} />} />
            <div className="space-y-3 p-4">
              {!canExecute ? (
                <Alert tone="info" title="Modo solo lectura">Tu perfil puede consultar el historial y las actas de liquidación, pero no ejecutar bajas. Requiere permiso de administración de socios o cobranza de ahorros.</Alert>
              ) : (
                <>
                  <Field label="Socio" required>
                    <Select value={memberId} onChange={(event) => setMemberId(event.target.value)}>
                      <option value="">Selecciona un socio…</option>
                      {(members.data?.data ?? []).map((member) => (
                        <option key={member.id} value={member.id}>
                          {member.memberCode} · {member.name} · {statusLabel(member.status)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  {members.isError ? <Alert tone="error">{getErrorMessage(members.error)}</Alert> : null}
                  {preview.isPending && memberId ? <LoadingState label="Calculando liquidación de haberes…" /> : null}
                  {preview.isError ? <Alert tone="error">{getErrorMessage(preview.error)}</Alert> : null}
                </>
              )}
            </div>
          </Card>

          {canExecute && preview.data ? <PreviewCard preview={preview.data} /> : null}

          {canExecute && preview.data && memberId ? (
            <ExecutionForm
              key={`${memberId}-${preview.data.canExecute}`}
              memberId={memberId}
              preview={preview.data}
              canExecute={canExecute}
              onCreated={(liquidation) => {
                setJustCreated(liquidation)
                setMemberId('')
              }}
            />
          ) : null}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="2. Fórmula de liquidación" description="Cálculo automático con los parámetros vigentes de la Caja." icon={<Calculator size={16} />} />
            <div className="space-y-2 p-4 text-xs">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--primary)]">Haberes (+)</p>
              <ul className="space-y-1.5 text-[var(--muted-foreground)]">
                <li>+ Certificados de Aportación acumulados</li>
                <li>+ Ahorros Anuales (incluye ahorro ordinario)</li>
                <li>+ Rendimientos acreditados</li>
              </ul>
              <p className="pt-2 text-[11px] font-bold uppercase tracking-wide text-[var(--destructive)]">Deducciones (−)</p>
              <ul className="space-y-1.5 text-[var(--muted-foreground)]">
                <li>− Multas pendientes</li>
                <li>− Gasto Administrativo configurado</li>
              </ul>
              <div className="mt-3 rounded-lg border border-[#dbe6e0] bg-[#f8fbf9] p-3 text-[11.5px] leading-relaxed text-[var(--muted-foreground)]">
                La baja se bloquea si el socio tiene créditos vigentes con saldo mayor a $0.00 o si figura como garante de otro crédito activo. Al confirmar se generan los asientos contables, se cierran las cuentas de ahorro y el socio pasa a <strong className="text-[var(--foreground)]">Inactivo liquidado</strong>.
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Historial de liquidaciones" description="Actas y comprobantes emitidos." icon={<FileCheck2 size={16} />} />
            <DataTable
              columns={columns}
              rows={history.data?.data ?? []}
              rowKey={(row) => row.id}
              loading={history.isPending}
              emptyTitle="Sin liquidaciones registradas"
              emptyDescription="Las bajas formalizadas aparecerán aquí con su acta imprimible."
              tableClassName="min-w-[720px]"
            />
            <Pagination meta={history.data?.meta} onChange={setPage} />
          </Card>
        </div>
      </div>

      {justCreated ? (
        <Modal open printable onClose={() => setJustCreated(null)} title="Liquidación emitida" description="Acta y comprobante listos para imprimir o guardar como PDF." size="lg" footer={<><Button variant="secondary" onClick={() => setJustCreated(null)}>Cerrar</Button><Button icon={<Printer size={15} />} onClick={printActa}>Imprimir / Guardar PDF</Button></>}>
          <LiquidationActa liquidation={justCreated} />
        </Modal>
      ) : null}

      {detailId ? (
        <Modal open printable onClose={() => setDetailId(null)} title="Acta de liquidación de haberes" description="Documento oficial de baja y liquidación." size="lg" footer={detail.data ? <><Button variant="secondary" onClick={() => setDetailId(null)}>Cerrar</Button><Button icon={<Printer size={15} />} onClick={printActa}>Imprimir / Guardar PDF</Button></> : undefined}>
          {detail.isPending ? <LoadingState label="Cargando acta…" /> : detail.isError ? <ErrorState message={getErrorMessage(detail.error)} /> : detail.data ? <LiquidationActa liquidation={detail.data} /> : null}
        </Modal>
      ) : null}
    </div>
  )
}

function PreviewCard({ preview }: { preview: LiquidationPreview }) {
  const b = preview.breakdown
  return (
    <Card>
      <CardHeader
        title={`Vista previa · ${preview.member.name}`}
        description={`${preview.member.memberCode} · ${statusLabel(preview.member.status)} · Ingreso ${dateOnly(preview.member.joinedOn)}`}
        icon={<Calculator size={16} />}
        actions={<Badge tone={preview.canExecute ? 'green' : 'red'}>{preview.canExecute ? 'Baja habilitada' : 'Baja bloqueada'}</Badge>}
      />
      <div className="space-y-3 p-4">
        {preview.blockers.length > 0 ? (
          <Alert tone="error" title="No se puede dar de baja al socio">
            <ul className="list-disc space-y-1 pl-4">
              {preview.blockers.map((blocker) => <li key={blocker.code}>{blocker.message}</li>)}
            </ul>
          </Alert>
        ) : (
          <Alert tone="success">Sin créditos vigentes ni garantías activas. El socio puede iniciar su baja formal.</Alert>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard label="Total haberes" value={money(b.totalHaberes)} tone="blue" icon={<Wallet size={15} />} />
          <StatCard label="Total deducciones" value={money(b.totalDeductions)} tone="amber" icon={<Ban size={15} />} />
          <StatCard label="Neto a pagar" value={money(b.netPayable)} tone="green" icon={<Calculator size={15} />} />
        </div>

        <div className="overflow-hidden rounded-xl border border-[var(--border)]">
          <table className="w-full border-collapse text-left text-xs tabular-nums">
            <tbody>
              <tr className="border-b border-[var(--border)] bg-[#f8faf9]"><td className="px-3 py-2 font-semibold" colSpan={2}>Haberes (+)</td></tr>
              <tr className="border-b border-[var(--border)]"><td className="px-3 py-2">Certificados de Aportación acumulados</td><td className="px-3 py-2 text-right font-medium">{money(b.certificates)}</td></tr>
              <tr className="border-b border-[var(--border)]"><td className="px-3 py-2">Ahorros Anuales <span className="text-[10.5px] text-[var(--muted-foreground)]">(Ahorro Anual {money(b.annualSavingsBase)} + ordinario {money(b.ordinarySavings)})</span></td><td className="px-3 py-2 text-right font-medium">{money(b.annualSavingsTotal)}</td></tr>
              <tr className="border-b border-[var(--border)]"><td className="px-3 py-2">Rendimientos acreditados</td><td className="px-3 py-2 text-right font-medium">{money(b.rendimientos)}</td></tr>
              <tr className="border-b border-[var(--border)] bg-[#f8faf9]"><td className="px-3 py-2 font-semibold">Total haberes</td><td className="px-3 py-2 text-right font-semibold">{money(b.totalHaberes)}</td></tr>
              <tr className="border-b border-[var(--border)] bg-[#f8faf9]"><td className="px-3 py-2 font-semibold" colSpan={2}>Deducciones (−)</td></tr>
              <tr className="border-b border-[var(--border)]"><td className="px-3 py-2">Multas pendientes <span className="text-[10.5px] text-[var(--muted-foreground)]">({preview.pendingFines.length} multa(s))</span></td><td className="px-3 py-2 text-right font-medium text-[var(--destructive)]">− {money(b.finesPending)}</td></tr>
              <tr className="border-b border-[var(--border)]"><td className="px-3 py-2">Gasto Administrativo</td><td className="px-3 py-2 text-right font-medium text-[var(--destructive)]">− {money(b.adminExpense)}</td></tr>
              <tr className="border-b border-[var(--border)] bg-[#f8faf9]"><td className="px-3 py-2 font-semibold">Total deducciones</td><td className="px-3 py-2 text-right font-semibold text-[var(--destructive)]">{money(b.totalDeductions)}</td></tr>
              <tr className="bg-[#eef6f1]"><td className="px-3 py-2.5 font-bold">NETO A PAGAR AL SOCIO</td><td className="px-3 py-2.5 text-right text-sm font-bold text-[var(--primary)]">{money(b.netPayable)}</td></tr>
            </tbody>
          </table>
        </div>

        {Number(b.shortfall) > 0 ? (
          <Alert tone="warning">Las deducciones superan los haberes. El neto a pagar es $0.00 y queda un saldo pendiente de {money(b.shortfall)} que no se descuenta automáticamente.</Alert>
        ) : null}

        {preview.pendingFines.length > 0 ? (
          <div>
            <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-[var(--muted-foreground)]">Multas pendientes</p>
            <div className="space-y-1 text-[11.5px]">
              {preview.pendingFines.map((fine) => (
                <div key={fine.id} className="flex items-center justify-between gap-2 rounded bg-[var(--muted)] px-2.5 py-1.5">
                  <span>{fine.meetingTitle} · {statusLabel(fine.status)}</span>
                  <span className="font-semibold tabular-nums">{money(fine.pendingAmount)}</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </Card>
  )
}

function ExecutionForm({
  memberId,
  preview,
  canExecute,
  onCreated,
}: {
  memberId: string
  preview: LiquidationPreview
  canExecute: boolean
  onCreated: (liquidation: LiquidationDetail) => void
}) {
  const mutation = useExecuteLiquidation(memberId)
  const [reason, setReason] = useState('')
  const [effectiveOn, setEffectiveOn] = useState(todayIso())
  const [paymentMethod, setPaymentMethod] = useState('cash')
  const [externalReference, setExternalReference] = useState('')
  const [notes, setNotes] = useState('')
  const [clientError, setClientError] = useState('')

  useEffect(() => setClientError(''), [memberId])

  function submit() {
    setClientError('')
    if (reason.trim().length < 3) {
      setClientError('Indica el motivo de la baja (mínimo 3 caracteres).')
      return
    }
    if (['bank_transfer', 'bank_deposit', 'check'].includes(paymentMethod) && !externalReference.trim()) {
      setClientError('Ingresa la referencia bancaria o número de comprobante para este medio de pago.')
      return
    }
    mutation.mutate(
      {
        reason: reason.trim(),
        effectiveOn: effectiveOn || undefined,
        paymentMethod,
        externalReference: externalReference.trim() || undefined,
        notes: notes.trim() || undefined,
      },
      { onSuccess: (response) => onCreated(response.data) },
    )
  }

  return (
    <Card>
      <CardHeader title="3. Confirmar baja y emitir liquidación" description="Al confirmar se registra el acta, los asientos contables y el cambio de estado." icon={<FileCheck2 size={16} />} />
      <div className="space-y-4 p-4">
        {!canExecute ? <Alert tone="warning">Tu perfil puede consultar la liquidación, pero no ejecutar la baja. Requiere permiso de administración de socios o cobranza de ahorros.</Alert> : null}
        {!preview.canExecute ? <Alert tone="error">La baja está bloqueada. Resuelve primero los créditos vigentes o garantías activas.</Alert> : null}
        {clientError ? <Alert tone="error">{clientError}</Alert> : null}
        {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}

        <FormGrid>
          <Field label="Motivo de la baja" required>
            <Input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Ej. Retiro voluntario, renuncia…" disabled={!preview.canExecute || !canExecute} />
          </Field>
          <Field label="Fecha efectiva" required>
            <Input type="date" value={effectiveOn} onChange={(event) => setEffectiveOn(event.target.value)} disabled={!preview.canExecute || !canExecute} />
          </Field>
          <Field label="Medio de pago del neto">
            <Select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)} disabled={!preview.canExecute || !canExecute}>
              {['cash', 'bank_transfer', 'bank_deposit', 'check', 'other'].map((method) => (
                <option key={method} value={method}>{statusLabel(method)}</option>
              ))}
            </Select>
          </Field>
          <Field label="Referencia bancaria / comprobante" hint="Obligatoria para transferencia, depósito o cheque.">
            <Input value={externalReference} onChange={(event) => setExternalReference(event.target.value)} disabled={!preview.canExecute || !canExecute} placeholder="Opcional para efectivo" />
          </Field>
        </FormGrid>
        <Field label="Observaciones del acta">
          <Textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} disabled={!preview.canExecute || !canExecute} placeholder="Opcional" />
        </Field>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] text-[var(--muted-foreground)]">
            Neto a entregar: <strong className="text-[var(--foreground)]">{money(preview.breakdown.netPayable)}</strong>
          </p>
          <Button
            variant="danger"
            icon={<UserMinus size={15} />}
            loading={mutation.isPending}
            disabled={!preview.canExecute || !canExecute}
            onClick={submit}
          >
            Ejecutar baja y emitir liquidación
          </Button>
        </div>
      </div>
    </Card>
  )
}

function LiquidationActa({ liquidation }: { liquidation: LiquidationDetail }) {
  const b = liquidation.breakdown
  return (
    <article className="mx-auto max-w-3xl rounded-xl border border-[#cfdcd4] bg-white p-7 text-[#1e2b24]">
      <div className="border-b-2 border-[#387948] pb-3 text-center">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#387948]">{liquidation.association.displayName}</p>
        <h3 className="mt-1 text-lg font-bold uppercase">Acta de Liquidación de Haberes y Baja de Socio</h3>
        <p className="mt-1 font-mono text-xs font-semibold">{liquidation.settlementNumber}</p>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
        <div><p className="text-[10px] uppercase tracking-wide text-[#68746d]">Socio</p><p className="mt-0.5 font-semibold">{liquidation.member.name}</p></div>
        <div><p className="text-[10px] uppercase tracking-wide text-[#68746d]">Código</p><p className="mt-0.5 font-semibold">{liquidation.member.memberCode}</p></div>
        <div><p className="text-[10px] uppercase tracking-wide text-[#68746d]">Fecha efectiva</p><p className="mt-0.5 font-semibold">{dateOnly(liquidation.effectiveOn)}</p></div>
        <div><p className="text-[10px] uppercase tracking-wide text-[#68746d]">Nuevo estado</p><p className="mt-0.5 font-semibold">Inactivo liquidado</p></div>
      </div>

      <p className="mt-4 text-xs leading-relaxed">
        Por medio de la presente se deja constancia de la baja del socio <strong>{liquidation.member.name}</strong> ({liquidation.member.memberCode}), registrada el {dateOnly(liquidation.createdAt)} con el motivo: <strong>{liquidation.reason}</strong>. Se ha verificado que el socio no mantiene créditos vigentes con saldo pendiente ni garantías activas.
      </p>

      <table className="mt-5 w-full border-collapse text-left text-xs tabular-nums">
        <tbody>
          <tr className="border-b border-[#cfdcd4] bg-[#f1f5f2]"><td className="px-2 py-2 font-bold" colSpan={2}>Haberes (+)</td></tr>
          <tr className="border-b border-[#cfdcd4]"><td className="px-2 py-2">Certificados de Aportación acumulados</td><td className="px-2 py-2 text-right">{money(b.certificates)}</td></tr>
          <tr className="border-b border-[#cfdcd4]"><td className="px-2 py-2">Ahorros Anuales <span className="text-[10px] text-[#68746d]">(Ahorro Anual {money(b.annualSavingsBase)} + ordinario {money(b.ordinarySavings)})</span></td><td className="px-2 py-2 text-right">{money(b.annualSavingsTotal)}</td></tr>
          <tr className="border-b border-[#cfdcd4]"><td className="px-2 py-2">Rendimientos acreditados</td><td className="px-2 py-2 text-right">{money(b.rendimientos)}</td></tr>
          <tr className="border-b border-[#cfdcd4] font-semibold"><td className="px-2 py-2">Total haberes</td><td className="px-2 py-2 text-right">{money(b.totalHaberes)}</td></tr>
          <tr className="border-b border-[#cfdcd4] bg-[#f1f5f2]"><td className="px-2 py-2 font-bold" colSpan={2}>Deducciones (−)</td></tr>
          <tr className="border-b border-[#cfdcd4]"><td className="px-2 py-2">Multas pendientes descontadas</td><td className="px-2 py-2 text-right">{money(b.finesApplied)} <span className="text-[10px] text-[#68746d]">de {money(b.finesPending)}</span></td></tr>
          <tr className="border-b border-[#cfdcd4]"><td className="px-2 py-2">Gasto Administrativo</td><td className="px-2 py-2 text-right">{money(b.adminExpenseApplied)} <span className="text-[10px] text-[#68746d]">de {money(b.adminExpense)}</span></td></tr>
          <tr className="border-b border-[#cfdcd4] font-semibold"><td className="px-2 py-2">Total deducciones</td><td className="px-2 py-2 text-right">{money(b.totalDeductions)}</td></tr>
          <tr className="bg-[#eef6f1] font-bold"><td className="px-2 py-2.5">NETO PAGADO AL SOCIO</td><td className="px-2 py-2.5 text-right">{money(b.netPayable)}</td></tr>
        </tbody>
      </table>

      <p className="mt-3 text-[11px]">
        Medio de pago: <strong>{statusLabel(liquidation.paymentMethod)}</strong>
        {liquidation.externalReference ? <> · Referencia: <strong>{liquidation.externalReference}</strong></> : null}
        {liquidation.notes ? <> · Observaciones: {liquidation.notes}</> : null}
      </p>
      {liquidation.journalEntries.length > 0 ? (
        <p className="mt-1 text-[10.5px] text-[#68746d]">
          Asientos contables: {liquidation.journalEntries.map((entry) => `${entry.entryNumber ?? entry.id} (${entry.fund === 'savings' ? 'Fondo de Ahorro' : 'Fondo de Crédito'})`).join(' · ')}. Cuentas de ahorro cerradas.
        </p>
      ) : null}

      <div className="mt-12 grid grid-cols-2 gap-10 text-center text-[11px]">
        <div className="border-t border-[#1e2b24] pt-2 font-semibold">Socio / Recibí conforme<br /><span className="text-[10px] font-normal text-[#68746d]">{liquidation.member.name}</span></div>
        <div className="border-t border-[#1e2b24] pt-2 font-semibold">Presidente/a o Tesorero/a<br /><span className="text-[10px] font-normal text-[#68746d]">{liquidation.association.displayName}</span></div>
      </div>
      <p className="mt-4 text-[9.5px] text-[#68746d]">Documento generado electrónicamente · {dateTime(liquidation.createdAt)} · {number(liquidation.fineIds.length)} multa(s) vinculada(s).</p>
    </article>
  )
}
