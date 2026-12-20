import { RESTAURANT_NAME, RESTAURANT_NAME_ZH } from '../data/menu.js'
import { NOTE_OPTIONS } from '../data/noteOptions.js'

const LINE_WIDTH = 32

function pad(str, width) {
  const s = String(str)
  return s.length >= width ? s : s + ' '.repeat(width - s.length)
}

function center(str, width) {
  const len = str.length
  if (len >= width) return str
  const left = Math.floor((width - len) / 2)
  return ' '.repeat(left) + str
}

function separator(char = '-', width = LINE_WIDTH) {
  return char.repeat(width)
}

export function formatPrice(p) {
  return `£${p.toFixed(2)}`
}

// Ready time (takeaway, +20 min) / delivery window (+40–60 min) for the receipt.
function etaTime(ts, isDelivery) {
  const fmt = d => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  const at  = mins => fmt(new Date(ts.getTime() + mins * 60000))
  return isDelivery ? `${at(40)}-${at(60)}` : at(20)
}

// Split a comma-separated note into individual lines with +/- prefix and English label.
// Chinese modifiers starting with 不 are "remove" (−), everything else is "add" (+).
const ZH_TO_EN = Object.fromEntries(NOTE_OPTIONS.map(o => [o.zh, o.en]))

// `noteEn` carries the English for notes added in Menu Config; it lines up
// part-for-part with `note`.
const noteParts = s => (s || '').split(/[,，]\s*/).map(x => x.trim()).filter(Boolean)
function parseNoteLines(note, noteEn) {
  const en = noteParts(noteEn)
  return noteParts(note)
    .map((zh, i) => ({ prefix: zh.startsWith('不') ? '-' : '+', zh, en: ZH_TO_EN[zh] ?? en[i] ?? zh }))
}

// Swaps ("换召条→脆面", maybe "+£1.50") come out of the note and become their own
// big line under the dish, "SWAP 召条 → 脆面", with a small English line after.
// They ride in `details` (the set-meal breakdown lines), which the Pi already
// prints, so nothing needs changing on the Pi. Applied to the job before it is
// sent, and to the preview; running it twice changes nothing.
const SWAP_RE    = /^换\s*(.+?)\s*→\s*(.+?)(?:\s*\+£(\d+(?:\.\d+)?))?$/
const SWAP_EN_RE = /^Swap (.+?) for (.+?)(?: \+£[\d.]+)?$/
export function swapsToLines(items) {
  return (items || []).map(item => {
    const zh = noteParts(item.note)
    if (!zh.some(p => SWAP_RE.test(p))) return item
    const en = noteParts(item.noteEn)
    const keepZh = [], keepEn = [], big = [], small = []
    zh.forEach((part, i) => {
      const m = SWAP_RE.exec(part)
      if (!m) { keepZh.push(part); keepEn.push(en[i] ?? part); return }
      const [, from, to, price] = m
      const [, fromEn = from, toEn = to] = SWAP_EN_RE.exec(en[i] || '') || []
      const charge = price ? ` (£${Number(price).toFixed(2)})` : ''
      big.push({ text: `SWAP ${from} → ${to}${charge}`, big: true })
      small.push({ text: `Swap ${fromEn} → ${toEn}${charge}`, big: false })
    })
    return {
      ...item,
      note:    keepZh.join(', '),
      noteEn:  keepEn.join(', '),
      details: [...(item.details || []), ...big, ...small],
    }
  })
}

// Chinese notes go in brackets beside the dish ("椒盐鸡翅 (多加辣)"), with their
// English translations beside the English name. Notes with no Chinese (typed
// English, e.g. an allergy warning) and Share Box drinks keep their own lines.
function splitNotes(item) {
  const notes  = item.note ? parseNoteLines(item.note, item.noteEn) : []
  const beside = item.isShareBox ? [] : notes.filter(n => /[\u3400-\u9fff]/.test(n.zh))
  const en     = beside.filter(n => n.en !== n.zh).map(n => n.en)
  return {
    zhTag: beside.length ? ` (${beside.map(n => n.zh).join(', ')})` : '',
    enTag: en.length ? ` (${en.join(', ')})` : '',
    own:   notes.filter(n => !beside.includes(n)),
  }
}

