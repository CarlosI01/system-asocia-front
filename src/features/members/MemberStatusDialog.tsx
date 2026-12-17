import { Alert } from '@/components/ui'
import { Button } from '@/components/ui/Button'
import { Field, FormGrid, Input, Select, Textarea } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import type { MemberDetail, MemberStatus } from '@/features/members/api'
import { useChangeMemberStatus } from '@/features/members/hooks'
import { changeMemberStatusSchema, memberStatusValues } from '@/features/members/schemas'
import { getErrorMessage, useZodForm } from '@/lib/forms'
import { statusLabel, todayIso } from '@/lib/format'

export function MemberStatusDialog({
  open,
  onClose,
  member,
}: {
  open: boolean
  onClose: () => void
  member: MemberDetail
}) {
  const mutation = useChangeMemberStatus(member.member.id)
  const form = useZodForm(changeMemberStatusSchema, {
    status: member.member.status,
    reason: '',
    effectiveOn: todayIso(),
    note: '',
    contributionMissesAtDecision: String(member.membership.missedContributions),
    version: String(member.member.version),
  })

  function submit() {
    const parsed = form.validate()
    if (!parsed) return

    mutation.mutate(
      {
        status: parsed.status,
        reason: parsed.reason,
        effectiveOn: parsed.effectiveOn || undefined,
        note: parsed.note || undefined,
        contributionMissesAtDecision: parsed.contributionMissesAtDecision
          ? Number(parsed.contributionMissesAtDecision)
          : undefined,
        version: parsed.version,
      },
      { onSuccess: onClose },
    )
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Cambiar estado de membresía"
      description={`${member.person.name} · ${member.member.memberCode}. El cambio queda auditado.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button loading={mutation.isPending} onClick={submit}>
            Registrar cambio
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.isError ? <Alert tone="error">{getErrorMessage(mutation.error)}</Alert> : null}
        <FormGrid>
          <Field label="Nuevo estado" required error={form.errors.status}>
            <Select value={form.values.status} onChange={(event) => form.setValue('status', event.target.value as MemberStatus)}>
              {memberStatusValues.map((status) => (
                <option key={status} value={status}>
                  {statusLabel(status)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Fecha efectiva" error={form.errors.effectiveOn}>
            <Input type="date" value={form.values.effectiveOn} onChange={(event) => form.setValue('effectiveOn', event.target.value)} />
          </Field>
          <Field label="Faltas al decidir" error={form.errors.contributionMissesAtDecision}>
            <Input
              type="number"
              min={0}
              value={form.values.contributionMissesAtDecision}
              onChange={(event) => form.setValue('contributionMissesAtDecision', event.target.value)}
            />
          </Field>
        </FormGrid>
        <Field label="Motivo" required error={form.errors.reason}>
          <Textarea rows={3} value={form.values.reason} onChange={(event) => form.setValue('reason', event.target.value)} />
        </Field>
        <Field label="Nota interna" error={form.errors.note}>
          <Textarea rows={2} value={form.values.note} onChange={(event) => form.setValue('note', event.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
