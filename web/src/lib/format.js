// Columns that are labels even though they hold numbers: never add commas to them.
const CODE_LIKE = /(^|_)(id|year|season|no|code|roll|pin|zip|innings|month)($|_)/i

export const isCode = (column) => CODE_LIKE.test(column)

export function formatCell(value, column) {
  if (value === null || value === undefined) return '—'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'number' && !isCode(column)) return value.toLocaleString('en-US', { maximumFractionDigits: 2 })
  return String(value)
}

export const shortNumber = (n) =>
  new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n)

export function toCsv({ columns, rows }) {
  const cell = (v) => {
    let s = v === null || v === undefined ? '' : String(v)
    // A leading = + - @ would run as a formula in Excel: neutralise it in text values.
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return [columns, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
}

export function downloadCsv(table) {
  const url = URL.createObjectURL(new Blob(['﻿' + toCsv(table)], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'result.csv'
  link.click()
  URL.revokeObjectURL(url)
}

// What can be drawn: one label column plus at least one number. Returns null if a chart would mislead.
export function chartSpec(table) {
  if (!table || table.rows.length < 2 || table.columns.length < 2) return null
  const { columns, kinds, rows } = table
  const all = columns.map((name, i) => ({ name, i, kind: kinds[i] }))
  let measures = all.filter((c) => c.kind === 'number' && !isCode(c.name))
  let labels = all.filter((c) => !measures.includes(c) && c.name.toLowerCase() !== 'id' && !/_id$/i.test(c.name))
  if (!labels.length) labels = all.filter((c) => !measures.includes(c))
  if (!measures.length || !labels.length) return null
  const date = labels.find((c) => c.kind === 'date')
  const label = date || labels[0]
  const text = rows.map((r) => String(r[label.i]))
  // Repeated labels (country + status, say) would stack different things on one bar.
  if (new Set(text).size !== text.length) return null
  return { type: date ? 'line' : 'bar', label, measures }
}