// Banquet/offer breakdowns on paper: drop the English lines (small Chinese
// lines marked `zh` are kept), and pull any section header onto the same line
// as its first dish ("主菜:" + "  咕噜鸡" -> "主菜: 咕噜鸡"). Divider rules are kept.
function compactDetails(details) {
  const out = []
  details.forEach(d => {
    if (!d.rule && !d.big && !d.zh) return
    const prev = out[out.length - 1]
    if (prev?.header && !prev.rest && !d.header && !d.rule) prev.rest = ` ${d.text.trim()}`
    else out.push({ ...d })
  })
  return out
}

// Returns a structured array of line objects for rich rendering in ReceiptPreview.
// type: 'sep-heavy' | 'sep-light' | 'blank' | 'center' | 'zh' | 'en' | 'note' | 'subtotal' | 'total' | 'footer'
export function buildReceiptLines({ items: rawItems, total, tableNumber, discount, deliveryFee, orderMode, deliveryInfo, phone, customerName, timestamp }) {
  const items = swapsToLines(rawItems)
  const ts = timestamp ? new Date(timestamp) : new Date()
  const dateStr = ts.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit' })
  const timeStr = ts.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  const isDelivery = orderMode === 'delivery'

  const lines = []

  lines.push({ type: 'sep-heavy' })
  // Order type banner — at the very top, bilingual (no restaurant name)
  lines.push({ type: 'order-type', text: `${isDelivery ? '🛵 外送' : '🛍 自取'} ${etaTime(ts, isDelivery)}`, isDelivery })
  lines.push({ type: 'center', text: `${dateStr} ${timeStr}` })
  if (tableNumber) lines.push({ type: 'center', text: `Table: ${tableNumber}` })

  if (isDelivery && deliveryInfo) {
    if (deliveryInfo.customerName) lines.push({ type: 'center', text: deliveryInfo.customerName })
    if (deliveryInfo.address)      lines.push({ type: 'center', text: deliveryInfo.address })
  } else if (customerName) {
    lines.push({ type: 'center', text: customerName })
  }
  if (phone) lines.push({ type: 'center', text: `Tel: ${phone}` })
  lines.push({ type: 'sep-heavy' })

  items.forEach(item => {
    const price  = formatPrice((item.price + (item.notePrice || 0)) * item.quantity)
    const zhName = item.nameZh || item.nameEn
    const qty    = item.peopleQty ?? item.quantity   // set-menus show "×people"
    // Banquets + special offer: English name line (with price) kept, but the breakdown
    // is Chinese only, compacted (see compactDetails). To bring the English breakdown
    // back, comment out the line below and uncomment the one after it.
    const zhOnly = item.isOfferItem
    // const zhOnly = false
    const { zhTag, enTag, own } = splitNotes(item)
    const plus = item.isOfferExtra ? '+' : ''   // special-offer add-ons (duck, soups)
    lines.push({ type: 'zh', text: `${zhName}${zhTag}`, quantity: qty, qtyLabel: `${plus}${item.qtyLabel ?? `${qty}×`}` })
    lines.push({ type: 'en', text: `${plus}${qty}× ${item.nameEn}${enTag}`, price })
    if (Array.isArray(item.details)) {
      const isBlock = item.details.length > 2   // multi-line breakdown vs single zh/en pair
      ;(zhOnly ? compactDetails(item.details) : item.details).forEach(d => {
        if (d.rule) { lines.push({ type: 'detail-rule' }); return }
        lines.push({ type: 'detail', text: d.text, rest: d.rest, big: d.big, block: isBlock, header: d.header })
      })
    }
    // Notes that didn't go beside the dish: Share Box drinks small, typed English big
    own.forEach(({ prefix, zh, en }) => {
      lines.push(item.isShareBox ? { type: 'note-en', text: `${prefix} ${en}` } : { type: 'note-zh', text: `${prefix} ${zh}` })
    })
  })

  lines.push({ type: 'sep-light' })

  const hasExtras = (discount && discount > 0) || (deliveryFee && deliveryFee > 0)
  if (hasExtras) {
    const subtotal = items.reduce((s, i) => s + (i.price + (i.notePrice || 0)) * i.quantity, 0)
    lines.push({ type: 'subtotal', label: 'Subtotal', price: formatPrice(subtotal) })
    if (deliveryFee && deliveryFee > 0)
      lines.push({ type: 'subtotal', label: 'Delivery', price: formatPrice(deliveryFee) })
    if (discount && discount > 0)
      lines.push({ type: 'subtotal', label: 'Discount', price: `-${formatPrice(discount)}` })
  }

  lines.push({ type: 'total', price: formatPrice(total) })

  return lines
}

