import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFImage,
  type PDFPage,
} from 'pdf-lib'

export type CreditRequestDesembolso = '' | 'efectivo' | 'transferencia'
export type CreditRequestTipoCuenta = '' | 'ahorro' | 'corriente'
export type CreditRequestFormaPago = '' | 'intereses_mensuales' | 'capital_mas_interes'

export type CreditRequestValues = {
  usuario_numero: string
  solicitud_numero: string
  tipo_credito: string
  fecha: string

  solicitante_nombre: string
  solicitante_cedula: string
  solicitante_edad: string
  solicitante_estado_civil: string
  solicitante_hijos: string
  solicitante_telefono: string
  solicitante_actividad: string
  solicitante_conyuge: string
  solicitante_actividad_conyuge: string
  solicitante_domicilio: string

  monto_solicitado: string
  plazo: string
  desembolso: CreditRequestDesembolso
  destino_credito: string
  institucion_financiera: string
  tipo_cuenta: CreditRequestTipoCuenta
  numero_cuenta: string

  forma_pago_prestamo: CreditRequestFormaPago

  garante_nombre: string
  garante_cedula: string
  garante_edad: string
  garante_estado_civil: string
  garante_hijos: string
  garante_telefono: string
  garante_actividad: string
  garante_conyuge: string
  garante_actividad_conyuge: string
  garante_domicilio: string

  prenda_propietario: string
  prenda_artefacto: string
  prenda_marca: string
  prenda_modelo: string
  prenda_serie: string
  prenda_valor: string
  prenda_modelo_2: string

  observaciones: string
  comite_observacion: string
  comite_1_nombre: string
  comite_1_cedula: string
  comite_1_cargo: string
  comite_2_nombre: string
  comite_2_cedula: string
  comite_2_cargo: string
  comite_3_nombre: string
  comite_3_cedula: string
  comite_3_cargo: string
  comite_4_nombre: string
  comite_4_cedula: string
  comite_4_cargo: string
}

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const MARGIN = 34
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2
const ROW_HEIGHT = 30

const LOGO_SRC = '/assets/logo-agro.jpeg'
const HEADER_LOGO_SIZE = 32
const HEADER_LOGO_X = 72
const HEADER_LOGO_Y = 804
const HEADER_TITLE_Y = 816

const BLACK = rgb(0, 0, 0)
const WHITE = rgb(1, 1, 1)
const LIGHT_FILL = rgb(0.94, 0.94, 0.94)
const FOOTER_COLOR = rgb(0.3, 0.3, 0.3)

const WINANSI_EXTRAS = new Set(
  Array.from('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ'),
)

type PdfFonts = {
  regular: PDFFont
  bold: PDFFont
}

type FieldSpec = {
  kind?: 'field'
  label: string
  value: string
  flex: number
}

type RadioSpec = {
  kind: 'radio'
  label: string
  selected: string
  options: Array<{ value: string; label: string }>
  flex: number
}

type RowSpec = FieldSpec | RadioSpec

