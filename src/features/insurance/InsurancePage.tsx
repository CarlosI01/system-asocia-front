import { useState } from 'react'
import { BadgeCheck, FileHeart, HeartHandshake, Plus, ShieldCheck, Trash2, Users } from 'lucide-react'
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
  Select,
  StatCard,
  Tabs,
  Textarea,
  type Column,
} from '@/components/ui'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States'
import { useAuthStore } from '@/stores/useAuthStore'
import { useMembers, useMyMember } from '@/features/members/hooks'
import {
  useBeneficiaries,
  useClaimAction,
  useCreateBeneficiary,
  useCreateClaim,
  useCreateCoverage,
  useCreateInsurancePolicy,
  useDeleteBeneficiary,
  useInsuranceClaims,
  useInsuranceCoverages,
  useInsurancePolicies,
  useSetCoverageStatus,
} from '@/features/insurance/hooks'
import type { Beneficiary, InsuranceClaim, InsurancePolicy, InsuranceProgram } from '@/features/insurance/api'
import { beneficiarySchema, claimSchema, coverageSchema, policySchema } from '@/features/insurance/schemas'
import { dateOnly, dateTime, money, number, percent, statusLabel, todayIso } from '@/lib/format'
import { getErrorMessage, useZodForm } from '@/lib/forms'

const tabs = [
  { key: 'plans', label: 'Planes', icon: <HeartHandshake size={14} /> },
  { key: 'policies', label: 'Pólizas', icon: <BadgeCheck size={14} /> },
  { key: 'beneficiaries', label: 'Beneficiarios', icon: <Users size={14} /> },
  { key: 'claims', label: 'Reclamos', icon: <FileHeart size={14} /> },
]

