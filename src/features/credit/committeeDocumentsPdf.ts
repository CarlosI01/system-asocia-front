import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from 'pdf-lib'
import type {
  CreditApplicationDetail,
  CreditCommitteeAuthorities,
  LoanInstallment,
} from '@/features/credit/api'
import type { SystemConfiguration } from '@/features/configuration/api'

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const BLACK = rgb(0, 0, 0)
const WHITE = rgb(1, 1, 1)
const GREY_BORDER = rgb(0.35, 0.35, 0.35)

const WINANSI_EXTRAS = new Set(
  Array.from('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ'),
)

function sanitizeForPdf(value: string | null | undefined): string {
  return Array.from(value ?? '')
    .map((char) => {
      if (char === '\n' || char === '\r' || char === '\t') {
        return char === '\t' ? ' ' : char
      }
      const code = char.codePointAt(0) ?? 0
      if ((code >= 32 && code <= 126) || (code >= 160 && code <= 255)) return char
      if (WINANSI_EXTRAS.has(char)) return char
      if (char === '✓' || char === '✔') return 'X'
      if (char === '→') return '->'
      if (char === '←') return '<-'
      return ''
    })
    .join('')
}

function wrapText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): string[] {
  const paragraphs = sanitizeForPdf(text).replace(/\r/g, '').split('\n')
  const lines: string[] = []
  for (const paragraph of paragraphs) {
    if (!paragraph.trim()) {
      lines.push('')
      continue
    }
    const words = paragraph.trim().split(/\s+/)
    let current = ''
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        current = candidate
        continue
      }
      if (current) lines.push(current)
      if (font.widthOfTextAtSize(word, size) > maxWidth) {
        let chunk = ''
        for (const char of Array.from(word)) {
          const next = `${chunk}${char}`
          if (chunk && font.widthOfTextAtSize(next, size) > maxWidth) {
            lines.push(chunk)
            chunk = char
          } else {
            chunk = next
          }
        }
        current = chunk
      } else {
        current = word
      }
    }
    if (current) lines.push(current)
  }
  return lines.length > 0 ? lines : ['']
}

function fitText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): string {
  let clean = sanitizeForPdf(text).replace(/\s+/g, ' ').trim()
  if (!clean) return ''
  while (size > 5 && font.widthOfTextAtSize(clean, size) > maxWidth) {
    size -= 0.25
  }
  if (font.widthOfTextAtSize(clean, size) > maxWidth) {
    while (clean.length > 1 && font.widthOfTextAtSize(`${clean}...`, size) > maxWidth) {
      clean = clean.slice(0, -1)
    }
    clean = `${clean}...`
  }
  return clean
}

function fmtMoney(value: string | number | null | undefined): string {
  const numeric = Number(value ?? 0)
  if (!Number.isFinite(numeric)) return '0.00'
  return numeric.toFixed(2)
}

function parseIsoDate(value: string | null | undefined): {
  year: number
  month: number
  day: number
} | null {
  if (!value) return null
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim())
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (!year || !month || !day) return null
  return { year, month, day }
}

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

function formatDateSlash(value: string | null | undefined): string {
  const parsed = parseIsoDate(value)
  if (!parsed) return value ?? ''
  return `${String(parsed.day).padStart(2, '0')}/${String(parsed.month).padStart(2, '0')}/${parsed.year}`
}

function memberStatusLabel(value: string | null | undefined): string {
  switch (value) {
    case 'active':
      return 'ACTIVO'
    case 'warning':
      return 'EN ADVERTENCIA'
    case 'suspended':
      return 'SUSPENDIDO'
    case 'pending':
      return 'PENDIENTE'
    case 'withdrawn':
      return 'RETIRADO'
    case 'inactivo_liquidado':
      return 'INACTIVO LIQUIDADO'
    default:
      return (value ?? '').toUpperCase()
  }
}

function formatDateLong(value: string | null | undefined): string {
  const parsed = parseIsoDate(value)
  if (!parsed) return value ?? ''
  return `${parsed.day} de ${MESES[parsed.month - 1]} de ${parsed.year}`
}

function addMonthsIso(dateIso: string, months: number): string {
  const parsed = parseIsoDate(dateIso)
  if (!parsed) return dateIso
  const targetMonthIndex = parsed.month - 1 + months
  const targetYear = parsed.year + Math.floor(targetMonthIndex / 12)
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12
  const lastDay = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate()
  const targetDay = Math.min(parsed.day, lastDay)
  return `${targetYear}-${String(normalizedMonth + 1).padStart(2, '0')}-${String(targetDay).padStart(2, '0')}`
}

const SMALL_NUMBERS = [
  'CERO',
  'UNO',
  'DOS',
  'TRES',
  'CUATRO',
  'CINCO',
  'SEIS',
  'SIETE',
  'OCHO',
  'NUEVE',
  'DIEZ',
  'ONCE',
  'DOCE',
  'TRECE',
  'CATORCE',
  'QUINCE',
  'DIECISÉIS',
  'DIECISIETE',
  'DIECIOCHO',
  'DIECINUEVE',
  'VEINTE',
  'VEINTIÚN',
  'VEINTIDÓS',
  'VEINTITRÉS',
  'VEINTICUATRO',
  'VEINTICINCO',
  'VEINTISÉIS',
  'VEINTISIETE',
  'VEINTIOCHO',
  'VEINTINUEVE',
]

