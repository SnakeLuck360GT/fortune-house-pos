import { useState } from 'react'
import NoteModal from './NoteModal.jsx'
import { formatPrice } from '../utils/receiptFormatter.js'

const DRINKS = [
  { id: 'coke',  nameEn: 'Coca-Cola'    },
  { id: 'diet',  nameEn: 'Diet Coke'    },
  { id: 'fanta', nameEn: 'Fanta Orange' },
]

// The only swaps on the menu: the box's egg fried rice and curry sauce.
// Printed as a big Chinese line under the box, with a small English line.
const SWAPS = [
  { id: 'rice',  fromZh: '炒饭',   toZh: '白饭',   fromEn: 'Egg Fried Rice', toEn: 'Boiled Rice' },
  { id: 'sauce', fromZh: '咖喱汁', toZh: '古老汁', fromEn: 'Curry Sauce',    toEn: 'Sweet & Sour Sauce' },
]

// Tally of selections, allowing duplicates (e.g. 2x Coke). A note can be added
// here too, or later from the basket.
export default function ShareBoxModal({ item, onConfirm, onCancel }) {
  const [selected, setSelected] = useState([]) // array of drink IDs, can repeat
  const [swaps, setSwaps]         = useState([]) // SWAPS ids
  const [note, setNote]           = useState('')
  const [notePrice, setNotePrice] = useState(0)
  const [noteOpen, setNoteOpen]   = useState(false)

  function toggleDrink(drinkId) {
    // Allow selecting the same drink twice (e.g. 2x Coke)
    const count = selected.filter(id => id === drinkId).length
    if (selected.length < 2) {
      setSelected([...selected, drinkId])
    } else if (count > 0) {
      // Deselect one of this drink
      const idx = selected.lastIndexOf(drinkId)
      setSelected(selected.filter((_, i) => i !== idx))
    }
  }

  function countOf(id) {
    return selected.filter(s => s === id).length
  }

  const complete = selected.length === 2

  function handleConfirm() {
    if (!complete) return   // must pick exactly 2 drinks
    // Duplicates collapse into one entry, e.g. "2× Coca-Cola"
    const drinks = [...new Set(selected)].map(id => {
      const name = DRINKS.find(d => d.id === id)?.nameEn ?? id
      const n = countOf(id)
      return n > 1 ? `${n}× ${name}` : name
    })
    const chosen = SWAPS.filter(s => swaps.includes(s.id))
    const swapLines = chosen.flatMap(s => [
      { text: `SWAP ${s.fromZh} → ${s.toZh}`, big: true },
      { text: `Swap ${s.fromEn} → ${s.toEn}`, big: false },
    ])
    // Same drinks + swaps → same line, so identical boxes stack
    const key = [...[...selected].sort(), ...chosen.map(s => s.id)].join('-')
    onConfirm({ drinks, swapLines, key }, note, notePrice)
  }

  return (
    <div className="overlay" onClick={onCancel}>
      <div className="modal sharebox-modal" onClick={e => e.stopPropagation()}>
        <h2 style={{ marginBottom: 4 }}>分享套餐 Share Box</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 16 }}>
          Choose 2 soft drinks ({selected.length}/2 selected)
        </p>

        <div className="sharebox-drinks">
          {DRINKS.map(drink => {
            const count = countOf(drink.id)
            const maxed = selected.length >= 2 && count === 0
            return (
              <button
                key={drink.id}
                className={`sharebox-drink${count > 0 ? ' sharebox-drink--selected' : ''}${maxed ? ' sharebox-drink--disabled' : ''}`}
                onClick={() => !maxed && toggleDrink(drink.id)}
                disabled={maxed}
              >
                <span className="sharebox-drink__en">{drink.nameEn}</span>
                {count > 0 && (
                  <span className="sharebox-drink__count">×{count}</span>
                )}
              </button>
            )
          })}
        </div>

        <p style={{ color: 'var(--text-muted)', fontSize: 13, margin: '16px 0 8px' }}>
          Swaps (optional) 换
        </p>
        <div className="sharebox-drinks">
          {SWAPS.map(s => {
            const on = swaps.includes(s.id)
            return (
              <button
                key={s.id}
                type="button"
                className={`sharebox-drink${on ? ' sharebox-drink--selected' : ''}`}
                onClick={() => setSwaps(list => (on ? list.filter(x => x !== s.id) : [...list, s.id]))}
              >
                <span className="sharebox-drink__zh" style={{ fontSize: 15 }}>{s.fromZh} → {s.toZh}</span>
                <span className="sharebox-drink__en">{s.toEn} instead of {s.fromEn}</span>
                {on && <span className="sharebox-drink__count">✓</span>}
              </button>
            )
          })}
        </div>

        <button
          type="button"
          className={`so-note-btn${note ? ' so-note-btn--set' : ''}`}
          style={{ marginTop: 16, minHeight: 44 }}
          onClick={() => setNoteOpen(true)}
        >
          {note
            ? `${note}${notePrice > 0 ? ` · +${formatPrice(notePrice)}` : ''}`
            : '＋ Add note 添加备注'}
        </button>

        <div className="modal-btns" style={{ marginTop: 20 }}>
          <button className="modal-btn modal-btn--cancel" onClick={onCancel}>Cancel</button>
          <button
            className="modal-btn modal-btn--confirm"
            style={{ background: 'var(--accent-green)', ...(complete ? {} : { opacity: 0.4, cursor: 'not-allowed' }) }}
            onClick={handleConfirm}
            disabled={!complete}
          >
            {complete ? 'Add to Order' : `Pick ${2 - selected.length} more`}
          </button>
        </div>
      </div>
      {noteOpen && (
        <div onClick={e => e.stopPropagation()}>
          <NoteModal
            item={item}
            currentNote={note}
            currentNotePrice={notePrice}
            onConfirm={(n, p) => { setNote(n); setNotePrice(p || 0); setNoteOpen(false) }}
            onCancel={() => setNoteOpen(false)}
          />
        </div>
      )}
    </div>
  )
}