// Plain-text fallback
export function buildReceiptText({ items, total, tableNumber, discount, deliveryFee, orderMode, deliveryInfo, timestamp }) {
  return buildReceiptLines({ items, total, tableNumber, discount, deliveryFee, orderMode, deliveryInfo, timestamp })
    .map(l => {
      switch (l.type) {
        case 'sep-heavy':   return '='.repeat(LINE_WIDTH)
        case 'sep-light':   return '-'.repeat(LINE_WIDTH)
        case 'blank':       return ''
        case 'center':      return center(l.text, LINE_WIDTH)
        case 'order-type':  return center(l.text, LINE_WIDTH)
        case 'eta':         return center(l.text, LINE_WIDTH)
        case 'zh':          return `${l.quantity}× ${l.text}`
        case 'en':          return l.price
                              ? pad(`  ${l.text}`, LINE_WIDTH - l.price.length) + l.price
                              : `  ${l.text}`
        case 'detail-rule': return '-'.repeat(LINE_WIDTH)
        case 'detail':      return `  ${l.text}`
        case 'note':
        case 'note-zh':     return `  ${l.text}`
        case 'note-en':     return `    ${l.text}`
        case 'subtotal':    return pad(l.label + ':', LINE_WIDTH - l.price.length) + l.price
        case 'total':       return pad('TOTAL:', LINE_WIDTH - l.price.length) + l.price
        case 'footer':      return center(l.text, LINE_WIDTH)
        default:            return ''
      }
    })
    .join('\n')
}