const TENS = [
  '',
  '',
  '',
  'TREINTA',
  'CUARENTA',
  'CINCUENTA',
  'SESENTA',
  'SETENTA',
  'OCHENTA',
  'NOVENTA',
]

const HUNDREDS = [
  '',
  'CIENTO',
  'DOSCIENTOS',
  'TRESCIENTOS',
  'CUATROCIENTOS',
  'QUINIENTOS',
  'SEISCIENTOS',
  'SETECIENTOS',
  'OCHOCIENTOS',
  'NOVECIENTOS',
]

function underThousandToWords(value: number): string {
  if (value < 30) return SMALL_NUMBERS[value] ?? ''
  if (value < 100) {
    const tens = Math.floor(value / 10)
    const units = value % 10
    return units === 0
      ? (TENS[tens] ?? '')
      : `${TENS[tens]} Y ${SMALL_NUMBERS[units]}`
  }
  if (value === 100) return 'CIEN'
  const hundreds = Math.floor(value / 100)
  const remainder = value % 100
  return remainder === 0
    ? (HUNDREDS[hundreds] ?? '')
    : `${HUNDREDS[hundreds]} ${underThousandToWords(remainder)}`
}

function integerToSpanishWords(value: number): string {
  if (value <= 0) return 'CERO'
  if (value < 1000) return underThousandToWords(value)
  if (value < 1_000_000) {
    const thousands = Math.floor(value / 1000)
    const remainder = value % 1000
    const prefix = thousands === 1 ? 'MIL' : `${underThousandToWords(thousands)} MIL`
    return remainder === 0 ? prefix : `${prefix} ${underThousandToWords(remainder)}`
  }
  if (value < 1_000_000_000_000) {
    const millions = Math.floor(value / 1_000_000)
    const remainder = value % 1_000_000
    const prefix =
      millions === 1
        ? 'UN MILLÓN'
        : `${integerToSpanishWords(millions)} MILLONES`
    if (remainder === 0) return prefix
    return `${prefix} ${integerToSpanishWords(remainder)}`
  }
  return String(value)
}

/** Número a letras en español con centavos, p. ej. "MIL DÓLARES CON 00/100". */
export function amountToSpanishWords(value: string | number): string {
  const numeric = Number(value)
  if (!Number.isFinite(numeric) || numeric < 0) return 'CERO DÓLARES CON 00/100'
  const rounded = Math.round(numeric * 100)
  const integerPart = Math.floor(rounded / 100)
  const centsPart = rounded % 100
  let words = integerToSpanishWords(integerPart)
  words = words.replace(/\bUNO\b/g, 'UN')
  const currency = integerPart === 1 ? 'DÓLAR' : 'DÓLARES'
  return `${words} ${currency} CON ${String(centsPart).padStart(2, '0')}/100`
}

type WriterFonts = {
  regular: PDFFont
  bold: PDFFont
  italic?: PDFFont
}

class PdfWriter {
  readonly doc: PDFDocument
  page: PDFPage
  y: number
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
  readonly fonts: WriterFonts

