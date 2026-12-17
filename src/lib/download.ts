/** Descarga una tabla como CSV compatible con Excel en español (separador ; y BOM UTF-8). */
export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escape = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`
  const lines = [headers, ...rows].map((row) => row.map(escape).join(';'))
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 800)
}

export function amountForCsv(value: number): string {
  return (Math.round(value * 100) / 100).toFixed(2)
}
