import { useEffect, useState, type ReactNode } from 'react'
import {
  ClipboardCopy,
  Download,
  Landmark,
  MessageCircle,
  Printer,
  ShieldCheck,
} from 'lucide-react'
import { Alert, Badge, Button, Modal } from '@/components/ui'
import { ErrorState, LoadingState } from '@/components/ui/States'
import { useMemberDetail } from '@/features/members/hooks'
import { useContributionReceipt, useMemberSavings } from '@/features/savings/hooks'
import type { ContributionReceipt, MemberSavings } from '@/features/savings/api'
import {
  copyReceiptImage,
  downloadReceiptImage,
  type ReceiptImageInput,
} from '@/features/receipts/receiptImage'
import { dateOnly, dateTime, money, statusLabel } from '@/lib/format'
import { getErrorMessage } from '@/lib/forms'
import {
  buildReceiptWhatsAppMessage,
  sendWhatsAppMessage,
} from '@/lib/whatsapp'

type Props = {
  receiptId: string | null
  onClose: () => void
}

type AccountInfo = {
  label: string
  balance?: string
  kind: string
}

type Notice = {
  tone: 'info' | 'success' | 'warning' | 'error'
  title: string
  message: string
}

const operationLabels: Record<string, string> = {
  savings_contribution: 'Aportación a Certificados',
  contribution: 'Aportación',
  savings_deposit: 'Depósito en Fondo de la Caja',
  savings_withdrawal: 'Retiro de Fondo de la Caja',
  voluntary_deposit: 'Depósito al Ahorro Anual',
  voluntary_withdrawal: 'Retiro del Ahorro Anual',
  profit_distribution: 'Rendimiento acreditado',
  loan_payment: 'Pago de cuota de crédito',
  fine_payment: 'Pago de multa',
}

const depositKinds = new Set([
  'savings_contribution',
  'contribution',
  'savings_deposit',
  'voluntary_deposit',
  'profit_distribution',
])

const withdrawalKinds = new Set([
  'savings_withdrawal',
  'voluntary_withdrawal',
])

function receiptKind(data: ContributionReceipt): string {
  return (data.paymentKind ?? '').toLowerCase()
}

function receiptAccountInfo(
  data: ContributionReceipt,
  savings: MemberSavings | undefined,
): AccountInfo {
  const kind = receiptKind(data)

  if (kind === 'savings_contribution' || kind === 'contribution') {
    return {
      label: 'Certificados de Aportación',
      balance: savings?.balances.contributionCertificate,
      kind,
    }
  }

  if (kind === 'savings_deposit' || kind === 'savings_withdrawal') {
    return {
      label: 'Fondo de la Caja',
      balance: savings?.balances.ordinarySavings,
      kind,
    }
  }

  if (
    kind === 'voluntary_deposit' ||
    kind === 'voluntary_withdrawal' ||
    kind === 'profit_distribution'
  ) {
    return {
      label: 'Ahorro Anual',
      balance: savings?.balances.voluntaryCreditFund,
      kind,
    }
  }

  if (kind === 'loan_payment') {
    return { label: 'Pago de crédito', kind }
  }

  if (kind === 'fine_payment') {
    return { label: 'Multas', kind }
  }

  return {
    label: data.fund ? data.fund.name : 'Cuenta del socio',
    balance: savings?.balances.total,
    kind,
  }
}

function receiptOperationLabel(data: ContributionReceipt): string {
  const kind = receiptKind(data)
  return operationLabels[kind] ?? statusLabel(data.paymentKind ?? data.method)
}

function receiptCapitalAmount(data: ContributionReceipt): string | undefined {
  if (data.capital !== undefined) return data.capital
  const kind = receiptKind(data)
  if (depositKinds.has(kind) || withdrawalKinds.has(kind)) return data.amount
  return undefined
}

function receiptStatusLabel(status: string): string {
  if (status === 'confirmed') return 'VALIDADO'
  if (status === 'reversed') return 'ANULADO'
  if (status === 'pending') return 'PENDIENTE'
  return statusLabel(status).toUpperCase()
}