  constructor(
    doc: PDFDocument,
    fonts: WriterFonts,
    margins: { left: number; right: number; top: number; bottom: number },
  ) {
    this.doc = doc
    this.fonts = fonts
    this.left = margins.left
    this.right = PAGE_WIDTH - margins.right
    this.top = PAGE_HEIGHT - margins.top
    this.bottom = margins.bottom
    this.page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT])
    this.y = this.top
  }

  get width(): number {
    return this.right - this.left
  }

  newPage(): void {
    this.page = this.doc.addPage([PAGE_WIDTH, PAGE_HEIGHT])
    this.y = this.top
  }

  ensure(height: number): void {
    if (this.y - height < this.bottom) this.newPage()
  }

  drawText(
    text: string,
    x: number,
    y: number,
    options: {
      font?: PDFFont
      size?: number
      color?: ReturnType<typeof rgb>
      align?: 'left' | 'center' | 'right'
      maxWidth?: number
    } = {},
  ): void {
    const font = options.font ?? this.fonts.regular
    const size = options.size ?? 10
    const clean = sanitizeForPdf(text)
    if (!clean) return
    let drawX = x
    if (options.align === 'center' || options.align === 'right') {
      const width = font.widthOfTextAtSize(clean, size)
      if (options.align === 'center') {
        drawX = x + ((options.maxWidth ?? this.width) - width) / 2
      } else {
        drawX = x + (options.maxWidth ?? this.width) - width
      }
    }
    this.page.drawText(clean, {
      x: drawX,
      y,
      size,
      font,
      color: options.color ?? BLACK,
    })
  }

  paragraph(
    text: string,
    options: {
      x?: number
      maxWidth?: number
      font?: PDFFont
      size?: number
      lineHeight?: number
      align?: 'left' | 'center' | 'right'
      gapAfter?: number
      minY?: number
    } = {},
  ): void {
    const font = options.font ?? this.fonts.regular
    const size = options.size ?? 10
    const lineHeight = options.lineHeight ?? size * 1.35
    const x = options.x ?? this.left
    const maxWidth = options.maxWidth ?? this.width
    const lines = wrapText(text, font, size, maxWidth)
    for (const line of lines) {
      this.ensure(lineHeight)
      this.y -= lineHeight
      if (line) {
        this.drawText(line, x, this.y, {
          font,
          size,
          align: options.align,
          maxWidth,
        })
      }
    }
    this.y -= options.gapAfter ?? 0
  }

  drawBox(
    x: number,
    y: number,
    width: number,
    height: number,
    borderWidth = 0.7,
  ): void {
    this.page.drawRectangle({
      x,
      y,
      width,
      height,
      borderColor: BLACK,
      borderWidth,
      color: WHITE,
    })
  }

  drawHRow(options: {
    cells: Array<{
      text: string
      font?: PDFFont
      size?: number
      align?: 'left' | 'center' | 'right'
    }>
    widths: number[]
    padding?: number
    minHeight?: number
    lineHeight?: number
  }): void {
    const padding = options.padding ?? 3
    const lineHeight = options.lineHeight ?? 10
    const fontFor = options.cells.map((cell) => cell.font ?? this.fonts.regular)
    const linesPerCell = options.cells.map((cell, index) => {
      const width = options.widths[index]! - padding * 2
      return wrapText(cell.text, fontFor[index]!, cell.size ?? 9, width)
    })
    const maxLines = Math.max(1, ...linesPerCell.map((lines) => lines.length))
    const height = Math.max(
      options.minHeight ?? 0,
      maxLines * lineHeight + padding * 2,
    )
    this.ensure(height)
    const top = this.y
    const bottom = top - height
    let x = this.left
    options.cells.forEach((cell, index) => {
      const width = options.widths[index]!
      this.page.drawRectangle({
        x,
        y: bottom,
        width,
        height,
        borderColor: GREY_BORDER,
        borderWidth: 0.5,
        color: WHITE,
      })
      const lines = linesPerCell[index] ?? []
      let lineY = top - padding
      for (const line of lines) {
        lineY -= lineHeight
        if (line) {
          this.drawText(line, x + padding, lineY + 1.5, {
            font: fontFor[index],
            size: cell.size ?? 9,
            align: cell.align ?? 'left',
            maxWidth: width - padding * 2,
          })
        }
      }
      x += width
    })
    this.y = bottom
  }

  signatureBlock(
    name: string,
    cedula: string,
    role: string,
    options: { gap?: number; cedulaPrefix?: string } = {},
  ): void {
    const centerX = this.left + this.width / 2
    this.ensure(36)
    this.y -= 4
    this.drawText(fitText(name || '—', this.fonts.bold, 10, this.width - 4), this.left, this.y, {
      font: this.fonts.bold,
      size: 10,
      align: 'center',
      maxWidth: this.width,
    })
    this.y -= 13
    this.drawText(
      `${options.cedulaPrefix ?? 'C.c.: '}${cedula || '—'}`,
      this.left,
      this.y,
      {
        font: this.fonts.regular,
        size: 9.5,
        align: 'center',
        maxWidth: this.width,
      },
    )
    this.y -= 13
    this.drawText(role, this.left, this.y, {
      font: this.fonts.bold,
      size: 9,
      align: 'center',
      maxWidth: this.width,
    })
    this.y -= options.gap ?? 16
  }
}

/* ------------------------------------------------------------------------ */
/* Datos derivados de la solicitud + sesión congelada del Comité             */
/* ------------------------------------------------------------------------ */

export type CommitteePdfData = {
  resolucion: {
    dia: string
    mes: string
    anio: string
    hora: string
    numeroSolicitud: string
    nombreAhorrista: string
    estado: string
    fechaCalificacion: string
    monto: string
    plazo: string
    formaPago: string
    gastosAdministrativos: string
    desgravamen: string
    totalLiquidar: string
    totalLetras: string
    liquidador1Nombre: string
    liquidador1Cedula: string
    liquidador2Nombre: string
    liquidador2Cedula: string
    liquidador3Nombre: string
    liquidador3Cedula: string
    gerenteNombre: string
    gerenteCedula: string
  }
  pagare: {
    nombreDeudor: string
    cedulaDeudor: string
    monto: string
    plazo: string
    tasaInteresMensual: string
    fechaOtorgamiento: string
    descripcionPrenda: string
    pagos: Array<{
      numeroPago: string
      fechaPago: string
      capital: string
      interes: string
      fondoDesgravamen: string
      totalPagar: string
    }>
  }
  acta: {
    numeroActa: string
    ciudad: string
    horaInicio: string
    horaFin: string
    fechaReunion: string
    integrantesComite: string
    beneficiarios: string
    detalleSolicitudes: string
    totalAprobado: string
    totalRetiro: string
    detalleCreditosLiquidados: string
    presidentaNombre: string
    secretariaNombre: string
    vocalNombre: string
  }
}

function authorityName(authorities: CreditCommitteeAuthorities | undefined, key: keyof CreditCommitteeAuthorities): string {
  return authorities?.[key]?.trim() ?? ''
}

function formatPersonWithCedula(name: string, cedula: string): string {
  if (!name && !cedula) return ''
  if (!cedula) return name
  if (!name) return `C.C. ${cedula}`
  return `${name} (C.C. ${cedula})`
}

