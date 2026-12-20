import { getConfig, dishNotesFor, globalNotes, applyNames } from '../utils/menuConfig.js'
import { menu } from './menu.js'

// ─── Swaps ("Swap Chips for Egg Fried Rice") ────────────────────────────────
// Stored in the note as one Chinese part, "换薯条→蛋炒饭", so the kitchen reads
// it like any other note. A charged swap carries its price: "换薯条→蛋炒饭 +£1.50"
// (added to the line's notePrice by NoteModal). The English is found again from
// the menu names.
const SWAP_RE = /^换\s*(.+?)\s*→\s*(.+?)(?:\s*\+£(\d+(?:\.\d+)?))?$/
export function makeSwapNote(fromZh, toZh, price = 0) {
  const p = Math.round((Number(price) || 0) * 100) / 100
  return `换${fromZh}→${toZh}${p > 0 ? ` +£${p.toFixed(2)}` : ''}`
}
export function parseSwap(part) {
  const m = SWAP_RE.exec(String(part || '').trim())
  return m ? { from: m[1], to: m[2], price: m[3] ? Number(m[3]) : 0 } : null
}
export const isSwapNote = part => !!parseSwap(part)

// Set menus print a swap as its own line straight under the dish whose note it
// is on ("白饭" then "SWAP 白饭 → 脆面"), not in brackets. Returns the note
// without its swaps, plus one { zh, en } line per swap.
export function splitSwaps(note) {
  const parts = String(note || '').split(/[,，]\s*/).map(s => s.trim()).filter(Boolean)
  const names = dishZhToEn()
  return {
    rest:  parts.filter(p => !isSwapNote(p)).join(', '),
    swaps: parts.filter(isSwapNote).map(p => {
      const { from, to, price } = parseSwap(p)
      const charge = price > 0 ? ` (£${price.toFixed(2)})` : ''
      return {
        zh: `SWAP ${from} → ${to}${charge}`,
        en: `Swap ${names[from] || from} → ${names[to] || to}${charge}`,
      }
    }),
  }
}

// One set-menu dish as printed: its name (+ other notes in brackets), then its
// swap lines. Identical dishes collapse into "name ×n" with the lines kept once.
export function dishLines(name, note, lang) {
  const { rest, swaps } = splitSwaps(note)
  const tail = rest ? ` (${lang === 'en' ? translateNoteToEn(rest) : rest})` : ''
  return [`${name}${tail}`, ...swaps.map(s => s[lang])]
}
export function tallyLines(entries) {
  const order = [], counts = new Map()
  entries.forEach(lines => {
    const key = lines.join('\n')
    if (!counts.has(key)) order.push(lines)
    counts.set(key, (counts.get(key) || 0) + 1)
  })
  return order.flatMap(lines => {
    const n = counts.get(lines.join('\n'))
    return [n > 1 ? `${lines[0]} ×${n}` : lines[0], ...lines.slice(1)]
  })
}

// Per-person notes in set menus (Special Offer, Banquets) can carry a charge —
// a paid swap or the custom £ box. Added on top of the set price.
export const notesCharge = persons =>
  (persons || []).reduce((s, p) => s + (p?.notePrice || 0) + (p?.sideNotePrice || 0), 0)

// Dishes typed into the swap picker (not on the menu) are translated to Chinese
// for the kitchen; the English that was typed is remembered here for the receipt.
const SWAP_NAMES_KEY = 'pos_swap_names'
function typedSwapNames() {
  try { return JSON.parse(localStorage.getItem(SWAP_NAMES_KEY)) || {} } catch { return {} }
}
export function rememberSwapName(zh, en) {
  if (!zh || !en || zh === en) return
  try { localStorage.setItem(SWAP_NAMES_KEY, JSON.stringify({ ...typedSwapNames(), [zh]: en })) } catch { /* full */ }
}

// Chinese dish name → English, with any Menu Config renames applied
function dishZhToEn() {
  const cfg = getConfig()
  const map = {}
  menu.forEach(c => c.items.forEach(raw => {
    const item = applyNames(raw, cfg)
    if (item.nameZh && !map[item.nameZh]) map[item.nameZh] = item.nameEn
    if (raw.nameZh && !map[raw.nameZh]) map[raw.nameZh] = item.nameEn
  }))
  return { ...typedSwapNames(), ...map }   // menu names win
}

export function swapToEn(part) {
  const sw = parseSwap(part)
  if (!sw) return part
  const names = dishZhToEn()
  return `Swap ${names[sw.from] || sw.from} for ${names[sw.to] || sw.to}${sw.price > 0 ? ` +£${sw.price.toFixed(2)}` : ''}`
}

