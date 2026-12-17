/**
 * Render nativo del comprobante oficial en un canvas de alta resolución.
 *
 * No usa dependencias externas para evitar romper el build de Vite. El mismo
 * diseño institucional del modal se replica aquí para descargar/copiar una
 * imagen PNG lista para adjuntar en WhatsApp.
 */

export type ReceiptImageInput = {
  receiptNumber: string
  statusLabel: string
  operationLabel: string
  amount: string
  memberName: string
  memberCode: string
  identity: string
  accountLabel: string
  medioPago: string
  externalReference?: string | null
  valueDate: string
  capital: string
  interest: string
  penalty: string
  previousBalance?: string | null
  currentBalance?: string | null
  journalEntryNumber?: string | null
  recordedAt?: string | null
}

type DrawTextOptions = {
  size?: number
  weight?: number | string
  color?: string
  align?: CanvasTextAlign
  family?: string
}

const WIDTH = 1240
const HEIGHT = 1754
const MARGIN = 64
const INK = '#1d2e2b'
const MUTED = '#6f7c77'
const GREEN = '#147b62'
const GREEN_DARK = '#123f33'
const GREEN_SOFT = '#eff8f3'
const LINE = '#d8e5df'
const SOFT = '#f8fbf9'

function font(size: number, weight: number | string = 400, family = 'Arial'): string {
  return `${weight} ${size}px ${family}`
}

function roundedPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + width - r, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + r)
  ctx.lineTo(x + width, y + height - r)
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height)
  ctx.lineTo(x + r, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

function fillRounded(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  fill: string,
  stroke?: string,
) {
  roundedPath(ctx, x, y, width, height, radius)
  ctx.fillStyle = fill
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1.5
    ctx.stroke()
  }
}

function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  options: DrawTextOptions = {},
) {
  const {
    size = 14,
    weight = 400,
    color = INK,
    align = 'left',
    family = 'Arial',
  } = options
  ctx.font = font(size, weight, family)
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(text, x, y)
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  size: number,
  weight: number | string = 400,
): string[] {
  ctx.font = font(size, weight)
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ''

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate
    } else {
      lines.push(current)
      current = word
    }
  }

  if (current) lines.push(current)
  return lines.length > 0 ? lines : ['']
}

function drawWrapped(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  options: DrawTextOptions = {},
): number {
  const size = options.size ?? 14
  const weight = options.weight ?? 400
  const lines = wrapText(ctx, text, maxWidth, size, weight)
  lines.forEach((line, index) => {
    drawText(ctx, line, x, y + index * lineHeight, options)
  })
  return lines.length * lineHeight
}

function drawSectionTitle(
  ctx: CanvasRenderingContext2D,
  title: string,
  y: number,
) {
  drawText(ctx, title, MARGIN, y, {
    size: 13,
    weight: 800,
    color: GREEN,
  })
  ctx.strokeStyle = LINE
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(MARGIN, y + 12)
  ctx.lineTo(WIDTH - MARGIN, y + 12)
  ctx.stroke()
}

function drawEmblem(ctx: CanvasRenderingContext2D) {
  fillRounded(ctx, MARGIN, 58, 108, 108, 24, GREEN_DARK)
  ctx.strokeStyle = '#8bd4b2'
  ctx.lineWidth = 2
  roundedPath(ctx, MARGIN + 9, 67, 90, 90, 18)
  ctx.stroke()

  drawText(ctx, 'IA', MARGIN + 54, 112, {
    size: 42,
    weight: 700,
    color: '#ffffff',
    align: 'center',
    family: 'Georgia',
  })
  drawText(ctx, 'CAJA', MARGIN + 54, 142, {
    size: 11,
    weight: 700,
    color: '#bce4ce',
    align: 'center',
  })
}