function scheduleFromModality(input: {
  amount: string
  termMonths: number
  ratePercent: string
  modality: string
  startDate: string
}): Array<{
  installmentNo: number
  dueOn: string
  principal: number
  interest: number
  payment: number
}> {
  const principalCents = Math.round(Number(input.amount) * 100)
  const periods = Math.max(1, input.termMonths)
  const rate = Number(input.ratePercent) / 100
  const rows: Array<{
    installmentNo: number
    dueOn: string
    principal: number
    interest: number
    payment: number
  }> = []
  let remaining = principalCents
  if (input.modality === 'SOLO_INTERES') {
    for (let index = 1; index <= periods; index += 1) {
      const interestCents = Math.round(remaining * rate)
      const principalPart = index === periods ? remaining : 0
      rows.push({
        installmentNo: index,
        dueOn: addMonthsIso(input.startDate, index),
        principal: principalPart / 100,
        interest: interestCents / 100,
        payment: (principalPart + interestCents) / 100,
      })
      remaining -= principalPart
    }
  } else {
    const basePrincipal = Math.floor(principalCents / periods)
    let allocated = 0
    for (let index = 1; index <= periods; index += 1) {
      const principalPart =
        index === periods ? principalCents - allocated : basePrincipal
      const interestCents = Math.round(remaining * rate)
      rows.push({
        installmentNo: index,
        dueOn: addMonthsIso(input.startDate, index),
        principal: principalPart / 100,
        interest: interestCents / 100,
        payment: (principalPart + interestCents) / 100,
      })
      allocated += principalPart
      remaining -= principalPart
    }
  }
  return rows
}

export function buildCommitteePdfData(
  application: CreditApplicationDetail,
  configuration: SystemConfiguration | null | undefined,
  scheduleRows?: LoanInstallment[] | null,
): CommitteePdfData {
  const session = application.committeeSession ?? null
  const authorities: CreditCommitteeAuthorities =
    session?.autoridades ?? {
      presidentaNombre: configuration?.creditoAutoridades?.presidentaNombre ?? '',
      presidentaCedula: configuration?.creditoAutoridades?.presidentaCedula ?? '',
      secretariaNombre: configuration?.creditoAutoridades?.secretariaNombre ?? '',
      secretariaCedula: configuration?.creditoAutoridades?.secretariaCedula ?? '',
      vocalNombre: configuration?.creditoAutoridades?.vocalNombre ?? '',
      vocalCedula: configuration?.creditoAutoridades?.vocalCedula ?? '',
      gerenteNombre: configuration?.creditoAutoridades?.gerenteNombre ?? '',
      gerenteCedula: configuration?.creditoAutoridades?.gerenteCedula ?? '',
    }
  const monto = session?.montoAprobado ?? application.recommendedAmount ?? application.amountRequested
  const gastos = session?.gastosAdministrativos ?? configuration?.creditoGastosAdministrativos ?? '0.00'
  const desgravamen = session?.desgravamen ?? configuration?.creditoDesgravamen ?? '0.00'
  const totalLiquidar =
    session?.totalLiquidar ??
    Math.max(Number(monto) - Number(gastos) - Number(desgravamen), 0).toFixed(2)
  const fechaReunion =
    session?.fechaReunion ??
    (application.submittedAt ?? application.createdAt ?? new Date().toISOString()).slice(0, 10)
  const parsedDate = parseIsoDate(fechaReunion) ?? parseIsoDate(new Date().toISOString())!
  const dia = String(parsedDate.day)
  const mes = MESES[parsedDate.month - 1] ?? ''
  const anio = String(parsedDate.year)
  const hora = session?.horaInicio ?? ''
  const tasa =
    session?.tasaInteresAplicada ??
    application.loan?.tasaInteresAplicada ??
    application.tasaInteresVigente ??
    '0.00'
  const formaPago =
    application.modalidadPago === 'SOLO_INTERES'
      ? 'Interés mensual (capital al final)'
      : 'Capital + interés sobre saldo'
  const descripcionPrenda =
    session?.descripcionPrenda?.trim() ||
    application.descripcionPrenda?.trim() ||
    'Sin prenda'
  const plazo = `${application.termMonths} meses`

  const pagos =
    scheduleRows && scheduleRows.length > 0
      ? scheduleRows.map((row) => ({
          numeroPago: String(row.installmentNo),
          fechaPago: formatDateSlash(row.dueOn),
          capital: fmtMoney(row.plannedPrincipal),
          interes: fmtMoney(row.plannedInterest),
          fondoDesgravamen: '0.00',
          totalPagar: fmtMoney(row.plannedPayment),
        }))
      : scheduleFromModality({
          amount: monto,
          termMonths: application.termMonths,
          ratePercent: tasa,
          modality: application.modalidadPago,
          startDate: fechaReunion,
        }).map((row) => ({
          numeroPago: String(row.installmentNo),
          fechaPago: formatDateSlash(row.dueOn),
          capital: fmtMoney(row.principal),
          interes: fmtMoney(row.interest),
          fondoDesgravamen: '0.00',
          totalPagar: fmtMoney(row.payment),
        }))

  const presidentaNombre = authorityName(authorities, 'presidentaNombre')
  const presidentaCedula = authorityName(authorities, 'presidentaCedula')
  const secretariaNombre = authorityName(authorities, 'secretariaNombre')
  const secretariaCedula = authorityName(authorities, 'secretariaCedula')
  const vocalNombre = authorityName(authorities, 'vocalNombre')
  const vocalCedula = authorityName(authorities, 'vocalCedula')
  const gerenteNombre = authorityName(authorities, 'gerenteNombre')
  const gerenteCedula = authorityName(authorities, 'gerenteCedula')

  const integrantes = [
    formatPersonWithCedula(presidentaNombre, presidentaCedula),
    formatPersonWithCedula(secretariaNombre, secretariaCedula),
    formatPersonWithCedula(vocalNombre, vocalCedula),
  ].filter(Boolean)

  return {
    resolucion: {
      dia,
      mes,
      anio,
      hora,
      numeroSolicitud: application.applicationCode,
      nombreAhorrista: application.member.name,
      estado: memberStatusLabel(application.member.status ?? 'active'),
      fechaCalificacion: formatDateSlash(fechaReunion),
      monto: fmtMoney(monto),
      plazo,
      formaPago,
      gastosAdministrativos: fmtMoney(gastos),
      desgravamen: fmtMoney(desgravamen),
      totalLiquidar: fmtMoney(totalLiquidar),
      totalLetras: amountToSpanishWords(totalLiquidar),
      liquidador1Nombre: presidentaNombre,
      liquidador1Cedula: presidentaCedula,
      liquidador2Nombre: secretariaNombre,
      liquidador2Cedula: secretariaCedula,
      liquidador3Nombre: vocalNombre,
      liquidador3Cedula: vocalCedula,
      gerenteNombre,
      gerenteCedula,
    },
    pagare: {
      nombreDeudor: application.member.name,
      cedulaDeudor: application.memberIdentityNumber ?? '',
      monto: fmtMoney(monto),
      plazo,
      tasaInteresMensual: `${fmtMoney(tasa)}%`,
      fechaOtorgamiento: formatDateSlash(fechaReunion),
      descripcionPrenda,
      pagos,
    },
    acta: {
      numeroActa: session?.numeroActa ?? '',
      ciudad: session?.ciudad ?? '',
      horaInicio: session?.horaInicio ?? '',
      horaFin: session?.horaFin ?? '',
      fechaReunion: formatDateLong(fechaReunion),
      integrantesComite:
        integrantes.length > 0 ? integrantes.join(', ') : 'los integrantes del Comité de Crédito',
      beneficiarios: `${application.member.name} (${application.member.memberCode})`,
      detalleSolicitudes: `la solicitud N° ${application.applicationCode} del producto ${application.product.name} por un monto de $${fmtMoney(monto)} a plazo de ${plazo}`,
      totalAprobado: fmtMoney(monto),
      totalRetiro: fmtMoney(totalLiquidar),
      detalleCreditosLiquidados: `Crédito ${session?.loanNumber ?? application.loan?.loanNumber ?? ''} a nombre de ${application.member.name} por $${fmtMoney(monto)}, con retiro neto de $${fmtMoney(totalLiquidar)} luego de gastos administrativos ($${fmtMoney(gastos)}) y desgravamen ($${fmtMoney(desgravamen)}).`,
      presidentaNombre,
      secretariaNombre,
      vocalNombre,
    },
  }
}

