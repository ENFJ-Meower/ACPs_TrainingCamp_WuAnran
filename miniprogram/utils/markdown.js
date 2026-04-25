// utils/markdown.js
// 共享 Markdown 解析器，供 chat.js / result.js 等页面复用

function parseInline(text) {
  text = text.replace(/`([^`]+)`/g, '$1')
  const spans = []
  const re = /\*\*(.+?)\*\*|\*(.+?)\*/g
  let last = 0, m
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) spans.push({ text: text.slice(last, m.index), bold: false })
    spans.push({ text: m[1] || m[2], bold: true })
    last = m.index + m[0].length
  }
  if (last < text.length) spans.push({ text: text.slice(last), bold: false })
  return spans.length ? spans : [{ text, bold: false }]
}

function parseMarkdown(md) {
  if (!md) return []
  const rawLines = md.split('\n')
  const blocks = []
  let i = 0

  while (i < rawLines.length) {
    const line = rawLines[i]
    const trimmed = line.trim()

    if (!trimmed) { blocks.push({ type: 'blank' }); i++; continue }
    if (/^[-*_]{3,}$/.test(trimmed)) { blocks.push({ type: 'hr' }); i++; continue }

    const hm = trimmed.match(/^(#{1,3})\s+(.+)/)
    if (hm) {
      blocks.push({ type: `h${hm[1].length}`, spans: parseInline(hm[2]) })
      i++; continue
    }

    if (trimmed.startsWith('|')) {
      const tableLines = []
      while (i < rawLines.length && rawLines[i].trim().startsWith('|')) {
        tableLines.push(rawLines[i].trim()); i++
      }
      const dataRows = tableLines.filter(l => !/^\|[-| :]+\|$/.test(l))
      const rows = dataRows.map(l =>
        l.replace(/^\||\|$/g, '').split('|').map(cell => ({ spans: parseInline(cell.trim()) }))
      )
      if (rows.length) blocks.push({ type: 'table', rows, head: rows[0], body: rows.slice(1) })
      continue
    }

    const ulm = trimmed.match(/^[-*+]\s+(.+)/)
    if (ulm) { blocks.push({ type: 'li', spans: parseInline(ulm[1]), ordered: false }); i++; continue }

    const olm = trimmed.match(/^\d+\.\s+(.+)/)
    if (olm) {
      blocks.push({ type: 'li', spans: parseInline(olm[1]), ordered: true, num: trimmed.match(/^(\d+)/)[1] })
      i++; continue
    }

    blocks.push({ type: 'p', spans: parseInline(trimmed) })
    i++
  }

  return blocks.filter((b, idx) => !(b.type === 'blank' && blocks[idx - 1]?.type === 'blank'))
}

module.exports = { parseMarkdown, parseInline }