export default function InsurancePage() {
  const canCollect = useAuthStore((state) => state.can('insurance.collect'))
  const canSeeAll = useAuthStore((state) => state.can('insurance.collect') || state.can('members.manage'))
  const [tab, setTab] = useState('plans')
  const [coverageOpen, setCoverageOpen] = useState(false)
  const [policyOpen, setPolicyOpen] = useState(false)
  const [beneficiaryOpen, setBeneficiaryOpen] = useState(false)
  const [claimOpen, setClaimOpen] = useState(false)
  const [selectedClaim, setSelectedClaim] = useState<InsuranceClaim | null>(null)
  const [claimAction, setClaimAction] = useState<{ claim: InsuranceClaim; type: 'advance' | 'approve' | 'reject' | 'deliver' } | null>(null)
  const [policyPage, setPolicyPage] = useState(1)
  const [claimPage, setClaimPage] = useState(1)
  const [memberId, setMemberId] = useState('')
  const [memberFilter, setMemberFilter] = useState('')
  const [claimStatus, setClaimStatus] = useState('')
  const [policyStatus, setPolicyStatus] = useState('')

  const me = useMyMember(!canSeeAll)
  const members = useMembers({ page: 1, limit: 100, sort: 'memberCode:asc' }, canSeeAll)
  const coverages = useInsuranceCoverages()
  const policies = useInsurancePolicies({ page: policyPage, limit: 20, status: policyStatus || undefined, memberId: memberFilter || undefined })
  const effectiveMember = canSeeAll ? memberFilter : me.data?.member.id ?? ''
  const beneficiaries = useBeneficiaries({ memberId: effectiveMember || undefined })
  const claims = useInsuranceClaims({ page: claimPage, limit: 20, status: claimStatus || undefined, memberId: memberFilter || undefined })

  const policyColumns: Array<Column<InsurancePolicy>> = [
    { key: 'policy', header: 'Póliza', cell: (row) => <div><p className="font-mono text-[11px] font-semibold">{row.coverageCode}</p><p className="text-[11px] text-[var(--muted-foreground)]">{row.program.name}</p></div> },
    { key: 'member', header: 'Socio', cell: (row) => <div><p className="font-medium">{row.memberName}</p><p className="text-[11px] text-[var(--muted-foreground)]">{row.memberCode}</p></div> },
    { key: 'status', header: 'Estado', cell: (row) => <Badge tone={row.status === 'active' && row.vigente ? 'green' : row.status === 'active' ? 'amber' : 'gray'}>{statusLabel(row.status)}</Badge> },
    { key: 'limit', header: 'Cobertura', className: 'text-right', headerClassName: 'text-right', cell: (row) => <div><p className="font-medium tabular-nums">{money(row.coverageLimit)}</p><p className="text-[10.5px] text-[var(--muted-foreground)]">Disponible {money(row.availableCoverage)}</p></div> },
    { key: 'dates', header: 'Vigencia', cell: (row) => <span className="text-[11px]">{dateOnly(row.startsOn)} → {dateOnly(row.endsOn)}</span> },
  ]

  const beneficiaryColumns: Array<Column<Beneficiary>> = [
    { key: 'name', header: 'Beneficiario', cell: (row) => <div><p className="font-medium">{row.name}</p><p className="text-[11px] text-[var(--muted-foreground)]">{row.relationship} · {row.reviewStatus}</p></div> },
    { key: 'percent', header: '%', cell: (row) => percent(row.allocationPercent) },
    { key: 'identity', header: 'Identificación', cell: (row) => (row.identityLast4 ? `••••${row.identityLast4}` : '—') },
    { key: 'validity', header: 'Vigencia', cell: (row) => `${dateOnly(row.validFrom)} → ${dateOnly(row.validTo)}` },
    ...(canCollect ? [{
      key: 'action', header: '', cell: (row: Beneficiary) => <BeneficiaryDelete beneficiary={row} />, className: 'text-right', headerClassName: 'text-right',
    }] : []),
  ]

  const claimColumns: Array<Column<InsuranceClaim>> = [
    { key: 'claim', header: 'Reclamo', cell: (row) => <div><p className="font-mono text-[11px] font-semibold">{row.claimNumber}</p><p className="text-[11px] text-[var(--muted-foreground)]">{row.claimType} · {row.coverageCode}</p></div> },
    { key: 'member', header: 'Socio', cell: (row) => <div><p className="font-medium">{row.memberName}</p><p className="text-[11px] text-[var(--muted-foreground)]">{row.memberCode}</p></div> },
    { key: 'amount', header: 'Solicitado', cell: (row) => <span className="tabular-nums">{money(row.requestedAmount)}</span>, className: 'text-right', headerClassName: 'text-right' },
    { key: 'status', header: 'Estado', cell: (row) => <Badge tone={row.status === 'paid' ? 'green' : row.status === 'rejected' ? 'red' : 'amber'}>{statusLabel(row.status)}</Badge> },
    { key: 'date', header: 'Siniestro', cell: (row) => dateOnly(row.occurredOn) },
    { key: 'action', header: '', cell: (row) => <Button size="sm" variant="secondary" onClick={() => setSelectedClaim(row)}>Abrir</Button>, className: 'text-right', headerClassName: 'text-right' },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Protección"
        title="Seguro"
        description="Planes versionados, pólizas por socio, beneficiarios con PII protegida y reclamos con liquidación atómica."
        actions={
          <div className="flex flex-wrap gap-2">
            {canCollect ? <Button icon={<Plus size={15} />} onClick={() => setCoverageOpen(true)}>Nuevo plan</Button> : null}
            {canCollect ? <Button variant="secondary" icon={<Plus size={15} />} onClick={() => setPolicyOpen(true)}>Emitir póliza</Button> : null}
          </div>
        }
      />
      <Tabs items={tabs} value={tab} onChange={setTab} className="mb-4" />

      {tab === 'plans' ? (
        coverages.isError ? <ErrorState message={getErrorMessage(coverages.error)} onRetry={() => coverages.refetch()} /> : coverages.isPending ? <LoadingState /> : (coverages.data?.length ?? 0) === 0 ? (
          <EmptyState title="Sin planes de seguro" description="Crea el primer plan para emitir pólizas." action={canCollect ? <Button icon={<Plus size={15} />} onClick={() => setCoverageOpen(true)}>Crear plan</Button> : undefined} icon={<HeartHandshake size={18} />} />
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {coverages.data?.map((plan: InsuranceProgram) => <PlanCard key={plan.id} plan={plan} canCollect={canCollect} />)}
          </div>
        )
      ) : null}

      {tab === 'policies' ? (
        <div className="space-y-3">
          <div className="toolbar-surface">
            {canSeeAll ? <Select className="w-auto min-w-56" value={memberFilter} onChange={(event) => { setMemberFilter(event.target.value); setPolicyPage(1) }}><option value="">Todos los socios</option>{(members.data?.data ?? []).map((member) => <option key={member.id} value={member.id}>{member.memberCode} · {member.name}</option>)}</Select> : null}
            <Select className="w-auto min-w-40" value={policyStatus} onChange={(event) => { setPolicyStatus(event.target.value); setPolicyPage(1) }}><option value="">Todos los estados</option>{['pending', 'active', 'expired', 'lapsed', 'cancelled'].map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}</Select>
          </div>
          <Card>
            {policies.isError ? <ErrorState message={getErrorMessage(policies.error)} onRetry={() => policies.refetch()} /> : <><DataTable columns={policyColumns} rows={policies.data?.data ?? []} rowKey={(row) => row.id} loading={policies.isPending} emptyTitle="Sin pólizas" /><Pagination meta={policies.data?.meta} onChange={setPolicyPage} /></>}
          </Card>
        </div>
      ) : null}

      {tab === 'beneficiaries' ? (
        <div className="space-y-3">
          <div className="toolbar-surface">
            {canSeeAll ? <Select className="w-auto min-w-56" value={memberFilter} onChange={(event) => setMemberFilter(event.target.value)}><option value="">Selecciona un socio…</option>{(members.data?.data ?? []).map((member) => <option key={member.id} value={member.id}>{member.memberCode} · {member.name}</option>)}</Select> : <Badge tone="blue">Mi designación · {me.data?.member.memberCode ?? '—'}</Badge>}
            <Badge tone={beneficiaries.data?.meta.summary?.complete ? 'green' : 'amber'}>Total {percent(beneficiaries.data?.meta.summary?.totalPercentage)}</Badge>
            {canCollect ? <Button size="sm" icon={<Plus size={14} />} disabled={!effectiveMember} onClick={() => setBeneficiaryOpen(true)}>Agregar beneficiario</Button> : null}
          </div>
          <Card>
            {beneficiaries.isError ? <ErrorState message={getErrorMessage(beneficiaries.error)} onRetry={() => beneficiaries.refetch()} /> : <DataTable columns={beneficiaryColumns} rows={beneficiaries.data?.data ?? []} rowKey={(row) => row.id} loading={beneficiaries.isPending} emptyTitle="Sin beneficiarios" emptyDescription="Selecciona un socio y registra la designación." />}
          </Card>
        </div>
      ) : null}

      {tab === 'claims' ? (
        <div className="space-y-3">
          <div className="toolbar-surface">
            <Select className="w-auto min-w-44" value={claimStatus} onChange={(event) => { setClaimStatus(event.target.value); setClaimPage(1) }}><option value="">Todos los estados</option>{['submitted', 'verifying', 'evaluating', 'approved', 'rejected', 'paid', 'cancelled'].map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}</Select>
            <Button size="sm" icon={<Plus size={14} />} onClick={() => setClaimOpen(true)}>Registrar reclamo</Button>
          </div>
          <Card>
            {claims.isError ? <ErrorState message={getErrorMessage(claims.error)} onRetry={() => claims.refetch()} /> : <><DataTable columns={claimColumns} rows={claims.data?.data ?? []} rowKey={(row) => row.id} loading={claims.isPending} emptyTitle="Sin reclamos" /><Pagination meta={claims.data?.meta} onChange={setClaimPage} /></>}
          </Card>
        </div>
      ) : null}

      {coverageOpen ? <CoverageDialog open={coverageOpen} onClose={() => setCoverageOpen(false)} /> : null}
      {policyOpen ? <PolicyDialog open={policyOpen} onClose={() => setPolicyOpen(false)} plans={coverages.data ?? []} members={members.data?.data ?? []} canSeeAll={canSeeAll} ownMemberId={me.data?.member.id} /> : null}
      {beneficiaryOpen ? <BeneficiaryDialog open={beneficiaryOpen} onClose={() => setBeneficiaryOpen(false)} members={members.data?.data ?? []} canSeeAll={canSeeAll} ownMemberId={me.data?.member.id} defaultMemberId={effectiveMember} summary={beneficiaries.data?.meta.summary ?? null} /> : null}
      {claimOpen ? <ClaimDialog open={claimOpen} onClose={() => setClaimOpen(false)} members={members.data?.data ?? []} canSeeAll={canSeeAll} ownMemberId={me.data?.member.id} /> : null}
      {selectedClaim ? (
        <ClaimDetailModal
          claim={selectedClaim}
          canCollect={canCollect}
          onClose={() => setSelectedClaim(null)}
          onAction={(type) => { setClaimAction({ claim: selectedClaim, type }); setSelectedClaim(null) }}
        />
      ) : null}
      {claimAction ? <ClaimActionDialog action={claimAction} onClose={() => setClaimAction(null)} /> : null}
    </div>
  )
}