/* ------------------------------------------------------------------------ */
/* 1. Resolución del Comité de Crédito                                       */
/* ------------------------------------------------------------------------ */

export async function generateResolucionPdf(data: CommitteePdfData['resolucion']): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const regular = await doc.embedFont(StandardFonts.TimesRoman)
  const bold = await doc.embedFont(StandardFonts.TimesRomanBold)
  const sansBold = await doc.embedFont(StandardFonts.HelveticaBold)
  const writer = new PdfWriter(
    doc,
    { regular, bold },
    { left: 72, right: 72, top: 64, bottom: 48 },
  )

  // Título en recuadro
  const titleHeight = 24
  writer.ensure(titleHeight)
  writer.drawBox(writer.left, writer.y - titleHeight, writer.width, titleHeight, 0.9)
  writer.drawText('RESOLUCIÓN DEL COMITÉ DE CRÉDITO', writer.left, writer.y - 16, {
    font: sansBold,
    size: 11,
    align: 'center',
    maxWidth: writer.width,
  })
  writer.y -= titleHeight + 16

  writer.paragraph(
    `A los ${data.dia} días del mes de ${data.mes} del ${data.anio}, siendo las ${data.hora}, mediante solicitud de crédito # ${data.numeroSolicitud}, se resuelve aprobar lo siguiente:`,
    { font: regular, size: 11.5, lineHeight: 16, align: 'left', gapAfter: 12 },
  )

  const rows: Array<[string, string]> = [
    ['NOMBRE DEL AHORRISTA:', data.nombreAhorrista],
    ['ESTADO:', data.estado],
    ['FECHA DE CALIFICACION:', data.fechaCalificacion],
    ['MONTO:', `$${data.monto}`],
    ['PLAZO:', data.plazo],
    ['FORMA DE PAGO:', data.formaPago],
    ['GASTOS ADMINISTRATIVOS', `$${data.gastosAdministrativos}`],
    ['DESGRAVAMEN:', `$${data.desgravamen}`],
  ]
  const labelWidth = writer.width / 2
  const valueWidth = writer.width / 2
  for (const [label, value] of rows) {
    const valueLines = wrapText(value, regular, 11, valueWidth - 8)
    const rowHeight = Math.max(18, valueLines.length * 13 + 6)
    writer.ensure(rowHeight)
    const top = writer.y
    const bottom = top - rowHeight
    writer.page.drawRectangle({
      x: writer.left,
      y: bottom,
      width: labelWidth,
      height: rowHeight,
      borderColor: BLACK,
      borderWidth: 0.6,
      color: WHITE,
    })
    writer.page.drawRectangle({
      x: writer.left + labelWidth,
      y: bottom,
      width: valueWidth,
      height: rowHeight,
      borderColor: BLACK,
      borderWidth: 0.6,
      color: WHITE,
    })
    writer.drawText(label, writer.left + 4, top - 12, {
      font: bold,
      size: 10,
      maxWidth: labelWidth - 8,
    })
    let lineY = top - 12
    for (const line of valueLines) {
      writer.drawText(line, writer.left + labelWidth + 4, lineY, {
        font: regular,
        size: 11,
        maxWidth: valueWidth - 8,
      })
      lineY -= 13
    }
    writer.y = bottom
  }

  writer.y -= 12
  const totalHeight = 38
  writer.ensure(totalHeight)
  const totalTop = writer.y
  const totalBottom = totalTop - totalHeight
  writer.page.drawRectangle({
    x: writer.left,
    y: totalBottom,
    width: labelWidth,
    height: totalHeight,
    borderColor: BLACK,
    borderWidth: 0.7,
    color: WHITE,
  })
  writer.page.drawRectangle({
    x: writer.left + labelWidth,
    y: totalBottom,
    width: valueWidth,
    height: totalHeight,
    borderColor: BLACK,
    borderWidth: 0.7,
    color: WHITE,
  })
  writer.drawText('TOTAL A LIQUIDAR:', writer.left + 4, totalBottom + 13, {
    font: bold,
    size: 10,
    maxWidth: labelWidth - 8,
  })
  const totalText = `$${data.totalLiquidar} (${data.totalLetras})`
  const totalLines = wrapText(totalText, bold, 10.5, valueWidth - 8)
  let totalLineY = totalTop - 12
  for (const line of totalLines) {
    writer.drawText(line, writer.left + labelWidth + 4, totalLineY, {
      font: bold,
      size: 10.5,
      maxWidth: valueWidth - 8,
    })
    totalLineY -= 12
  }
  writer.y = totalBottom - 12

  writer.paragraph('OBSERVACIONES:\n0000000………………………………………………………………………………', {
    font: bold,
    size: 9.5,
    lineHeight: 12,
    gapAfter: 12,
  })

  writer.ensure(20)
  writer.drawText('FIRMAS DE RESPONSABILIDAD:', writer.left, writer.y - 12, {
    font: bold,
    size: 11.5,
    align: 'center',
    maxWidth: writer.width,
  })
  writer.y -= 22
  writer.drawText('LIQUIDADO POR:', writer.left, writer.y, {
    font: bold,
    size: 10,
  })
  writer.y -= 12

  // 3 liquidadores en grilla de 2 columnas (el tercero centrado abajo)
  const drawCentered = (
    text: string,
    centerX: number,
    y: number,
    font: PDFFont,
    size: number,
  ) => {
    const clean = sanitizeForPdf(text)
    if (!clean) return
    const width = font.widthOfTextAtSize(clean, size)
    writer.page.drawText(clean, { x: centerX - width / 2, y, size, font, color: BLACK })
  }

  const drawSign = (name: string, cedula: string, role: string, centerX: number, width: number) => {
    writer.ensure(46)
    drawCentered(fitText(name || '—', bold, 10, width - 6), centerX, writer.y - 12, bold, 10)
    writer.y -= 14
    drawCentered(fitText(`C.c.: ${cedula || '—'}`, regular, 9.5, width - 6), centerX, writer.y, regular, 9.5)
    writer.y -= 13
    drawCentered(role, centerX, writer.y, bold, 8.5)
    writer.y -= 16
  }

  const colWidth = writer.width / 2
  const leftCenter = writer.left + colWidth / 2
  const rightCenter = writer.left + colWidth + colWidth / 2

  // Fila 1: liquidador 1 y 2
  const rowTop = writer.y
  drawSign(data.liquidador1Nombre, data.liquidador1Cedula, 'LIQUIDADOR DE CRÉDITO', leftCenter, colWidth)
  const afterLeft = writer.y
  writer.y = rowTop
  drawSign(data.liquidador2Nombre, data.liquidador2Cedula, 'LIQUIDADOR DE CRÉDITO', rightCenter, colWidth)
  writer.y = Math.min(afterLeft, writer.y) - 10

  // Fila 2: liquidador 3 centrado
  drawSign(
    data.liquidador3Nombre,
    data.liquidador3Cedula,
    'LIQUIDADOR DE CRÉDITO',
    writer.left + writer.width / 2,
    colWidth,
  )

  writer.y -= 8
  writer.drawText('APROBADO POR:', writer.left, writer.y, { font: bold, size: 10 })
  writer.y -= 12
  drawSign(
    data.gerenteNombre,
    data.gerenteCedula,
    'GERENTE DE LA CAJA DE AHORRO',
    writer.left + writer.width / 2,
    colWidth,
  )

  return doc.save()
}