function drawHeader(ctx: CanvasRenderingContext2D, input: ReceiptImageInput) {
  ctx.fillStyle = GREEN
  ctx.fillRect(0, 0, WIDTH, 12)

  drawEmblem(ctx)

  drawText(ctx, 'CAJA DE AHORRO Y CRÉDITO', 198, 90, {
    size: 14,
    weight: 800,
    color: GREEN,
  })
  drawText(ctx, '“INNOVACIÓN AGRO”', 198, 128, {
    size: 31,
    weight: 800,
  })
  drawText(ctx, 'Vinces, Los Ríos · Ecuador', 198, 158, {
    size: 15,
    weight: 400,
    color: MUTED,
  })
  drawText(ctx, 'Control interno y respaldo SEPS', 198, 182, {
    size: 12,
    weight: 400,
    color: MUTED,
  })

  drawText(ctx, 'COMPROBANTE OFICIAL', WIDTH - MARGIN, 98, {
    size: 21,
    weight: 800,
    align: 'right',
  })
  drawText(ctx, 'DE TRANSACCIÓN', WIDTH - MARGIN, 126, {
    size: 21,
    weight: 800,
    align: 'right',
  })

  const code = input.receiptNumber
  ctx.font = font(18, 700, 'Consolas')
  const badgeWidth = Math.max(270, ctx.measureText(code).width + 72)
  const badgeX = WIDTH - MARGIN - badgeWidth
  fillRounded(ctx, badgeX, 146, badgeWidth, 42, 12, GREEN_SOFT, LINE)
  drawText(ctx, code, badgeX + badgeWidth / 2, 173, {
    size: 18,
    weight: 700,
    color: GREEN,
    align: 'center',
    family: 'Consolas',
  })

  ctx.strokeStyle = LINE
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(MARGIN, 226)
  ctx.lineTo(WIDTH - MARGIN, 226)
  ctx.stroke()
}

function drawAmountPanel(
  ctx: CanvasRenderingContext2D,
  input: ReceiptImageInput,
) {
  const top = 260
  const height = 176
  fillRounded(ctx, MARGIN, top, WIDTH - MARGIN * 2, height, 18, SOFT, LINE)

  drawText(ctx, 'MONTO TOTAL', MARGIN + 30, top + 38, {
    size: 13,
    weight: 800,
    color: MUTED,
  })

  ctx.font = font(54, 800)
  const amountWidth = Math.min(540, ctx.measureText(input.amount).width)
  drawText(ctx, input.amount, MARGIN + 30, top + 112, {
    size: amountWidth >= 500 ? 48 : 54,
    weight: 800,
    color: GREEN,
  })
  drawText(ctx, 'Dólares de los Estados Unidos de América', MARGIN + 30, top + 144, {
    size: 12,
    color: MUTED,
  })

  const rightX = WIDTH - MARGIN - 330
  drawText(ctx, 'TIPO DE OPERACIÓN', rightX, top + 38, {
    size: 12,
    weight: 800,
    color: MUTED,
  })
  drawWrapped(ctx, input.operationLabel, rightX, top + 64, 300, 21, {
    size: 17,
    weight: 700,
  })

  drawText(ctx, 'ESTADO', rightX, top + 122, {
    size: 12,
    weight: 800,
    color: MUTED,
  })
  fillRounded(ctx, rightX, top + 132, 168, 34, 17, GREEN, GREEN)
  drawText(ctx, input.statusLabel, rightX + 84, top + 155, {
    size: 13,
    weight: 800,
    color: '#ffffff',
    align: 'center',
  })
}