function PlanCard({ plan, canCollect }: { plan: InsuranceProgram; canCollect: boolean }) {
  const status = useSetCoverageStatus()
  return (
    <Card>
      <CardHeader title={plan.name} description={`${plan.code} · ${statusLabel(plan.coverageKind)} · ${plan.insurerName ?? 'Administración interna'}`} icon={<ShieldCheck size={16} />} actions={<Badge tone={plan.active ? 'green' : 'gray'}>{plan.active ? 'Activo' : 'Inactivo'}</Badge>} />
      <div className="grid grid-cols-2 gap-2 p-4 text-[11.5px]">
        <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Cobertura</p><p className="mt-1 font-semibold tabular-nums">{money(plan.currentVersion?.coverageLimit)}</p></div>
        <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Prima</p><p className="mt-1 font-semibold tabular-nums">{money(plan.currentVersion?.premiumAmount)}</p></div>
        <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Vigencia</p><p className="mt-1 font-semibold">{dateOnly(plan.currentVersion?.effectiveFrom)} → {dateOnly(plan.currentVersion?.effectiveTo)}</p></div>
        <div className="rounded-lg border border-[var(--border)] bg-[#fafbfa] p-3"><p className="text-[10.5px] text-[var(--muted-foreground)]">Versión</p><p className="mt-1 font-semibold">v{plan.currentVersion?.version ?? '—'}</p></div>
      </div>
      {canCollect ? <div className="border-t border-[var(--border)] bg-[#fafbfa] p-3"><Button size="sm" variant="secondary" loading={status.isPending} onClick={() => status.mutate({ id: plan.id, input: { active: !plan.active, reason: 'Cambio desde el panel' } })}>{plan.active ? 'Desactivar plan' : 'Activar plan'}</Button></div> : null}
    </Card>
  )
}