/* ------------------------------------------------------------------------ */
/* 2. Pagaré y constancia de recibo de crédito                              */
/* ------------------------------------------------------------------------ */

export async function generatePagarePdf(data: CommitteePdfData['pagare']): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const regular = await doc.embedFont(StandardFonts.TimesRoman)
  const bold = await doc.embedFont(StandardFonts.TimesRomanBold)
  const sansBold = await doc.embedFont(StandardFonts.HelveticaBold)
  const writer = new PdfWriter(
    doc,
    { regular, bold },
    { left: 64, right: 64, top: 30, bottom: 34 },
  )

  // Encabezado
  const headerHeight = 44
  writer.drawBox(writer.left, writer.y - headerHeight, writer.width, headerHeight, 0.6)
  writer.page.drawLine({
    start: { x: writer.left, y: writer.y - 22 },
    end: { x: writer.right, y: writer.y - 22 },
    thickness: 0.6,
    color: BLACK,
  })
  writer.drawText('PAGARE Y CONSTANCIA DE RECIBO DE CRÉDITO', writer.left, writer.y - 15, {
    font: sansBold,
    size: 10.5,
    align: 'center',
    maxWidth: writer.width,
  })
  writer.drawText('CAJA DE AHORRO INNOVACIÓN DEL AGRO', writer.left, writer.y - 36, {
    font: sansBold,
    size: 10,
    align: 'center',
    maxWidth: writer.width,
  })
  writer.y -= headerHeight + 10

  writer.paragraph(
    `Yo ${data.nombreDeudor}, con numero de cedula ${data.cedulaDeudor} se recibido de la Caja de Ahorro Innovación del Agro un crédito de las siguientes características: monto $${data.monto} plazo: ${data.plazo}, taza de intereses mensuales ${data.tasaInteresMensual} con el siguiente calendario de pagos.`,
    { font: bold, size: 9.5, lineHeight: 13, gapAfter: 8 },
  )

  // Tabla de pagos
  const colWidths = [52, 78, 72, 72, 82, 86]
  const totalWidth = colWidths.reduce((sum, width) => sum + width, 0)
  const scale = writer.width / totalWidth
  const widths = colWidths.map((width) => width * scale)
  const headerRow = () => {
    writer.drawHRow({
      cells: [
        { text: 'Numero de pago', font: bold, size: 8.5, align: 'center' },
        { text: 'Fecha de pago', font: bold, size: 8.5, align: 'center' },
        { text: 'Capital', font: bold, size: 8.5, align: 'center' },
        { text: 'Interés', font: bold, size: 8.5, align: 'center' },
        { text: 'Fondo desgravamen', font: bold, size: 8.5, align: 'center' },
        { text: 'Total a pagar cada mes', font: bold, size: 8.5, align: 'center' },
      ],
      widths,
      lineHeight: 10,
      padding: 2,
      minHeight: 22,
    })
  }
  headerRow()
  for (const pago of data.pagos) {
    writer.drawHRow({
      cells: [
        { text: pago.numeroPago, size: 8.5, align: 'center' },
        { text: pago.fechaPago, size: 8.5, align: 'center' },
        { text: pago.capital, size: 8.5, align: 'center' },
        { text: pago.interes, size: 8.5, align: 'center' },
        { text: pago.fondoDesgravamen, size: 8.5, align: 'center' },
        { text: pago.totalPagar, size: 8.5, align: 'center' },
      ],
      widths,
      lineHeight: 10,
      padding: 2,
      minHeight: 14,
    })
  }
  writer.y -= 10

  writer.paragraph(
    `Fecha de otorgamiento: ${data.fechaOtorgamiento}`,
    { font: bold, size: 9.5, lineHeight: 13, gapAfter: 6 },
  )
  writer.paragraph(
    `Me comprometo a pagar puntualmente y sin ninguna excusa este crédito de acuerdo con los montos y fechas señalados en el calendario. Si fallara con los pagos previstos, me sujeto a las sanciones establecidas en los reglamentos de la Caja de Ahorro Innovación del Agro y a las medidas que ella fuera a tomar. De forma explícita entrego como prenda en garantía; ( ${data.descripcionPrenda}).`,
    { font: bold, size: 9.2, lineHeight: 12, gapAfter: 6 },
  )
  writer.paragraph(
    'Yo autorizo expresamente para que, en caso de no pagar puntual y cumplidamente el crédito que me ha entregado, la Caja de Ahorro Innovación del Agro puede disponer de esa prenda para cubrir mis valores adecuados a ella, incluyendo los intereses normales y de mora, y me sujeto a las medidas que la Caja de Ahorro Innovación del Agro pueda tomar a esta prenda en garantía.',
    { font: bold, size: 9.2, lineHeight: 12, gapAfter: 6 },
  )
  writer.paragraph(
    `Fecha de otorgamiento: ${data.fechaOtorgamiento}`,
    { font: bold, size: 9.5, lineHeight: 13, gapAfter: 4 },
  )

  // Firmas: deudor, garante y propietario de prenda
  const centerX = writer.left + writer.width / 2
  writer.ensure(46)
  writer.y -= 22
  writer.page.drawLine({
    start: { x: centerX - 110, y: writer.y },
    end: { x: centerX + 110, y: writer.y },
    thickness: 0.5,
    color: BLACK,
  })
  writer.y -= 12
  writer.drawText('Firma de (la) deudor(a)', centerX, writer.y, {
    font: bold,
    size: 9.5,
    align: 'center',
    maxWidth: writer.width,
  })
  writer.y -= 10

  writer.paragraph(
    'Yo, incondicionalmente a él (la) deudor(a) de este préstamo en el caso de que no pagara puntual y cumplidamente me comprometo a pagar los valores adeudados a la Caja de Ahorro Innovación del Agro, incluyendo intereses normales y de mora, y me sujeto a los reglamentos vigentes y a las medidas que la Caja de Ahorro Innovación del Agro pudiera tomar.',
    { font: bold, size: 9.2, lineHeight: 12, gapAfter: 8 },
  )

  const signatureY = writer.y - 24
  writer.ensure(42)
  const drawFinalSignature = (label: string, cx: number) => {
    writer.page.drawLine({
      start: { x: cx - 80, y: signatureY },
      end: { x: cx + 80, y: signatureY },
      thickness: 0.5,
      color: BLACK,
    })
    const clean = sanitizeForPdf(label)
    const width = bold.widthOfTextAtSize(clean, 9.5)
    writer.page.drawText(clean, {
      x: cx - width / 2,
      y: signatureY - 12,
      size: 9.5,
      font: bold,
      color: BLACK,
    })
  }
  const quarter = writer.width / 4
  drawFinalSignature('Firma del garante', writer.left + quarter)
  drawFinalSignature('Firma del propietario de la prenda', writer.left + quarter * 3)

  return doc.save()
}