function sanitizeForPdf(value: string | null | undefined): string {
  return Array.from(value ?? '')
    .map((char) => {
      if (char === '\n' || char === '\r' || char === '\t') return char === '\t' ? ' ' : char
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

function formatDateForPdf(value: string): string {
  const raw = value.trim()
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return raw
  return `${match[3]}/${match[2]}/${match[1]}`
}

function fitText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): { text: string; size: number } {
  let clean = sanitizeForPdf(text).replace(/\s+/g, ' ').trim()
  if (!clean) return { text: '', size }
  let nextSize = size
  while (nextSize > 5.2 && font.widthOfTextAtSize(clean, nextSize) > maxWidth) {
    nextSize -= 0.25
  }
  if (font.widthOfTextAtSize(clean, nextSize) > maxWidth) {
    while (clean.length > 1 && font.widthOfTextAtSize(`${clean}…`, nextSize) > maxWidth) {
      clean = clean.slice(0, -1)
    }
    clean = `${clean}…`
  }
  return { text: clean, size: nextSize }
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
      if (current) {
        lines.push(current)
        current = ''
      }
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

function splitIntoLines(
  value: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
  maxLines: number,
): string[] {
  const lines = wrapText(value, font, size, maxWidth)
  if (lines.length <= maxLines) return lines
  const head = lines.slice(0, maxLines - 1)
  const remainder = fitText(lines.slice(maxLines - 1).join(' '), font, size, maxWidth)
  return [...head, remainder.text]
}

const CORNER_ORANGE = rgb(0xd9 / 255, 0x7a / 255, 0x2b / 255) // #D97A2B
const CORNER_GREEN = rgb(0x7b / 255, 0x8e / 255, 0x32 / 255) // #7B8E32
// Reduce las esquinas de 104 pt para que no invadan el margen de 34 pt.
const CORNER_SCALE = 0.65

function drawCornerDecorations(page: PDFPage): void {
  const scale = CORNER_SCALE
  const tl = 104
  const tlInner = 68
  const tr = 64
  const trInner = 42
  const bl = 64
  const blInner = 42
  const br = 104
  const brInner = 68

  // Esquina superior izquierda (tl)
  page.drawSvgPath(`M 0 0 L ${tl} 0 L 0 ${tl} Z`, {
    x: 0,
    y: PAGE_HEIGHT,
    scale,
    color: CORNER_ORANGE,
  })
  page.drawSvgPath(`M 0 0 L ${tlInner} 0 L 0 ${tlInner} Z`, {
    x: 0,
    y: PAGE_HEIGHT,
    scale,
    color: CORNER_GREEN,
  })

  // Esquina superior derecha (tr)
  page.drawSvgPath(`M ${tr} 0 L ${tr} ${tr} L 0 0 Z`, {
    x: PAGE_WIDTH - tr * scale,
    y: PAGE_HEIGHT,
    scale,
    color: CORNER_ORANGE,
  })
  page.drawSvgPath(`M ${tr} 0 L ${tr} ${trInner} L ${tr - trInner} 0 Z`, {
    x: PAGE_WIDTH - tr * scale,
    y: PAGE_HEIGHT,
    scale,
    color: CORNER_GREEN,
  })

  // Esquina inferior izquierda (bl)
  page.drawSvgPath(`M 0 ${bl} L 0 0 L ${bl} ${bl} Z`, {
    x: 0,
    y: bl * scale,
    scale,
    color: CORNER_ORANGE,
  })
  page.drawSvgPath(`M 0 ${bl} L 0 ${bl - blInner} L ${blInner} ${bl} Z`, {
    x: 0,
    y: bl * scale,
    scale,
    color: CORNER_GREEN,
  })

  // Esquina inferior derecha (br)
  page.drawSvgPath(`M ${br} ${br} L 0 ${br} L ${br} 0 Z`, {
    x: PAGE_WIDTH - br * scale,
    y: br * scale,
    scale,
    color: CORNER_ORANGE,
  })
  page.drawSvgPath(`M ${br} ${br} L ${br - brInner} ${br} L ${br} ${br - brInner} Z`, {
    x: PAGE_WIDTH - br * scale,
    y: br * scale,
    scale,
    color: CORNER_GREEN,
  })
}

function drawCheckbox(
  page: PDFPage,
  x: number,
  y: number,
  checked: boolean,
  size = 7.5,
): void {
  page.drawRectangle({
    x,
    y,
    width: size,
    height: size,
    borderColor: BLACK,
    borderWidth: 0.7,
    color: WHITE,
  })
  if (!checked) return
  page.drawLine({
    start: { x: x + 1.4, y: y + size * 0.48 },
    end: { x: x + size * 0.42, y: y + 1.5 },
    thickness: 1.1,
    color: BLACK,
  })
  page.drawLine({
    start: { x: x + size * 0.42, y: y + 1.5 },
    end: { x: x + size - 1.3, y: y + size - 1.4 },
    thickness: 1.1,
    color: BLACK,
  })
}

function drawRow(
  page: PDFPage,
  topY: number,
  specs: RowSpec[],
  fonts: PdfFonts,
): number {
  const gap = specs.length > 1 ? 10 : 0
  const totalFlex = specs.reduce((sum, spec) => sum + spec.flex, 0)
  const availableWidth = CONTENT_WIDTH - gap * (specs.length - 1)
  let x = MARGIN

  for (const spec of specs) {
    const width = (spec.flex / totalFlex) * availableWidth
    const label = fitText(spec.label, fonts.bold, 6.2, width - 2)
    if (label.text) {
      page.drawText(label.text, {
        x: x + 1,
        y: topY - 7.5,
        size: label.size,
        font: fonts.bold,
        color: BLACK,
      })
    }

    page.drawLine({
      start: { x: x + 1, y: topY - 22 },
      end: { x: x + width - 1, y: topY - 22 },
      thickness: 0.5,
      color: BLACK,
    })

    if (spec.kind === 'radio') {
      let optionX = x + 3
      const optionBaseline = topY - 19.5
      for (const option of spec.options) {
        const optionLabel = sanitizeForPdf(option.label)
        const labelWidth = fonts.regular.widthOfTextAtSize(optionLabel, 8)
        if (optionX + 7.5 + 3 + labelWidth > x + width - 2) break
        drawCheckbox(page, optionX, topY - 21.5, spec.selected === option.value)
        page.drawText(optionLabel, {
          x: optionX + 10.5,
          y: optionBaseline,
          size: 8,
          font: fonts.regular,
          color: BLACK,
        })
        optionX += 10.5 + labelWidth + 13
      }
    } else {
      const value = fitText(spec.value, fonts.regular, 8.5, width - 4)
      if (value.text) {
        page.drawText(value.text, {
          x: x + 1,
          y: topY - 19.5,
          size: value.size,
          font: fonts.regular,
          color: BLACK,
        })
      }
    }

    x += width + gap
  }

  return topY - ROW_HEIGHT
}

function drawSectionBar(
  page: PDFPage,
  topY: number,
  title: string,
  fonts: PdfFonts,
): number {
  page.drawRectangle({
    x: MARGIN,
    y: topY - 16,
    width: CONTENT_WIDTH,
    height: 16,
    color: LIGHT_FILL,
    borderColor: BLACK,
    borderWidth: 0.7,
  })
  page.drawText(sanitizeForPdf(title), {
    x: MARGIN + 5,
    y: topY - 11.2,
    size: 8.5,
    font: fonts.bold,
    color: BLACK,
  })
  return topY - 22
}

function drawSmallLabel(
  page: PDFPage,
  topY: number,
  label: string,
  fonts: PdfFonts,
): number {
  page.drawText(sanitizeForPdf(label), {
    x: MARGIN + 1,
    y: topY - 7,
    size: 6.2,
    font: fonts.bold,
    color: BLACK,
  })
  return topY - 10
}

function drawTextBox(
  page: PDFPage,
  topY: number,
  height: number,
  value: string,
  fonts: PdfFonts,
): number {
  page.drawRectangle({
    x: MARGIN,
    y: topY - height,
    width: CONTENT_WIDTH,
    height,
    borderColor: BLACK,
    borderWidth: 0.8,
    color: WHITE,
  })

  const maxWidth = CONTENT_WIDTH - 10
  let fontSize = 8.5
  let lineHeight = 11.2
  let lines = wrapText(value, fonts.regular, fontSize, maxWidth)
  let maxLines = Math.max(1, Math.floor((height - 8) / lineHeight))

  while (lines.length > maxLines && fontSize > 6.5) {
    fontSize -= 0.5
    lineHeight = fontSize * 1.32
    lines = wrapText(value, fonts.regular, fontSize, maxWidth)
    maxLines = Math.max(1, Math.floor((height - 8) / lineHeight))
  }

  const visibleLines = lines.slice(0, maxLines)
  let baseline = topY - 4 - fontSize
  for (const line of visibleLines) {
    if (line) {
      page.drawText(line, {
        x: MARGIN + 5,
        y: baseline,
        size: fontSize,
        font: fonts.regular,
        color: BLACK,
      })
    }
    baseline -= lineHeight
  }

  return topY - height
}

function drawHeader(
  page: PDFPage,
  values: CreditRequestValues,
  fonts: PdfFonts,
  logo: PDFImage | null,
): number {
  const title = 'SOLICITUD DE CREDITO DE LA CAJA DE AHORRO INNOVACION DEL AGRO'
  const titleSize = 11.5
  const titleWidth = fonts.bold.widthOfTextAtSize(title, titleSize)

  if (logo) {
    page.drawImage(logo, {
      x: HEADER_LOGO_X,
      y: HEADER_LOGO_Y,
      width: HEADER_LOGO_SIZE,
      height: HEADER_LOGO_SIZE,
    })
  }

  const titleAreaLeft = logo ? HEADER_LOGO_X + HEADER_LOGO_SIZE + 14 : MARGIN
  const titleAreaRight = PAGE_WIDTH - MARGIN
  const titleX = titleAreaLeft + (titleAreaRight - titleAreaLeft - titleWidth) / 2
  page.drawText(title, {
    x: titleX,
    y: logo ? HEADER_TITLE_Y : 806,
    size: titleSize,
    font: fonts.bold,
    color: BLACK,
  })
  page.drawLine({
    start: { x: MARGIN, y: 801 },
    end: { x: PAGE_WIDTH - MARGIN, y: 801 },
    thickness: 1.1,
    color: BLACK,
  })

  const topY = 792
  const height = 26
  const bottomY = topY - height
  const columns = [
    { label: 'USUARIO No', value: values.usuario_numero, width: 112 },
    { label: 'SOLICITUD No', value: values.solicitud_numero, width: 126 },
    { label: 'TIPO DE CRÉDITO', value: values.tipo_credito, width: 156 },
    { label: 'FECHA', value: formatDateForPdf(values.fecha), width: 0 },
  ]
  columns[3]!.width = CONTENT_WIDTH - columns.slice(0, 3).reduce((sum, col) => sum + col.width, 0)

  let x = MARGIN
  for (const column of columns) {
    page.drawRectangle({
      x,
      y: bottomY,
      width: column.width,
      height,
      borderColor: BLACK,
      borderWidth: 0.8,
      color: WHITE,
    })
    page.drawText(column.label, {
      x: x + 4,
      y: bottomY + 17,
      size: 6.2,
      font: fonts.bold,
      color: BLACK,
    })
    const value = fitText(column.value, fonts.regular, 8.5, column.width - 8)
    if (value.text) {
      page.drawText(value.text, {
        x: x + 4,
        y: bottomY + 6,
        size: value.size,
        font: fonts.regular,
        color: BLACK,
      })
    }
    x += column.width
  }

  return 756
}

function drawPartySignatureBox(
  page: PDFPage,
  x: number,
  topY: number,
  width: number,
  height: number,
  fonts: PdfFonts,
  options: {
    title: string
    name: string
    detail?: string
    caption: string
  },
): void {
  page.drawRectangle({
    x,
    y: topY - height,
    width,
    height,
    borderColor: BLACK,
    borderWidth: 0.9,
    color: WHITE,
  })

  const title = sanitizeForPdf(options.title)
  const titleSize = 7.2
  const titleWidth = fonts.bold.widthOfTextAtSize(title, titleSize)
  page.drawText(title, {
    x: x + Math.max(4, (width - titleWidth) / 2),
    y: topY - 11.5,
    size: titleSize,
    font: fonts.bold,
    color: BLACK,
  })

  const nameLine = options.name.trim()
    ? `NOMBRE: ${options.name.trim()}`
    : 'NOMBRE: ________________________________'
  const name = fitText(nameLine, fonts.regular, 7.2, width - 14)
  if (name.text) {
    page.drawText(name.text, {
      x: x + 7,
      y: topY - 26,
      size: name.size,
      font: fonts.regular,
      color: BLACK,
    })
  }

  if (options.detail) {
    const detail = fitText(options.detail, fonts.regular, 6.4, width - 14)
    if (detail.text) {
      page.drawText(detail.text, {
        x: x + 7,
        y: topY - 37,
        size: detail.size,
        font: fonts.regular,
        color: BLACK,
      })
    }
  }

  const lineY = topY - height + 23
  page.drawLine({
    start: { x: x + 16, y: lineY },
    end: { x: x + width - 16, y: lineY },
    thickness: 0.8,
    color: BLACK,
  })

  const caption = sanitizeForPdf(options.caption)
  const captionSize = 6.2
  const captionWidth = fonts.bold.widthOfTextAtSize(caption, captionSize)
  page.drawText(caption, {
    x: x + Math.max(4, (width - captionWidth) / 2),
    y: topY - height + 11,
    size: captionSize,
    font: fonts.bold,
    color: BLACK,
  })
}

function drawSignatureBoxes(
  page: PDFPage,
  topY: number,
  height: number,
  fonts: PdfFonts,
  values: CreditRequestValues,
): number {
  const gap = 14
  const width = (CONTENT_WIDTH - gap) / 2
  const hasGarante = Boolean(values.garante_nombre.trim() || values.garante_cedula.trim())

  drawPartySignatureBox(page, MARGIN, topY, width, height, fonts, {
    title: 'GARANTE (SI APLICA)',
    name: values.garante_nombre,
    detail: values.garante_cedula.trim()
      ? `CÉDULA: ${values.garante_cedula.trim()}`
      : 'Firma si aplica según los datos de la sección 4',
    caption: hasGarante ? 'FIRMA DEL GARANTE' : 'FIRMA DEL GARANTE (SI APLICA)',
  })

  drawPartySignatureBox(page, MARGIN + width + gap, topY, width, height, fonts, {
    title: 'RESPONSABLE / SOCIO SOLICITANTE',
    name: values.solicitante_nombre,
    detail: values.solicitante_cedula.trim()
      ? `CÉDULA: ${values.solicitante_cedula.trim()}`
      : 'Socio solicitante del crédito',
    caption: 'FIRMA DEL RESPONSABLE (SOCIO)',
  })

  return topY - height
}

function drawCommitteeTitleBox(
  page: PDFPage,
  topY: number,
  height: number,
  fonts: PdfFonts,
): number {
  const text = sanitizeForPdf(
    'PARA USO EXCLUSIVO DEL COMITÉ DE CRÉDITO DE LA CAJA DE AHORRO “INNOVACIÓN DEL AGRO”',
  )
  page.drawRectangle({
    x: MARGIN,
    y: topY - height,
    width: CONTENT_WIDTH,
    height,
    borderColor: BLACK,
    borderWidth: 0.9,
    color: LIGHT_FILL,
  })
  const fitted = fitText(text, fonts.bold, 8.5, CONTENT_WIDTH - 12)
  page.drawText(fitted.text, {
    x: (PAGE_WIDTH - fonts.bold.widthOfTextAtSize(fitted.text, fitted.size)) / 2,
    y: topY - height / 2 - fitted.size * 0.34,
    size: fitted.size,
    font: fonts.bold,
    color: BLACK,
  })
  return topY - height
}

function drawCommitteeTable(
  page: PDFPage,
  topY: number,
  values: CreditRequestValues,
  fonts: PdfFonts,
): number {
  const titleHeight = 18
  const headerHeight = 18
  const rowHeight = 30
  const columns = [
    { label: 'NOMBRES Y APELLIDOS', ratio: 0.38 },
    { label: 'CARGO', ratio: 0.24 },
    { label: 'CÉDULA', ratio: 0.16 },
    { label: 'FIRMA', ratio: 0.22 },
  ]
  const totalHeight = titleHeight + headerHeight + rowHeight * 4
  const bottomY = topY - totalHeight
  const headerTop = topY - titleHeight
  const headerBottom = headerTop - headerHeight

  page.drawRectangle({
    x: MARGIN,
    y: bottomY,
    width: CONTENT_WIDTH,
    height: totalHeight,
    borderColor: BLACK,
    borderWidth: 1,
    color: WHITE,
  })

  page.drawRectangle({
    x: MARGIN,
    y: headerTop,
    width: CONTENT_WIDTH,
    height: titleHeight,
    borderColor: BLACK,
    borderWidth: 0.8,
    color: LIGHT_FILL,
  })

  const committeeTitle = sanitizeForPdf('COMITÉ DE CRÉDITO · INTEGRANTES Y FIRMAS')
  const committeeTitleSize = 8.1
  page.drawText(committeeTitle, {
    x: (PAGE_WIDTH - fonts.bold.widthOfTextAtSize(committeeTitle, committeeTitleSize)) / 2,
    y: headerTop + 5.3,
    size: committeeTitleSize,
    font: fonts.bold,
    color: BLACK,
  })

  const colWidths = columns.map((col) => col.ratio * CONTENT_WIDTH)
  const colXs = [MARGIN]
  for (let index = 0; index < colWidths.length - 1; index += 1) {
    colXs.push(colXs[index]! + colWidths[index]!)
  }

  for (let index = 1; index < colXs.length; index += 1) {
    page.drawLine({
      start: { x: colXs[index]!, y: bottomY },
      end: { x: colXs[index]!, y: headerTop },
      thickness: 0.8,
      color: BLACK,
    })
  }

  page.drawLine({
    start: { x: MARGIN, y: headerTop },
    end: { x: PAGE_WIDTH - MARGIN, y: headerTop },
    thickness: 0.8,
    color: BLACK,
  })
  page.drawLine({
    start: { x: MARGIN, y: headerBottom },
    end: { x: PAGE_WIDTH - MARGIN, y: headerBottom },
    thickness: 0.8,
    color: BLACK,
  })

  columns.forEach((column, index) => {
    const labelWidth = fonts.bold.widthOfTextAtSize(column.label, 6.8)
    page.drawText(column.label, {
      x: colXs[index]! + (colWidths[index]! - labelWidth) / 2,
      y: headerBottom + 6.3,
      size: 6.8,
      font: fonts.bold,
      color: BLACK,
    })
  })

  const rows = [
    { name: values.comite_1_nombre, cargo: values.comite_1_cargo, cedula: values.comite_1_cedula },
    { name: values.comite_2_nombre, cargo: values.comite_2_cargo, cedula: values.comite_2_cedula },
    { name: values.comite_3_nombre, cargo: values.comite_3_cargo, cedula: values.comite_3_cedula },
    { name: values.comite_4_nombre, cargo: values.comite_4_cargo, cedula: values.comite_4_cedula },
  ]

  rows.forEach((row, index) => {
    const rowTop = headerBottom - index * rowHeight
    const rowBottom = rowTop - rowHeight
    if (index > 0) {
      page.drawLine({
        start: { x: MARGIN, y: rowTop },
        end: { x: PAGE_WIDTH - MARGIN, y: rowTop },
        thickness: 0.8,
        color: BLACK,
      })
    }
    const baseline = rowBottom + 11

    const name = fitText(row.name, fonts.regular, 7.8, colWidths[0]! - 8)
    if (name.text) {
      page.drawText(name.text, {
        x: colXs[0]! + 4,
        y: baseline,
        size: name.size,
        font: fonts.regular,
        color: BLACK,
      })
    }

    const cargo = fitText(row.cargo, fonts.regular, 7.4, colWidths[1]! - 8)
    if (cargo.text) {
      page.drawText(cargo.text, {
        x: colXs[1]! + 4,
        y: baseline,
        size: cargo.size,
        font: fonts.regular,
        color: BLACK,
      })
    }

    const cedula = fitText(row.cedula, fonts.regular, 7.8, colWidths[2]! - 8)
    if (cedula.text) {
      page.drawText(cedula.text, {
        x:
          colXs[2]! +
          (colWidths[2]! - fonts.regular.widthOfTextAtSize(cedula.text, cedula.size)) / 2,
        y: baseline,
        size: cedula.size,
        font: fonts.regular,
        color: BLACK,
      })
    }

    page.drawLine({
      start: { x: colXs[3]! + 10, y: rowBottom + 11 },
      end: { x: colXs[3]! + colWidths[3]! - 10, y: rowBottom + 11 },
      thickness: 0.7,
      color: BLACK,
    })
  })

  return bottomY
}

function drawFooter(page: PDFPage, text: string, fonts: PdfFonts): void {
  const size = 6.5
  const width = fonts.regular.widthOfTextAtSize(text, size)
  page.drawText(text, {
    x: (PAGE_WIDTH - width) / 2,
    y: 18,
    size,
    font: fonts.regular,
    color: FOOTER_COLOR,
  })
}

function drawPageOne(
  page: PDFPage,
  values: CreditRequestValues,
  fonts: PdfFonts,
  logo: PDFImage | null,
): void {
  drawCornerDecorations(page)
  let y = drawHeader(page, values, fonts, logo)

  y = drawSectionBar(page, y, '1. DATOS DEL SOLICITANTE', fonts)
  y = drawRow(page, y, [
    { label: 'NOMBRES Y APELLIDOS', value: values.solicitante_nombre, flex: 1 },
  ], fonts)
  y = drawRow(page, y, [
    { label: 'CÉDULA', value: values.solicitante_cedula, flex: 0.3 },
    { label: 'EDAD', value: values.solicitante_edad, flex: 0.14 },
    { label: 'ESTADO CIVIL', value: values.solicitante_estado_civil, flex: 0.26 },
    { label: 'N° DE HIJOS', value: values.solicitante_hijos, flex: 0.3 },
  ], fonts)
  y = drawRow(page, y, [
    { label: 'TELÉFONO', value: values.solicitante_telefono, flex: 0.32 },
    { label: 'ACTIVIDAD / OCUPACIÓN', value: values.solicitante_actividad, flex: 0.68 },
  ], fonts)
  y = drawRow(page, y, [
    { label: 'CÓNYUGE', value: values.solicitante_conyuge, flex: 0.55 },
    { label: 'ACTIVIDAD DEL CÓNYUGE', value: values.solicitante_actividad_conyuge, flex: 0.45 },
  ], fonts)
  y = drawRow(page, y, [
    { label: 'DOMICILIO', value: values.solicitante_domicilio, flex: 1 },
  ], fonts)

  y = drawSectionBar(page, y, '2. DATOS DEL CRÉDITO', fonts)
  y = drawRow(page, y, [
    { label: 'MONTO SOLICITADO ($)', value: values.monto_solicitado, flex: 0.28 },
    { label: 'PLAZO', value: values.plazo, flex: 0.18 },
    {
      kind: 'radio',
      label: 'FORMA DE DESEMBOLSO',
      selected: values.desembolso,
      flex: 0.54,
      options: [
        { value: 'efectivo', label: 'Efectivo' },
        { value: 'transferencia', label: 'Transferencia' },
      ],
    },
  ], fonts)
  const destinoLines = splitIntoLines(
    values.destino_credito,
    fonts.regular,
    8.5,
    CONTENT_WIDTH - 4,
    2,
  )
  y = drawRow(page, y, [
    { label: 'DESTINO DEL CRÉDITO', value: destinoLines[0] ?? '', flex: 1 },
  ], fonts)
  y = drawRow(page, y, [
    { label: '', value: destinoLines[1] ?? '', flex: 1 },
  ], fonts)
  y = drawRow(page, y, [
    { label: 'INSTITUCIÓN FINANCIERA', value: values.institucion_financiera, flex: 0.36 },
    {
      kind: 'radio',
      label: 'TIPO DE CUENTA',
      selected: values.tipo_cuenta,
      flex: 0.3,
      options: [
        { value: 'ahorro', label: 'Ahorro' },
        { value: 'corriente', label: 'Corriente' },
      ],
    },
    { label: 'NÚMERO DE CUENTA', value: values.numero_cuenta, flex: 0.34 },
  ], fonts)

  y = drawSectionBar(page, y, '3. FORMA DE PAGO', fonts)
  y = drawRow(page, y, [
    {
      kind: 'radio',
      label: 'FORMA DE PAGO DEL PRÉSTAMO',
      selected: values.forma_pago_prestamo,
      flex: 1,
      options: [
        { value: 'intereses_mensuales', label: 'Intereses mensuales' },
        { value: 'capital_mas_interes', label: 'Capital + intereses' },
      ],
    },
  ], fonts)

  y = drawSectionBar(page, y, '4. DATOS DEL GARANTE', fonts)
  y = drawRow(page, y, [
    { label: 'NOMBRES Y APELLIDOS', value: values.garante_nombre, flex: 1 },
  ], fonts)
  y = drawRow(page, y, [
    { label: 'CÉDULA', value: values.garante_cedula, flex: 0.3 },
    { label: 'EDAD', value: values.garante_edad, flex: 0.14 },
    { label: 'ESTADO CIVIL', value: values.garante_estado_civil, flex: 0.26 },
    { label: 'N° DE HIJOS', value: values.garante_hijos, flex: 0.3 },
  ], fonts)
  y = drawRow(page, y, [
    { label: 'TELÉFONO', value: values.garante_telefono, flex: 0.32 },
    { label: 'ACTIVIDAD / OCUPACIÓN', value: values.garante_actividad, flex: 0.68 },
  ], fonts)
  y = drawRow(page, y, [
    { label: 'CÓNYUGE', value: values.garante_conyuge, flex: 0.55 },
    { label: 'ACTIVIDAD DEL CÓNYUGE', value: values.garante_actividad_conyuge, flex: 0.45 },
  ], fonts)
  y = drawRow(page, y, [
    { label: 'DOMICILIO', value: values.garante_domicilio, flex: 1 },
  ], fonts)

  y = drawSectionBar(page, y, '5. PRENDA', fonts)
  y = drawRow(page, y, [
    { label: 'PROPIETARIO', value: values.prenda_propietario, flex: 1 },
  ], fonts)
  y = drawRow(page, y, [
    { label: 'ARTEFACTO', value: values.prenda_artefacto, flex: 0.38 },
    { label: 'MARCA', value: values.prenda_marca, flex: 0.28 },
    { label: 'MODELO', value: values.prenda_modelo, flex: 0.34 },
  ], fonts)
  y = drawRow(page, y, [
    { label: 'SERIE', value: values.prenda_serie, flex: 0.32 },
    { label: 'VALOR ($)', value: values.prenda_valor, flex: 0.26 },
    { label: 'MODELO 2', value: values.prenda_modelo_2, flex: 0.42 },
  ], fonts)

  drawFooter(page, 'Página 1 de 2', fonts)
}

function drawPageTwo(
  page: PDFPage,
  values: CreditRequestValues,
  fonts: PdfFonts,
): void {
  drawCornerDecorations(page)
  let y = drawSectionBar(page, 806, 'OBSERVACIONES', fonts)
  y = drawTextBox(page, y, 122, values.observaciones, fonts)
  y -= 8

  y = drawSectionBar(page, y, '6.- FIRMAS RESPONSABLES', fonts)
  // (a) Integrantes del Comité de Crédito con nombre, cargo, cédula y firma.
  y = drawCommitteeTable(page, y, values, fonts)
  y -= 6
  // (b) Garante (si aplica) y (c) Responsable / Socio solicitante.
  y = drawSignatureBoxes(page, y, 78, fonts, values)
  y -= 10

  y = drawCommitteeTitleBox(page, y, 30, fonts)
  y -= 6
  y = drawSmallLabel(page, y, 'OBSERVACIÓN:', fonts)
  y = drawTextBox(page, y, 82, values.comite_observacion, fonts)

  drawFooter(page, 'Página 2 de 2', fonts)
}

async function embedInstitutionLogo(pdfDoc: PDFDocument): Promise<PDFImage | null> {
  try {
    const response = await fetch(LOGO_SRC)
    if (!response.ok) return null
    const bytes = await response.arrayBuffer()
    return await pdfDoc.embedJpg(bytes)
  } catch {
    return null
  }
}

export async function generateCreditRequestPdf(
  values: CreditRequestValues,
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create()
  pdfDoc.setTitle('Solicitud de Crédito de la Caja de Ahorro Innovación del Agro')
  pdfDoc.setAuthor('Caja de Ahorro Innovación del Agro')
  pdfDoc.setSubject('Solicitud de Crédito')
  pdfDoc.setCreator('Caja de Ahorro Innovación del Agro')

  const regular = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
  const fonts: PdfFonts = { regular, bold }
  const logo = await embedInstitutionLogo(pdfDoc)

  const pageOne = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT])
  const pageTwo = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT])
  drawPageOne(pageOne, values, fonts, logo)
  drawPageTwo(pageTwo, values, fonts)

  return pdfDoc.save()
}

export function creditRequestPdfFileName(values: CreditRequestValues): string {
  const slug = (value: string) =>
    sanitizeForPdf(value)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40)
  const name = slug(values.solicitante_nombre) || 'Socio'
  const number = slug(values.solicitud_numero)
  return `Solicitud_Credito_${name}${number ? `_${number}` : ''}.pdf`
}