function BeneficiaryDelete({ beneficiary }: { beneficiary: Beneficiary }) {
  const mutation = useDeleteBeneficiary()
  return <Button size="sm" variant="danger" icon={<Trash2 size={13} />} loading={mutation.isPending} onClick={() => mutation.mutate(beneficiary.id)}>Baja</Button>
}

function CoverageDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const mutation = useCreateCoverage()
  const form = useZodForm(coverageSchema, {
    code: '', name: '', coverageKind: 'life', insurerName: '', premiumAmount: '0.00', fixedDeathBenefit: '1000.00', coverageDurationMonths: '12', effectiveFrom: todayIso(), active: true,
  })
  function submit() {
    const parsed = form.validate()
    if (!parsed) return
    mutation.mutate({ ...parsed, insurerName: parsed.insurerName || null, fixedDeathBenefit: parsed.fixedDeathBenefit || null, coverageDurationMonths: parsed.coverageDurationMonths, effectiveFrom: parsed.effectiveFrom || undefined, conditions: {} }, { onSuccess: onClose })
  }
  return <Modal open={open} onClose={onClose} title="Nuevo plan de seguro" description="Crea el programa y su versión 1." footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button loading={mutation.isPending} onClick={submit}>Crear plan</Button></>}>
    <div className="space-y-4">
      {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
      <FormGrid>
        <Field label="Código" required error={form.errors.code}><Input value={form.values.code} onChange={(event) => form.setValue('code', event.target.value)} /></Field>
        <Field label="Nombre" required error={form.errors.name}><Input value={form.values.name} onChange={(event) => form.setValue('name', event.target.value)} /></Field>
        <Field label="Tipo"><Input value={form.values.coverageKind} onChange={(event) => form.setValue('coverageKind', event.target.value)} /></Field>
        <Field label="Aseguradora"><Input value={form.values.insurerName} onChange={(event) => form.setValue('insurerName', event.target.value)} /></Field>
        <Field label="Prima" error={form.errors.premiumAmount}><Input value={form.values.premiumAmount} onChange={(event) => form.setValue('premiumAmount', event.target.value)} /></Field>
        <Field label="Cobertura fija" error={form.errors.fixedDeathBenefit}><Input value={form.values.fixedDeathBenefit} onChange={(event) => form.setValue('fixedDeathBenefit', event.target.value)} /></Field>
        <Field label="Duración (meses)"><Input type="number" value={form.values.coverageDurationMonths} onChange={(event) => form.setValue('coverageDurationMonths', event.target.value)} /></Field>
        <Field label="Vigente desde"><Input type="date" value={form.values.effectiveFrom} onChange={(event) => form.setValue('effectiveFrom', event.target.value)} /></Field>
      </FormGrid>
    </div>
  </Modal>
}