function previousBalanceOf(
  data: ContributionReceipt,
  currentBalance: string | undefined,
): string | null {
  if (!currentBalance) return null
  const current = Number(currentBalance)
  const amount = Number(data.amount)
  if (!Number.isFinite(current) || !Number.isFinite(amount)) return null

  const kind = receiptKind(data)
  if (depositKinds.has(kind)) return (current - amount).toFixed(2)
  if (withdrawalKinds.has(kind)) return (current + amount).toFixed(2)
  return null
}

function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <tr className="border-b border-[#e4ece7] last:border-0">
      <th
        scope="row"
        className="w-[34%] bg-[#f8fbf9] px-3 py-2 text-left align-top text-[10px] font-bold uppercase tracking-wide text-[#68746d]"
      >
        {label}
      </th>
      <td className="px-3 py-2 align-top text-xs font-semibold text-[#1e2b24]">
        {value}
      </td>
    </tr>
  )
}

function BreakdownItem({
  label,
  value,
  accent = false,
}: {
  label: string
  value: string
  accent?: boolean
}) {
  return (
    <div className="rounded-lg border border-[#dbe6e0] bg-white px-3 py-2.5">
      <p className="text-[10px] font-bold uppercase tracking-wide text-[#68746d]">
        {label}
      </p>
      <p className={`mt-1 text-sm font-black ${accent ? 'text-[var(--primary)]' : 'text-[#1e2b24]'}`}>
        {value}
      </p>
    </div>
  )
}

function SignatureBlock({ label, name }: { label: string; name: string }) {
  return (
    <div className="text-center">
      <p className="text-[10px] italic text-[#68746d]">Firma digitalizada</p>
      <div className="mx-auto mt-9 h-px w-full max-w-[240px] bg-[#1e2b24]" />
      <p className="mt-2 text-xs font-bold">{label}</p>
      <p className="mt-0.5 text-[10px] text-[#68746d]">{name}</p>
    </div>
  )
}