/* ------------------------------------------------------------------------ */
/* 3. Acta de Aprobación de Crédito                                          */
/* ------------------------------------------------------------------------ */

export async function generateActaPdf(data: CommitteePdfData['acta']): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const regular = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const writer = new PdfWriter(
    doc,
    { regular, bold },
    { left: 40, right: 40, top: 86, bottom: 48 },
  )

  writer.paragraph('Acta de Aprobación de crédito de la caja de Ahorro “Innovación del Agro”', {
    font: bold,
    size: 12,
    lineHeight: 16,
    align: 'center',
    gapAfter: 4,
  })
  writer.paragraph(`#${data.numeroActa}`, {
    font: bold,
    size: 12,
    lineHeight: 16,
    align: 'center',
    gapAfter: 14,
  })

  writer.paragraph(
    `En la ciudad de ${data.ciudad}, siendo las ${data.horaInicio} del ${data.fechaReunion} se reúnen el comité de crédito integrado por ${data.integrantesComite}, para analizar y aprobar los créditos de ${data.beneficiarios}, Dando cumplimiento a lo establecido en junta general se dio el tratamiento del análisis y aprobación de ${data.detalleSolicitudes} dando el total ${data.totalAprobado} dólares americanos.`,
    { font: regular, size: 11.5, lineHeight: 16, gapAfter: 10 },
  )
  writer.paragraph(
    `Solicitar al Gerente realice el respectivo retiro por el valor de $${data.totalRetiro} ya con los respectivos descuentos para poder entregar al cuenta ahorrista, ${data.detalleCreditosLiquidados}.`,
    { font: regular, size: 11.5, lineHeight: 16, gapAfter: 10 },
  )
  writer.paragraph(
    `Siendo las ${data.horaFin} se dio por terminada la reunión para constancia de lo actuado firman en unidad de acto.`,
    { font: regular, size: 11.5, lineHeight: 16, gapAfter: 26 },
  )

  const centerX = writer.left + writer.width / 2
  const colWidth = writer.width * 0.43
  const leftCenter = centerX - colWidth / 2
  const rightCenter = centerX + colWidth / 2
  const drawCentered = (text: string, cx: number, y: number, font: PDFFont, size: number) => {
    const clean = sanitizeForPdf(text)
    if (!clean) return
    const width = font.widthOfTextAtSize(clean, size)
    writer.page.drawText(clean, { x: cx - width / 2, y, size, font, color: BLACK })
  }

  writer.ensure(130)
  const topY = writer.y
  writer.page.drawLine({ start: { x: leftCenter - 90, y: topY }, end: { x: leftCenter + 90, y: topY }, thickness: 0.5, color: BLACK })
  writer.page.drawLine({ start: { x: rightCenter - 90, y: topY }, end: { x: rightCenter + 90, y: topY }, thickness: 0.5, color: BLACK })
  drawCentered(fitText(data.presidentaNombre || '—', bold, 10.5, 170), leftCenter, topY - 14, bold, 10.5)
  drawCentered('Presidenta', leftCenter, topY - 28, regular, 10.5)
  drawCentered(fitText(data.secretariaNombre || '—', bold, 10.5, 170), rightCenter, topY - 14, bold, 10.5)
  drawCentered('Secretaria', rightCenter, topY - 28, regular, 10.5)

  const vocalY = topY - 78
  writer.page.drawLine({ start: { x: centerX - 90, y: vocalY }, end: { x: centerX + 90, y: vocalY }, thickness: 0.5, color: BLACK })
  drawCentered(fitText(data.vocalNombre || '—', bold, 10.5, 170), centerX, vocalY - 14, bold, 10.5)
  drawCentered('Vocal', centerX, vocalY - 28, regular, 10.5)

  return doc.save()
}

export const creditFileName = {
  resolucion: (code: string) => `Resolucion_Comite_${code}.pdf`,
  pagare: (code: string) => `Pagare_${code}.pdf`,
  acta: (code: string) => `Acta_Aprobacion_${code}.pdf`,
}