function PolicyDialog({ open, onClose, plans, members, canSeeAll, ownMemberId }: { open: boolean; onClose: () => void; plans: InsuranceProgram[]; members: Array<{ id: string; memberCode: string; name: string }>; canSeeAll: boolean; ownMemberId?: string }) {
  const mutation = useCreateInsurancePolicy()
  const availablePlans = plans.filter((plan) => plan.active && plan.currentVersion)
  const form = useZodForm(policySchema, {
    memberId: ownMemberId ?? '', programVersionId: availablePlans[0]?.currentVersion?.id ?? '', startsOn: todayIso(), endsOn: '', status: 'active',
  })
  function submit() {
    const parsed = form.validate()
    if (!parsed) return
    mutation.mutate({ memberId: parsed.memberId, programVersionId: parsed.programVersionId, startsOn: parsed.startsOn || undefined, endsOn: parsed.endsOn || null, status: parsed.status }, { onSuccess: onClose })
  }
  return <Modal open={open} onClose={onClose} title="Emitir póliza" description="La póliza se emite contra la versión vigente del plan." footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button loading={mutation.isPending} onClick={submit}>Emitir póliza</Button></>}>
    <div className="space-y-4">
      {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
      {availablePlans.length === 0 ? <Alert tone="warning">No hay planes activos con versión vigente.</Alert> : null}
      <FormGrid>
        <Field label="Socio" required error={form.errors.memberId}>{canSeeAll ? <Select value={form.values.memberId} onChange={(event) => form.setValue('memberId', event.target.value)}><option value="">Selecciona…</option>{members.map((member) => <option key={member.id} value={member.id}>{member.memberCode} · {member.name}</option>)}</Select> : <Input value={form.values.memberId} readOnly />}</Field>
        <Field label="Plan / versión" required error={form.errors.programVersionId}><Select value={form.values.programVersionId} onChange={(event) => form.setValue('programVersionId', event.target.value)}><option value="">Selecciona…</option>{availablePlans.map((plan) => <option key={plan.currentVersion!.id} value={plan.currentVersion!.id}>{plan.name} · v{plan.currentVersion!.version}</option>)}</Select></Field>
        <Field label="Inicio"><Input type="date" value={form.values.startsOn} onChange={(event) => form.setValue('startsOn', event.target.value)} /></Field>
        <Field label="Fin"><Input type="date" value={form.values.endsOn} onChange={(event) => form.setValue('endsOn', event.target.value)} /></Field>
        <Field label="Estado"><Select value={form.values.status} onChange={(event) => form.setValue('status', event.target.value)}><option value="active">Activa</option><option value="pending">Pendiente</option></Select></Field>
      </FormGrid>
    </div>
  </Modal>
}