function drawInfoTable(
  ctx: CanvasRenderingContext2D,
  input: ReceiptImageInput,
  startY: number,
): number {
  drawSectionTitle(ctx, 'INFORMACIÓN DEL SOCIO Y LA OPERACIÓN', startY)

  const rows: Array<[string, string]> = [
    ['Socio', input.memberName],
    ['Cédula / Código', input.identity ? `${input.identity} · ${input.memberCode}` : input.memberCode || '—'],
    ['Cuenta afectada', input.accountLabel],
    ['Medio de pago', input.medioPago],
  ]

  if (input.externalReference) {
    rows.push(['Referencia bancaria externa', input.externalReference])
  }

  rows.push(['Fecha valor', input.valueDate])

  if (input.journalEntryNumber) {
    rows.push(['Asiento contable', input.journalEntryNumber])
  }

  let cursor = startY + 34
  const labelX = MARGIN + 20
  const valueX = MARGIN + 310
  const valueMax = WIDTH - MARGIN - valueX - 20

  rows.forEach(([label, value], index) => {
    const lines = wrapText(ctx, value || '—', valueMax, 15, 600)
    const height = Math.max(46, lines.length * 20 + 22)

    ctx.fillStyle = index % 2 === 0 ? '#ffffff' : SOFT
    ctx.fillRect(MARGIN, cursor, WIDTH - MARGIN * 2, height)

    ctx.strokeStyle = LINE
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(MARGIN, cursor + height)
    ctx.lineTo(WIDTH - MARGIN, cursor + height)
    ctx.stroke()

    drawText(ctx, label, labelX, cursor + height / 2 + 5, {
      size: 13,
      weight: 700,
      color: MUTED,
    })

    const textTop = cursor + (height - lines.length * 20) / 2 + 15
    lines.forEach((line, lineIndex) => {
      drawText(ctx, line, valueX, textTop + lineIndex * 20, {
        size: 15,
        weight: 600,
      })
    })

    cursor += height
  })

  return cursor
}

function drawBreakdown(
  ctx: CanvasRenderingContext2D,
  input: ReceiptImageInput,
  startY: number,
): number {
  drawSectionTitle(ctx, 'DESGLOSE DE VALORES', startY)

  const items: Array<{ label: string; value: string; accent?: boolean }> = [
    { label: 'Capital', value: input.capital },
    { label: 'Interés', value: input.interest },
    { label: 'Mora / penalidad', value: input.penalty },
    { label: 'Total del comprobante', value: input.amount, accent: true },
    { label: 'Saldo anterior', value: input.previousBalance || '—' },
    { label: 'Saldo actualizado', value: input.currentBalance || '—', accent: true },
  ]

  const gap = 14
  const boxWidth = (WIDTH - MARGIN * 2 - gap * 2) / 3
  const boxHeight = 82
  let cursor = startY + 30

  items.forEach((item, index) => {
    const column = index % 3
    const row = Math.floor(index / 3)
    const x = MARGIN + column * (boxWidth + gap)
    const y = cursor + row * (boxHeight + gap)

    fillRounded(ctx, x, y, boxWidth, boxHeight, 12, '#ffffff', LINE)
    drawText(ctx, item.label, x + 18, y + 28, {
      size: 12,
      weight: 700,
      color: MUTED,
    })
    drawText(ctx, item.value, x + 18, y + 60, {
      size: 19,
      weight: 800,
      color: item.accent ? GREEN : INK,
    })
  })

  cursor += boxHeight * 2 + gap
  return cursor
}