// ESC/POS command buffer for the Raspberry Pi — always bilingual
export function buildEscposReceipt({ items: rawItems, total, tableNumber, discount, deliveryFee, orderId, timestamp }) {
  const items = swapsToLines(rawItems)
  const CMD_INIT         = Buffer.from([0x1b, 0x40])
  const CMD_CENTER       = Buffer.from([0x1b, 0x61, 0x01])
  const CMD_LEFT         = Buffer.from([0x1b, 0x61, 0x00])
  const CMD_DOUBLE       = Buffer.from([0x1b, 0x21, 0x30])
  const CMD_NORMAL       = Buffer.from([0x1b, 0x21, 0x00])
  const CMD_BOLD_ON      = Buffer.from([0x1b, 0x45, 0x01])
  const CMD_BOLD_OFF     = Buffer.from([0x1b, 0x45, 0x00])
  const CMD_ULINE_ON     = Buffer.from([0x1b, 0x2d, 0x01])
  const CMD_ULINE_OFF    = Buffer.from([0x1b, 0x2d, 0x00])
  const CMD_CUT          = Buffer.from([0x1d, 0x56, 0x41, 0x00])

  const enc = s => Buffer.from(s, 'utf8')
  const lf  = (n = 1) => Buffer.alloc(n, 0x0a)

  const ts = timestamp ? new Date(timestamp) : new Date()
  const dateStr = ts.toLocaleDateString('en-GB')
  const timeStr = ts.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

  const chunks = []

  chunks.push(CMD_INIT, CMD_CENTER)
  chunks.push(CMD_BOLD_ON, CMD_DOUBLE, enc(RESTAURANT_NAME + '\n'), CMD_NORMAL, CMD_BOLD_OFF)
  chunks.push(enc(`${dateStr}  ${timeStr}\n`))
  if (tableNumber) chunks.push(enc(`Table: ${tableNumber}\n`))
  chunks.push(enc('================================\n\n'))
  chunks.push(CMD_LEFT)

  items.forEach(item => {
    const price  = formatPrice((item.price + (item.notePrice || 0)) * item.quantity)
    const zhName = item.nameZh || item.nameEn
    const qty    = item.peopleQty ?? item.quantity   // set-menus show "x people"
    // Chinese name — double height, price on same line
    chunks.push(CMD_DOUBLE)
    chunks.push(enc(pad(zhName.slice(0, 10), 10) + '  ' + price + '\n'))
    chunks.push(CMD_NORMAL)
    // English name + qty — normal size, indented
    chunks.push(enc(`  ${item.nameEn}  x${qty}\n`))
    if (Array.isArray(item.details)) {
      const isBlock = item.details.length > 2
      let prevBig = null
      item.details.forEach((d, di) => {
        if (d.rule) { chunks.push(enc('-'.repeat(LINE_WIDTH) + '\n')); return }
        if (prevBig === true && !d.big && isBlock) chunks.push(lf(1))   // gap between zh/en blocks
        if (d.header && d.big && di > 0 && prevBig === !!d.big) chunks.push(lf(1)) // gap before a big group header (English stays compact)
        const u = d.header
        if (d.big) chunks.push(CMD_DOUBLE, ...(u ? [CMD_ULINE_ON] : []), enc(`${d.text}\n`), ...(u ? [CMD_ULINE_OFF] : []), CMD_NORMAL)
        else       chunks.push(...(u ? [CMD_ULINE_ON] : []), enc(`  ${d.text}\n`), ...(u ? [CMD_ULINE_OFF] : []))
        prevBig = !!d.big
      })
    }
    if (item.note) {
      chunks.push(CMD_DOUBLE)
      parseNoteLines(item.note).forEach(({ prefix, zh }) =>
        chunks.push(enc(`${prefix} ${zh}\n`))
      )
      chunks.push(CMD_NORMAL)
    }
    chunks.push(lf(1))
  })

  chunks.push(enc('--------------------------------\n'))

  if ((discount && Number(discount) > 0) || (deliveryFee && Number(deliveryFee) > 0)) {
    const subtotal = items.reduce((s, i) => s + (i.price + (i.notePrice || 0)) * i.quantity, 0)
    chunks.push(enc(pad('Subtotal:', LINE_WIDTH - formatPrice(subtotal).length) + formatPrice(subtotal) + '\n'))
    if (deliveryFee && Number(deliveryFee) > 0) {
      const del = formatPrice(deliveryFee)
      chunks.push(enc(pad('Delivery:', LINE_WIDTH - del.length) + del + '\n'))
    }
    if (discount && Number(discount) > 0) {
      const disc = `-${formatPrice(discount)}`
      chunks.push(enc(pad('Discount:', LINE_WIDTH - disc.length) + disc + '\n'))
    }
  }

  chunks.push(CMD_BOLD_ON, CMD_DOUBLE)
  const totalStr = formatPrice(total)
  chunks.push(enc(pad('TOTAL:', 14) + totalStr + '\n'))
  chunks.push(CMD_NORMAL, CMD_BOLD_OFF)

  chunks.push(enc('================================\n'))
  chunks.push(CMD_CENTER, enc('** Thank you / 谢谢惠顾 **\n'))
  chunks.push(enc('================================\n'))
  chunks.push(lf(4), CMD_CUT)

  return Buffer.concat(chunks)
}