function BeneficiaryDialog({ open, onClose, members, canSeeAll, ownMemberId, defaultMemberId, summary }: { open: boolean; onClose: () => void; members: Array<{ id: string; memberCode: string; name: string }>; canSeeAll: boolean; ownMemberId?: string; defaultMemberId: string; summary: { totalPercentage: string; complete: boolean } | null }) {
  const mutation = useCreateBeneficiary()
  const available = Math.max(100 - Number(summary?.totalPercentage ?? 0), 0)
  const form = useZodForm(beneficiarySchema, {
    memberId: defaultMemberId || ownMemberId || '', givenNames: '', familyNames: '', relationship: '', allocationPercent: available.toFixed(2), identityType: '', identityNumber: '', birthDate: '',
  })
  function submit() {
    const parsed = form.validate()
    if (!parsed) return
    if (Number(parsed.allocationPercent) > available + 0.0001) return
    mutation.mutate({ memberId: parsed.memberId, givenNames: parsed.givenNames, familyNames: parsed.familyNames, relationship: parsed.relationship, allocationPercent: parsed.allocationPercent, identityType: parsed.identityType || undefined, identityNumber: parsed.identityNumber || undefined, birthDate: parsed.birthDate || undefined }, { onSuccess: onClose })
  }
  return <Modal open={open} onClose={onClose} title="Registrar beneficiario" description={`Porcentaje disponible: ${available.toFixed(2)}%. La suma no puede superar 100%.`} footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button loading={mutation.isPending} onClick={submit}>Agregar</Button></>}>
    <div className="space-y-4">
      {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
      {Number(form.values.allocationPercent) > available ? <Alert tone="warning">El porcentaje supera el disponible.</Alert> : null}
      <FormGrid>
        <Field label="Socio" required error={form.errors.memberId} hint="Selecciona el socio en la pestaña antes de agregar."><Input value={form.values.memberId} readOnly /></Field>
        <Field label="Nombres" required error={form.errors.givenNames}><Input value={form.values.givenNames} onChange={(event) => form.setValue('givenNames', event.target.value)} /></Field>
        <Field label="Apellidos" required error={form.errors.familyNames}><Input value={form.values.familyNames} onChange={(event) => form.setValue('familyNames', event.target.value)} /></Field>
        <Field label="Relación" required error={form.errors.relationship}><Input value={form.values.relationship} onChange={(event) => form.setValue('relationship', event.target.value)} /></Field>
        <Field label="Porcentaje" required error={form.errors.allocationPercent}><Input value={form.values.allocationPercent} onChange={(event) => form.setValue('allocationPercent', event.target.value)} /></Field>
        <Field label="Tipo de identificación"><Input value={form.values.identityType} onChange={(event) => form.setValue('identityType', event.target.value)} /></Field>
        <Field label="Identificación" hint="Se cifra; solo se devuelven los últimos 4 dígitos."><Input value={form.values.identityNumber} onChange={(event) => form.setValue('identityNumber', event.target.value)} /></Field>
        <Field label="Nacimiento"><Input type="date" value={form.values.birthDate} onChange={(event) => form.setValue('birthDate', event.target.value)} /></Field>
      </FormGrid>
    </div>
  </Modal>
}