function drawSignatures(
  ctx: CanvasRenderingContext2D,
  input: ReceiptImageInput,
  startY: number,
) {
  const top = Math.max(startY + 66, 1230)
  const lineY = top + 76
  const lineWidth = 360
  const leftCenter = MARGIN + lineWidth / 2
  const rightStart = WIDTH - MARGIN - lineWidth
  const rightCenter = rightStart + lineWidth / 2
  const centerX = WIDTH / 2

  ctx.strokeStyle = INK
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(MARGIN, lineY)
  ctx.lineTo(MARGIN + lineWidth, lineY)
  ctx.moveTo(rightStart, lineY)
  ctx.lineTo(rightStart + lineWidth, lineY)
  ctx.stroke()

  drawText(ctx, 'Firma digitalizada', leftCenter, lineY - 12, {
    size: 11,
    weight: 400,
    color: MUTED,
    align: 'center',
  })
  drawText(ctx, 'Firma digitalizada', rightCenter, lineY - 12, {
    size: 11,
    weight: 400,
    color: MUTED,
    align: 'center',
  })

  drawText(ctx, 'Tesorero / Recaudador', leftCenter, lineY + 30, {
    size: 14,
    weight: 700,
    align: 'center',
  })
  drawText(ctx, 'Recibí Conforme - Socio', rightCenter, lineY + 30, {
    size: 14,
    weight: 700,
    align: 'center',
  })
  drawText(ctx, 'Caja de Ahorro y Crédito “Innovación Agro”', leftCenter, lineY + 50, {
    size: 10,
    color: MUTED,
    align: 'center',
  })
  drawText(ctx, input.memberName, rightCenter, lineY + 50, {
    size: 10,
    color: MUTED,
    align: 'center',
  })

  const sealY = top + 58
  ctx.strokeStyle = GREEN
  ctx.lineWidth = 2
  ctx.setLineDash([6, 4])
  ctx.beginPath()
  ctx.arc(centerX, sealY, 58, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([])

  drawText(ctx, 'SELLO', centerX, sealY - 8, {
    size: 12,
    weight: 800,
    color: GREEN,
    align: 'center',
  })
  drawText(ctx, 'INSTITUCIONAL', centerX, sealY + 8, {
    size: 10,
    weight: 700,
    color: GREEN,
    align: 'center',
  })
  drawText(ctx, 'INNOVACIÓN AGRO', centerX, sealY + 25, {
    size: 8,
    weight: 700,
    color: GREEN,
    align: 'center',
  })
}

function drawFooter(ctx: CanvasRenderingContext2D, input: ReceiptImageInput) {
  const top = 1584
  ctx.strokeStyle = LINE
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(MARGIN, top)
  ctx.lineTo(WIDTH - MARGIN, top)
  ctx.stroke()

  const note =
    'Documento emitido por ASOCIA como comprobante oficial de la operación. Válido como respaldo interno y para control SEPS.'
  const lines = wrapText(ctx, note, WIDTH - MARGIN * 2 - 40, 12, 400)
  lines.forEach((line, index) => {
    drawText(ctx, line, WIDTH / 2, top + 30 + index * 18, {
      size: 12,
      color: MUTED,
      align: 'center',
    })
  })

  drawText(
    ctx,
    'Caja de Ahorro y Crédito “Innovación Agro” · Vinces, Los Ríos - Ecuador',
    WIDTH / 2,
    top + 30 + lines.length * 18 + 22,
    {
      size: 12,
      weight: 700,
      color: INK,
      align: 'center',
    },
  )

  const generated = input.recordedAt
    ? `Generado el ${input.recordedAt}`
    : 'Generado por el sistema ASOCIA'
  drawText(ctx, generated, WIDTH / 2, HEIGHT - 48, {
    size: 11,
    color: MUTED,
    align: 'center',
  })
}

export function renderReceiptCanvas(input: ReceiptImageInput): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT

  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('No se pudo preparar el lienzo del comprobante.')

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  drawHeader(ctx, input)
  drawAmountPanel(ctx, input)

  let cursor = drawInfoTable(ctx, input, 460)
  cursor = drawBreakdown(ctx, input, cursor + 34)
  drawSignatures(ctx, input, cursor)
  drawFooter(ctx, input)

  return canvas
}

export function receiptImageFilename(receiptNumber: string): string {
  const safe = receiptNumber.replace(/[^A-Za-z0-9_-]+/g, '-')
  return `comprobante-${safe}.png`
}

export function receiptCanvasBlob(input: ReceiptImageInput): Promise<Blob> {
  const canvas = renderReceiptCanvas(input)
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('No se pudo generar la imagen PNG del comprobante.'))
    }, 'image/png')
  })
}

function downloadBlob(blob: Blob, filename: string) {
  if (typeof document === 'undefined') return
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export async function downloadReceiptImage(input: ReceiptImageInput): Promise<void> {
  const blob = await receiptCanvasBlob(input)
  downloadBlob(blob, receiptImageFilename(input.receiptNumber))
}

/**
 * Copia la imagen al portapapeles. Si el navegador no permite ClipboardItem o
 * el contexto no es seguro, descarga el PNG como respaldo.
 */
export async function copyReceiptImage(
  input: ReceiptImageInput,
): Promise<'copied' | 'downloaded'> {
  const blob = await receiptCanvasBlob(input)
  const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined

  if (clipboard?.write && typeof ClipboardItem !== 'undefined') {
    try {
      await clipboard.write([new ClipboardItem({ 'image/png': blob })])
      return 'copied'
    } catch {
      // El navegador puede bloquear la escritura si la pestaña pierde foco.
    }
  }

  downloadBlob(blob, receiptImageFilename(input.receiptNumber))
  return 'downloaded'
}