export const NOTE_OPTIONS = [
  { id: 'no-chilli',       zh: '不加辣',   en: 'No Chilli' },
  { id: 'no-garlic',       zh: '不加蒜',   en: 'No Garlic' },
  { id: 'no-onion',        zh: '不加洋葱', en: 'No Onions' },
  { id: 'no-spring-onion', zh: '不加葱',   en: 'No Spring Onion' },
  { id: 'no-vegetables',   zh: '不加蔬菜', en: 'No Vegetables' },
  { id: 'no-mushrooms',    zh: '不加蘑菇', en: 'No Mushrooms' },
  { id: 'no-sugar',        zh: '不加糖',   en: 'No Sugar' },
  { id: 'no-msg',          zh: '不加味精', en: 'No MSG' },
  { id: 'no-salt',         zh: '不加盐',   en: 'No Salt' },
  { id: 'no-egg',          zh: '免蛋',     en: 'No Egg' },
  { id: 'no-pork',         zh: '不加猪肉', en: 'No Pork' },
  { id: 'no-beansprout',   zh: '免芽菜',   en: 'No Beansprout' },
  { id: 'extra-cashew',    zh: '加腰果',   en: 'Extra Cashew Nut' },
  { id: 'less-salt',       zh: '少盐',     en: 'Less Salt' },
  { id: 'no-sauce',        zh: '不加酱',   en: 'No Sauce' },
  { id: 'add-sauce',       zh: '加酱',     en: 'Add Sauce' },
  { id: 'extra-sauce',     zh: '多加酱',   en: 'Extra Sauce' },
  { id: 'extra-spicy',     zh: '加辣',     en: 'Extra Spicy' },
  { id: 'extra-chilli',    zh: '多加辣椒', en: 'Extra Chilli' },
  { id: 'extra-mushrooms', zh: '多加蘑菇', en: 'Extra Mushrooms' },
  { id: 'extra-vegetables',zh: '多加蔬菜', en: 'Extra Vegetables' },
  { id: 'extra-rice',      zh: '多加饭',   en: 'Extra Rice' },
  { id: 'extra-noodles',   zh: '多加面',   en: 'Extra Noodles' },
  { id: 'extra-crispy',    zh: '加脆',     en: 'Extra Crispy' },
  { id: 'no-batter',       zh: '不上粉',   en: 'No Batter' },
  { id: 'dry',             zh: '干身不加汁', en: 'Dry (No Sauce)' },
  { id: 'well-done',       zh: '全熟',     en: 'Well Done' },
]

const BY_ID = Object.fromEntries(NOTE_OPTIONS.map(o => [o.id, o]))

// Chinese → English for built-in notes plus the ones added in Menu Config.
function zhToEn() {
  const cfg = getConfig()
  const custom = [...cfg.notes, ...Object.values(cfg.dishNotes).flat()]
  return Object.fromEntries([...NOTE_OPTIONS, ...custom].map(o => [o.zh, o.en]))
}

// Convert a comma-joined Chinese note (as stored by NoteModal) to English,
// keeping any custom free-text parts unchanged.
export function translateNoteToEn(note) {
  if (!note) return ''
  const map = zhToEn()
  return note.split(/[,，]\s*/).map(s => s.trim()).filter(Boolean)
    .map(s => map[s] || (isSwapNote(s) ? swapToEn(s) : s)).join(', ')
}

// Notes that are always shown regardless of dish
const UNIVERSAL_IDS = [
  'no-msg', 'no-salt', 'less-salt',
  'no-vegetables', 'no-onion', 'no-mushrooms', 'no-garlic', 'no-sugar', 'no-chilli',
  'no-beansprout', 'no-egg',
  'no-sauce', 'add-sauce',
  'extra-spicy', 'extra-chilli', 'extra-mushrooms', 'extra-vegetables', 'extra-sauce', 'extra-cashew',
  'well-done',
]

// Returns { specific: NoteOption[], universal: NoteOption[] } for a given menu item.
// specific = notes relevant to this dish's ingredients
// universal = always-applicable modifiers
export function getItemNotes(item) {
  // Original names, so renaming a dish in Menu Config doesn't change its notes
  const name = ((item?.baseNameEn ?? item?.nameEn ?? '') + ' ' + (item?.baseNameZh ?? item?.nameZh ?? '')).toLowerCase()

  const specificIds = []

  if (/chilli|spicy|\bhot &|szechuan|sichuan|thai|singapore|freaking|salt.{0,3}pepper|椒盐/.test(name))
    specificIds.push('no-chilli')
  if (/garlic/.test(name))
    specificIds.push('no-garlic')
  if (/spring onion/.test(name))
    specificIds.push('no-spring-onion')
  if (/\bonion\b/.test(name) && !/spring onion/.test(name))
    specificIds.push('no-onion')
  if (/\begg\b|foo yung|young chow|fried rice/.test(name))
    specificIds.push('no-egg')
  if (/\bpork\b|char sui|wonton|sui mai|spare rib/.test(name))
    specificIds.push('no-pork')
  if (/fried rice|boiled rice|\brice\b/.test(name))
    specificIds.push('extra-rice')
  if (/noodle|chow mein|vermicelli|udon/.test(name))
    specificIds.push('extra-noodles')
  if (/crispy|deep.fried|salt.{0,3}pepper/.test(name))
    specificIds.push('extra-crispy')
  // Battered dishes: "in Batter", 脆炸, and OK sauce (always battered); `batter` flags the rest
  if (item?.batter || /batter|脆炸|\bok\b/.test(name))
    specificIds.push('no-batter')
  if (/bbq骨/.test(name))   // BBQ ribs (not Char Sui "BBQ Pork")
    specificIds.push('dry')

  // Notes added in Menu Config: this dish's own go with the dish-specific ones,
  // the all-dishes extras join the universal list (shown under "Other").
  const cfg = getConfig()
  const specific = [...specificIds.map(id => BY_ID[id]).filter(Boolean), ...dishNotesFor(item, cfg)]
  const universal = [
    ...UNIVERSAL_IDS.filter(id => !specificIds.includes(id)).map(id => BY_ID[id]),
    ...globalNotes(cfg),
  ]

  return { specific, universal }
}