function ClaimDialog({ open, onClose, members, canSeeAll, ownMemberId }: { open: boolean; onClose: () => void; members: Array<{ id: string; memberCode: string; name: string }>; canSeeAll: boolean; ownMemberId?: string }) {
  const [memberId, setMemberId] = useState(ownMemberId ?? '')
  const policies = useInsurancePolicies({ page: 1, limit: 100, memberId: canSeeAll ? memberId || undefined : ownMemberId })
  const mutation = useCreateClaim()
  const form = useZodForm(claimSchema, { memberId: ownMemberId ?? '', coverageId: '', claimType: 'death', occurredOn: todayIso(), requestedAmount: '100.00', reason: '' })
  function submit() {
    const parsed = form.validate()
    if (!parsed) return
    mutation.mutate({ ...parsed, documentIds: [] }, { onSuccess: onClose })
  }
  return <Modal open={open} onClose={onClose} title="Registrar reclamo" description="La póliza debe estar activa y vigente en la fecha del siniestro." footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button loading={mutation.isPending} onClick={submit}>Registrar</Button></>}>
    <div className="space-y-4">
      {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
      <FormGrid>
        <Field label="Socio" required error={form.errors.memberId}>{canSeeAll ? <Select value={form.values.memberId} onChange={(event) => { form.setValue('memberId', event.target.value); setMemberId(event.target.value) }}><option value="">Selecciona…</option>{members.map((member) => <option key={member.id} value={member.id}>{member.memberCode} · {member.name}</option>)}</Select> : <Input value={form.values.memberId} readOnly />}</Field>
        <Field label="Póliza" required error={form.errors.coverageId}><Select value={form.values.coverageId} onChange={(event) => form.setValue('coverageId', event.target.value)}><option value="">Selecciona…</option>{(policies.data?.data ?? []).map((policy) => <option key={policy.id} value={policy.id}>{policy.coverageCode} · {policy.program.name}</option>)}</Select></Field>
        <Field label="Tipo de reclamo" required error={form.errors.claimType}><Input value={form.values.claimType} onChange={(event) => form.setValue('claimType', event.target.value)} /></Field>
        <Field label="Fecha del siniestro" required error={form.errors.occurredOn}><Input type="date" value={form.values.occurredOn} onChange={(event) => form.setValue('occurredOn', event.target.value)} /></Field>
        <Field label="Monto solicitado" required error={form.errors.requestedAmount}><Input value={form.values.requestedAmount} onChange={(event) => form.setValue('requestedAmount', event.target.value)} /></Field>
      </FormGrid>
      <Field label="Motivo" required error={form.errors.reason}><Textarea rows={3} value={form.values.reason} onChange={(event) => form.setValue('reason', event.target.value)} /></Field>
    </div>
  </Modal>
}