export function ReceiptDetailModal({ receiptId, onClose }: Props) {
  const receipt = useContributionReceipt(receiptId)
  const memberId = receipt.data?.member?.id ?? receipt.data?.memberId ?? null
  const member = useMemberDetail(memberId)
  const memberSavings = useMemberSavings(memberId)
  const [notice, setNotice] = useState<Notice | null>(null)
  useEffect(() => {
    setNotice(null)
  }, [receiptId])
  const phone =
    member.data?.contacts.find(
      (contact) => contact.kind === 'phone' || contact.kind === 'mobile',
    )?.value ?? null

  if (!receiptId) return null

  const data = receipt.data
  const account = data ? receiptAccountInfo(data, memberSavings.data) : null
  const operationLabel = data ? receiptOperationLabel(data) : ''
  const statusText = data ? receiptStatusLabel(data.status) : ''
  const memberName = data?.member?.name ?? data?.memberName ?? ''
  const memberCode = data?.member?.memberCode ?? data?.memberCode ?? ''
  const identity =
    member.data?.person.identityNumber ??
    (member.data?.person.identityLast4
      ? `••••${member.data.person.identityLast4}`
      : '')
  const previousBalance = data ? previousBalanceOf(data, account?.balance) : null
  const capitalAmount = data ? receiptCapitalAmount(data) : undefined
  const valueDate = data?.receivedOn ? dateOnly(data.receivedOn) : '—'
  const medioPago = data?.medioPago ?? (data ? statusLabel(data.method) : '—')
  const journalEntryNumber = data?.journalEntry?.entryNumber ?? null
  const recordedAt = data?.createdAt ? dateTime(data.createdAt) : null
  const myName = memberName || 'Socio'

  const imageInput: ReceiptImageInput | null = data
    ? {
        receiptNumber: data.receiptNumber,
        statusLabel: statusText,
        operationLabel,
        amount: money(data.amount),
        memberName: myName,
        memberCode,
        identity,
        accountLabel: account?.label ?? 'Cuenta del socio',
        medioPago,
        externalReference: data.externalReference ?? null,
        valueDate,
        capital: money(capitalAmount),
        interest: money(data.interest),
        penalty: money(data.penalty),
        previousBalance: previousBalance ? money(previousBalance) : null,
        currentBalance: account?.balance ? money(account.balance) : null,
        journalEntryNumber,
        recordedAt,
      }
    : null

  const infoRows: Array<[string, ReactNode]> = data
    ? [
        ['Socio', myName || '—'],
        [
          'Cédula / Código',
          identity ? `${identity} · ${memberCode || '—'}` : memberCode || '—',
        ],
        ['Cuenta afectada', account?.label ?? 'Cuenta del socio'],
        [
          'Medio de pago',
          <span className="inline-flex items-center gap-2">
            {medioPago}
            <Badge tone={medioPago === 'TRANSFERENCIA' ? 'blue' : 'gray'}>
              {medioPago === 'TRANSFERENCIA' ? 'Bancario' : 'Caja'}
            </Badge>
          </span>,
        ],
        ...(data.externalReference
          ? ([
              [
                'Referencia bancaria externa',
                <span className="font-mono text-[11px]">{data.externalReference}</span>,
              ],
            ] as Array<[string, ReactNode]>)
          : []),
        ['Fecha valor', valueDate],
        ...(data.fund
          ? ([['Fondo contable', `${data.fund.code} · ${data.fund.name}`]] as Array<
              [string, ReactNode]
            >)
          : []),
      ]
    : []

  const breakdownItems = data
    ? [
        { label: 'Capital / neto entregado', value: money(capitalAmount) },
        { label: 'Interés', value: money(data.interest) },
        { label: 'Mora / penalidad', value: money(data.penalty) },
        ...(data.adminFee && Number(data.adminFee) > 0
          ? [{ label: 'Gasto Administrativo (ingreso de la Caja)', value: money(data.adminFee) }]
          : []),
        { label: 'Total del comprobante', value: money(data.amount), accent: true },
        { label: 'Saldo anterior', value: previousBalance ? money(previousBalance) : '—' },
        {
          label: 'Saldo actualizado',
          value: account?.balance ? money(account.balance) : '—',
          accent: true,
        },
      ]
    : []

  async function downloadPng() {
    if (!imageInput) return
    try {
      await downloadReceiptImage(imageInput)
      setNotice({
        tone: 'success',
        title: 'Comprobante descargado',
        message: 'La imagen PNG se descargó en alta resolución y está lista para imprimir o adjuntar.',
      })
    } catch (error) {
      setNotice({
        tone: 'error',
        title: 'No se pudo generar la imagen',
        message: getErrorMessage(error),
      })
    }
  }

  async function copyImage() {
    if (!imageInput) return
    try {
      const result = await copyReceiptImage(imageInput)
      setNotice(
        result === 'copied'
          ? {
              tone: 'success',
              title: 'Imagen copiada',
              message:
                'La imagen PNG del comprobante está en el portapapeles. En WhatsApp usa Ctrl + V o “Pegar” para adjuntarla al chat.',
            }
          : {
              tone: 'warning',
              title: 'Imagen descargada',
              message:
                'El navegador no permitió copiar la imagen. Se descargó el PNG: adjúntalo desde el chat de WhatsApp.',
            },
      )
    } catch (error) {
      setNotice({
        tone: 'error',
        title: 'No se pudo preparar la imagen',
        message: getErrorMessage(error),
      })
    }
  }

  function printReceipt() {
    setNotice({
      tone: 'info',
      title: 'Vista de impresión',
      message:
        'En el diálogo del sistema elige A4, A5 o tamaño térmico. El diseño se ajusta al ancho del papel.',
    })
    window.print()
  }

  function sendReceiptByWhatsApp() {
    if (!data || !imageInput) return

    const result = sendWhatsAppMessage({
      phone,
      memberName: myName,
      message: buildReceiptWhatsAppMessage({
        memberName: myName,
        memberCode,
        receiptNumber: data.receiptNumber,
        accountLabel: account?.label ?? 'Cuenta del socio',
        amount: money(data.amount),
        medioPago,
        valueDate: data.receivedOn ? dateOnly(data.receivedOn) : null,
        balance: account?.balance ? money(account.balance) : undefined,
        operation: operationLabel,
        capital: capitalAmount ? money(capitalAmount) : null,
        interest: data.interest ? money(data.interest) : null,
        penalty: data.penalty ? money(data.penalty) : null,
        reference: data.externalReference ?? null,
        previousBalance: previousBalance ? money(previousBalance) : null,
        status: statusText,
      }),
    })

    if (result.status !== 'opened') return

    setNotice({
      tone: 'info',
      title: 'WhatsApp abierto',
      message:
        'El mensaje ejecutivo ya está cargado. Estamos preparando la imagen del comprobante para que la pegues con Ctrl + V o la adjuntes en el chat.',
    })

    void copyReceiptImage(imageInput)
      .then((outcome) => {
        setNotice({
          tone: 'success',
          title: 'Imagen lista para WhatsApp',
          message:
            outcome === 'copied'
              ? 'WhatsApp se abrió con el resumen. La imagen del comprobante ya está copiada: en el chat presiona Ctrl + V o “Pegar”.'
              : 'WhatsApp se abrió con el resumen. La imagen del comprobante se descargó como PNG: adjúntala desde el chat.',
        })
      })
      .catch(() => {
        setNotice({
          tone: 'warning',
          title: 'WhatsApp abierto',
          message:
            'El mensaje se cargó, pero no se pudo preparar la imagen automáticamente. Usa “Descargar comprobante (PNG)” y adjúntala en el chat.',
        })
      })
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={data ? `Comprobante ${data.receiptNumber}` : 'Comprobante'}
      description={
        data
          ? `${memberCode} · ${myName}`.trim()
          : 'Detalle normalizado del comprobante y su trazabilidad contable.'
      }
      size="lg"
      printable
      footer={
        <>
          <Button
            variant="secondary"
            icon={<Printer size={15} />}
            onClick={printReceipt}
            disabled={!data}
          >
            Imprimir / Guardar PDF
          </Button>
          <Button
            variant="secondary"
            icon={<Download size={15} />}
            onClick={() => void downloadPng()}
            disabled={!data}
          >
            Descargar comprobante (PNG)
          </Button>
          <Button
            variant="secondary"
            icon={<ClipboardCopy size={15} />}
            onClick={() => void copyImage()}
            disabled={!data}
          >
            Copiar imagen para WhatsApp
          </Button>
          <Button
            icon={<MessageCircle size={15} />}
            onClick={sendReceiptByWhatsApp}
            disabled={!data}
          >
            Enviar por WhatsApp
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Cerrar
          </Button>
        </>
      }
    >
      {receipt.isPending ? (
        <LoadingState label="Cargando comprobante…" />
      ) : receipt.isError ? (
        <ErrorState
          message={getErrorMessage(receipt.error)}
          onRetry={() => receipt.refetch()}
        />
      ) : data ? (
        <div className="space-y-4">
          {notice ? (
            <Alert tone={notice.tone} title={notice.title}>
              {notice.message}
            </Alert>
          ) : null}

          <div
            id="receipt-print-area"
            className="receipt-official mx-auto w-full max-w-3xl overflow-hidden rounded-2xl border-2 border-[#1b4332] bg-white text-[#1e2b24] shadow-[0_18px_45px_rgba(18,63,51,0.12)]"
          >
            <div className="h-2 bg-[var(--primary)]" />

            <div className="p-5 sm:p-8">
              <div className="flex flex-col gap-4 border-b border-[#dbe6e0] pb-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-[#123326] text-white ring-2 ring-[#8fd0b4]/60">
                    <div className="text-center">
                      <Landmark size={18} className="mx-auto text-[#cfe6da]" />
                      <p className="font-serif text-lg font-bold leading-none">IA</p>
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[var(--primary)]">
                      Caja de Ahorro y Crédito
                    </p>
                    <h2 className="mt-1 max-w-xs text-lg font-black leading-tight tracking-tight sm:text-xl">
                      “INNOVACIÓN AGRO”
                    </h2>
                    <p className="mt-1 text-[11px] font-medium text-[#68746d]">
                      Vinces, Los Ríos · Ecuador
                    </p>
                    <p className="text-[10px] text-[#68746d]">
                      Control interno y respaldo SEPS
                    </p>
                  </div>
                </div>

                <div className="sm:text-right">
                  <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#68746d]">
                    Comprobante oficial
                  </p>
                  <p className="text-base font-black leading-tight sm:text-lg">
                    DE TRANSACCIÓN
                  </p>
                  <span className="mt-2 inline-flex items-center rounded-lg border border-[#cfe6da] bg-[#f2f9f5] px-3 py-1.5 font-mono text-sm font-bold text-[var(--primary)]">
                    {data.receiptNumber}
                  </span>
                </div>
              </div>

              <div className="mt-5 grid gap-4 rounded-xl border border-[#cfe6da] bg-[#f8fbf9] p-4 sm:grid-cols-[1.2fr_1fr] sm:items-center sm:p-5">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#68746d]">
                    Monto total
                  </p>
                  <p className="mt-1 text-4xl font-black tracking-tight text-[var(--primary)]">
                    {money(data.amount)}
                  </p>
                  <p className="mt-1 text-[10px] text-[#68746d]">
                    Dólares de los Estados Unidos de América
                  </p>
                </div>
                <div className="sm:text-right">
                  <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#68746d]">
                    Tipo de operación
                  </p>
                  <p className="mt-1 text-sm font-bold">{operationLabel}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2 sm:justify-end">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-black ${
                        data.status === 'confirmed'
                          ? 'bg-[var(--accent)] text-[var(--primary)]'
                          : data.status === 'reversed'
                            ? 'bg-[var(--danger-soft)] text-[var(--destructive)]'
                            : 'bg-[#fbf3e5] text-[#95621c]'
                      }`}
                    >
                      <ShieldCheck size={13} />
                      {statusText}
                    </span>
                    <Badge tone={medioPago === 'TRANSFERENCIA' ? 'blue' : 'gray'}>
                      {medioPago}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="mt-5">
                <p className="mb-2 text-[10px] font-black uppercase tracking-[0.14em] text-[var(--primary)]">
                  Información del socio y la operación
                </p>
                <div className="overflow-hidden rounded-xl border border-[#dbe6e0]">
                  <table className="w-full border-collapse text-left">
                    <tbody>
                      {infoRows.map(([label, value]) => (
                        <InfoRow key={label} label={label} value={value} />
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="mt-5">
                <p className="mb-2 text-[10px] font-black uppercase tracking-[0.14em] text-[var(--primary)]">
                  Desglose de valores
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {breakdownItems.map((item) => (
                    <BreakdownItem
                      key={item.label}
                      label={item.label}
                      value={item.value}
                      accent={item.accent}
                    />
                  ))}
                </div>
              </div>

              <div className="mt-7 grid gap-5 border-t border-[#dbe6e0] pt-6 sm:grid-cols-2">
                <SignatureBlock
                  label="Tesorero / Recaudador"
                  name="Caja de Ahorro y Crédito “Innovación Agro”"
                />
                <SignatureBlock label="Recibí Conforme - Socio" name={myName} />
              </div>

              <div className="mt-5 flex flex-col items-center gap-3 rounded-xl border border-dashed border-[#a9cbb9] bg-[#f8fbf9] p-3 text-center sm:flex-row sm:text-left">
                <div className="grid h-16 w-16 shrink-0 place-items-center rounded-full border-2 border-dashed border-[var(--primary)] text-[8px] font-black uppercase leading-tight tracking-wide text-[var(--primary)]">
                  Sello
                  <br />
                  Institucional
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-wide text-[var(--primary)]">
                    Nota de control interno SEPS
                  </p>
                  <p className="mt-1 text-[10px] leading-relaxed text-[#68746d]">
                    Documento emitido por ASOCIA como comprobante oficial de la
                    operación. Válido como respaldo interno, contable y para los
                    controles de la Superintendencia de Economía Popular y Solidaria.
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#e4ece7] pt-3 text-[9px] text-[#68746d]">
                <span>
                  Trazabilidad:{' '}
                  {data.journalEntry
                    ? `${data.journalEntry.entryNumber} · ${statusLabel(data.journalEntry.status)}`
                    : 'Sin asiento contable vinculado'}
                  {recordedAt ? ` · Registrado ${recordedAt}` : ''}
                </span>
                <span>Secuencia COM-YYYY-NNNNNN · Los históricos RC- se conservan.</span>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </Modal>
  )
}
