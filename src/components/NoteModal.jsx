import { useState, useRef } from 'react'
import { useLanguage } from '../hooks/useLanguage.js'
import { getItemNotes, isSwapNote, parseSwap, swapToEn } from '../data/noteOptions.js'
import { formatPrice } from '../utils/receiptFormatter.js'
import SwapModal from './SwapModal.jsx'

function noteParts(note) {
  if (!note) return []
  return note.split(/[,，]\s*/).map(s => s.trim()).filter(Boolean)
}
function parseSelected(note, options) {
  const parts = noteParts(note)
  return options.filter(opt => parts.includes(opt.zh)).map(opt => opt.id)
}
// Anything in the note that isn't a known preset or a swap is the free-text custom note.
function parseCustom(note, options) {
  const preset = new Set(options.map(o => o.zh))
  return noteParts(note).filter(p => !preset.has(p) && !isSwapNote(p)).join(', ')
}
const parseSwaps = note => noteParts(note).filter(isSwapNote)
const swapsPrice = swaps => swaps.reduce((s, sw) => s + (parseSwap(sw)?.price || 0), 0)
const presetPrice = (ids, options) =>
  options.filter(o => ids.includes(o.id)).reduce((s, o) => s + (o.price || 0), 0)

function NoteButton({ opt, isSelected, isZh, onToggle }) {
  return (
    <button
      className={`sharebox-drink${isSelected ? ' sharebox-drink--selected' : ''}`}
      onClick={() => onToggle(opt.id)}
    >
      {isZh ? (
        <>
          <span className="sharebox-drink__zh">{opt.zh}</span>
          <span className="sharebox-drink__en">{opt.en}</span>
        </>
      ) : (
        <>
          <span className="sharebox-drink__zh" style={{ fontSize: 15 }}>{opt.en}</span>
          <span className="sharebox-drink__en">{opt.zh}</span>
        </>
      )}
      {opt.price > 0 && <span className="sharebox-drink__en" style={{ color: 'var(--accent-gold)' }}>+{formatPrice(opt.price)}</span>}
    </button>
  )
}