function ClaimDetailModal({ claim, canCollect, onClose, onAction }: { claim: InsuranceClaim; canCollect: boolean; onClose: () => void; onAction: (type: 'advance' | 'approve' | 'reject' | 'deliver') => void }) {
  const canAdvance = ['submitted', 'verifying'].includes(claim.status)
  const canApprove = claim.status === 'evaluating'
  return (
    <Modal open onClose={onClose} title={`${claim.claimNumber} · ${statusLabel(claim.status)}`} description={`${claim.memberName} · ${claim.program.name} · ${claim.coverageCode}`} size="lg">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          <div className="rounded bg-[var(--muted)] p-2.5"><p className="text-[var(--muted-foreground)]">Solicitado</p><p className="font-semibold">{money(claim.requestedAmount)}</p></div>
          <div className="rounded bg-[var(--muted)] p-2.5"><p className="text-[var(--muted-foreground)]">Aprobado</p><p className="font-semibold">{money(claim.approvedAmount)}</p></div>
          <div className="rounded bg-[var(--muted)] p-2.5"><p className="text-[var(--muted-foreground)]">Cobertura</p><p className="font-semibold">{money(claim.coverageLimit)}</p></div>
          <div className="rounded bg-[var(--muted)] p-2.5"><p className="text-[var(--muted-foreground)]">Disponible</p><p className="font-semibold">{money(claim.availableCoverage)}</p></div>
        </div>
        <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">{claim.reason}</p>
        <p className="text-xs text-[var(--muted-foreground)]">Siniestro {dateOnly(claim.occurredOn)} · reportado {dateOnly(claim.reportedOn)} · póliza {claim.policyVigente ? 'vigente' : 'no vigente'}</p>
        {canCollect ? (
          <div className="flex flex-wrap gap-2">
            {canAdvance ? <Button size="sm" variant="secondary" onClick={() => onAction('advance')}>Avanzar etapa</Button> : null}
            {canApprove ? <Button size="sm" onClick={() => onAction('approve')}>Aprobar</Button> : null}
            {!['paid', 'rejected', 'cancelled'].includes(claim.status) ? <Button size="sm" variant="danger" onClick={() => onAction('reject')}>Rechazar</Button> : null}
            {claim.status === 'approved' ? <Button size="sm" icon={<BadgeCheck size={14} />} onClick={() => onAction('deliver')}>Liquidar</Button> : null}
          </div>
        ) : null}
      </div>
    </Modal>
  )
}

function ClaimActionDialog({ action, onClose }: { action: { claim: InsuranceClaim; type: 'advance' | 'approve' | 'reject' | 'deliver' }; onClose: () => void }) {
  const mutation = useClaimAction(action.claim.id)
  const [amount, setAmount] = useState(action.claim.approvedAmount ?? action.claim.requestedAmount)
  const [note, setNote] = useState('')
  const [reason, setReason] = useState('')
  const [method, setMethod] = useState('cash')
  const [paidAt, setPaidAt] = useState(todayIso())

  const titles = { advance: 'Avanzar reclamo', approve: 'Aprobar reclamo', reject: 'Rechazar reclamo', deliver: 'Liquidar reclamo' }

  function submit() {
    const input: Record<string, unknown> = { note: note || undefined }
    if (action.type === 'advance') {
      input.toStatus = action.claim.status === 'submitted' ? 'verifying' : 'evaluating'
    }
    if (action.type === 'approve') input.approvedAmount = amount
    if (action.type === 'reject') input.reason = reason
    if (action.type === 'deliver') { input.method = method; input.paidAt = paidAt || undefined }
    mutation.mutate({ type: action.type, input }, { onSuccess: onClose })
  }

  return (
    <Modal open onClose={onClose} title={titles[action.type]} description={`${action.claim.claimNumber} · ${statusLabel(action.claim.status)}`} footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button loading={mutation.isPending} onClick={submit}>Confirmar</Button></>}>
      <div className="space-y-3">
        {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
        {action.type === 'approve' ? <Field label="Monto aprobado" required><Input value={amount} onChange={(event) => setAmount(event.target.value)} /></Field> : null}
        {action.type === 'reject' ? <Field label="Motivo" required><Textarea rows={3} value={reason} onChange={(event) => setReason(event.target.value)} /></Field> : null}
        {action.type === 'deliver' ? <FormGrid><Field label="Método"><Select value={method} onChange={(event) => setMethod(event.target.value)}><option value="cash">Efectivo</option><option value="bank_transfer">Transferencia</option></Select></Field><Field label="Fecha de pago"><Input type="date" value={paidAt} onChange={(event) => setPaidAt(event.target.value)} /></Field></FormGrid> : null}
        <Field label="Nota"><Textarea rows={2} value={note} onChange={(event) => setNote(event.target.value)} /></Field>
      </div>
    </Modal>
  )
}