export default function NoteModal({ item, currentNote, currentNotePrice, onConfirm, onCancel }) {
  const { lang, t } = useLanguage()
  const [{ specific, universal }] = useState(() => getItemNotes(item))
  const options = [...specific, ...universal]
  const [selected, setSelected]     = useState(() => parseSelected(currentNote, options))
  const [customText, setCustomText] = useState(() => parseCustom(currentNote, options))
  // The stored notePrice includes priced presets and paid swaps; the box shows only the custom part.
  const [customPrice, setCustomPrice] = useState(() => {
    const own = (currentNotePrice || 0) - presetPrice(parseSelected(currentNote, options), options) - swapsPrice(parseSwaps(currentNote))
    return own > 0 ? String(Math.round(own * 100) / 100) : ''
  })
  const [swaps, setSwaps]           = useState(() => parseSwaps(currentNote))
  const [swapOpen, setSwapOpen]     = useState(false)
  const [kbLang, setKbLang]         = useState('en')
  const inputRef = useRef(null)
  const isZh = lang === 'zh'

  const removeOpts = universal.filter(o => o.id.startsWith('no-'))
  const extraOpts  = universal.filter(o => o.id.startsWith('extra-'))
  const otherOpts  = universal.filter(o => !o.id.startsWith('no-') && !o.id.startsWith('extra-'))

  const groups = [
    { key: 'dish',   label: isZh ? '此菜品' : 'This dish', opts: specific },
    { key: 'remove', label: isZh ? '去除'   : 'Remove',    opts: removeOpts },
    { key: 'extra',  label: isZh ? '加量'   : 'Extra',     opts: extraOpts },
    { key: 'other',  label: isZh ? '其他'   : 'Other',     opts: otherOpts },
  ].filter(g => g.opts.length > 0)

  // Start with "This dish" open, plus any group that already has a selected note
  const [openGroups, setOpenGroups] = useState(() => ({
    dish:   true,
    remove: removeOpts.some(o => selected.includes(o.id)),
    extra:  extraOpts.some(o => selected.includes(o.id)),
    other:  otherOpts.some(o => selected.includes(o.id)),
  }))

  function toggle(id) {
    setSelected(prev =>
      prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]
    )
  }

  function switchKb(l) {
    setKbLang(l)
    setTimeout(() => inputRef.current?.focus(), 0)
  }

  function handleConfirm() {
    const presetNote = options
      .filter(opt => selected.includes(opt.id))
      .map(opt => opt.zh)
      .join(', ')
    const custom = customText.trim()
    const note = [presetNote, ...swaps, custom].filter(Boolean).join(', ')
    const notePrice = presetPrice(selected, options) + swapsPrice(swaps) + Math.max(0, parseFloat(customPrice) || 0)
    onConfirm(note, notePrice)
  }

  const count = selected.length + swaps.length + (customText.trim() ? 1 : 0)

  return (
    <>
    <div className="overlay" onClick={onCancel}>
      <div className="modal note-modal" onClick={e => e.stopPropagation()}>
        <h2 style={{ marginBottom: 4 }}>
          {isZh ? '备注 Special Notes' : 'Special Notes 备注'}
        </h2>
        <p style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 16 }}>
          {isZh
            ? `已选 ${count} 项`
            : `${count} modifier${count !== 1 ? 's' : ''} selected`}
        </p>

        <div className="note-modal__scroll">
          {groups.map(g => {
            const selCount = g.opts.filter(o => selected.includes(o.id)).length
            const isOpen = !!openGroups[g.key]
            return (
              <div key={g.key} className="note-group">
                <button
                  type="button"
                  className="note-group__head"
                  onClick={() => setOpenGroups(o => ({ ...o, [g.key]: !o[g.key] }))}
                >
                  <span className="note-group__title">
                    {g.label}
                    {selCount > 0 && <span className="note-group__count">{selCount}</span>}
                  </span>
                  <span className={`note-group__chevron${isOpen ? ' note-group__chevron--open' : ''}`}>▸</span>
                </button>
                {isOpen && (
                  <div className="sharebox-drinks" style={{ marginBottom: 12 }}>
                    {g.opts.map(opt => (
                      <NoteButton key={opt.id} opt={opt} isSelected={selected.includes(opt.id)} isZh={isZh} onToggle={toggle} />
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* Swap one dish for another, picked from the menu */}
        <div className="note-swap">
          <button type="button" className="note-swap__btn" onClick={() => setSwapOpen(true)}>
            <span className="note-swap__icon">⇄</span>
            {isZh
              ? <span>换菜 <span className="note-swap__box" /> 换成 <span className="note-swap__box" /></span>
              : <span>Swap <span className="note-swap__box" /> for <span className="note-swap__box" /></span>}
          </button>
          {swaps.map((sw, i) => {
            const { from, to, price } = parseSwap(sw)
            return (
              <div key={`${sw}-${i}`} className="note-swap__chip">
                <span className="note-swap__chip-text">
                  <span className="note-swap__chip-zh">
                    {from} → {to}
                    {price > 0 && <span className="note-swap__chip-price"> +£{price.toFixed(2)}</span>}
                  </span>
                  <span className="note-swap__chip-en">{swapToEn(sw)}</span>
                </span>
                <button
                  type="button"
                  className="note-swap__remove"
                  aria-label="Remove swap"
                  onClick={() => setSwaps(list => list.filter((_, j) => j !== i))}
                >×</button>
              </div>
            )
          })}
        </div>

        {/* Custom free-text note with optional price */}
        <div className="note-modal__section-label" style={{ marginTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{isZh ? '自定义备注' : 'Custom note'}</span>
          <span className="note-kb">
            <button type="button" className={`note-kb__btn${kbLang === 'en' ? ' note-kb__btn--active' : ''}`} onClick={() => switchKb('en')}>EN</button>
            <button type="button" className={`note-kb__btn${kbLang === 'zh' ? ' note-kb__btn--active' : ''}`} onClick={() => switchKb('zh')}>中文</button>
          </span>
        </div>
        <div className="note-custom">
          <input
            ref={inputRef}
            className="note-custom__text"
            type="text"
            lang={kbLang === 'zh' ? 'zh-Hans' : 'en'}
            inputMode="text"
            value={customText}
            onChange={e => setCustomText(e.target.value)}
            placeholder={kbLang === 'zh' ? '输入备注…（中文键盘）' : 'Type a note… (English)'}
          />
          <div className="note-custom__price">
            <span className="note-custom__price-sign">£</span>
            <input
              type="number"
              min="0"
              step="0.50"
              value={customPrice}
              onChange={e => setCustomPrice(e.target.value)}
              placeholder="0.00"
              aria-label="Custom note price"
            />
          </div>
        </div>

        <div className="modal-btns" style={{ marginTop: 20 }}>
          <button className="modal-btn modal-btn--cancel" onClick={onCancel}>
            {t.no}
          </button>
          <button
            className="modal-btn modal-btn--confirm"
            style={{ background: 'var(--accent-green)' }}
            onClick={handleConfirm}
          >
            {isZh ? '确认备注' : 'Confirm Notes'}
          </button>
        </div>
      </div>
    </div>
    {swapOpen && (
      <SwapModal
        isZh={isZh}
        swaps={swaps}
        onAdd={sw => setSwaps(list => list.includes(sw) ? list : [...list, sw])}
        onRemove={i => setSwaps(list => list.filter((_, j) => j !== i))}
        onClose={() => setSwapOpen(false)}
      />
    )}
    </>
  )
}
