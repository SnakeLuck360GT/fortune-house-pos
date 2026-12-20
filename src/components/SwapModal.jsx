import { useState, useMemo, useRef } from 'react'
import { useMenu } from '../hooks/useMenu.js'
import { makeSwapNote, parseSwap, swapToEn, rememberSwapName } from '../data/noteOptions.js'
import { translateNoteOnline, isChinese } from '../utils/noteTranslator.js'
import { swapOptionsFor } from '../data/swapOptions.js'

// "Swap [ ] for [ ]" — pick two dishes from the menu. Tapping a dish fills the
// highlighted box, then moves on to the next one. "Add Swap" adds it to the note
// and clears the boxes for another; several swaps can go on one note. Each swap
// can carry a charge. If a dish isn't on the menu, whatever is typed in the
// search box can be used instead (translated to Chinese for the kitchen).
const clean = s => String(s || '').replace(/[,，→+£]/g, ' ').replace(/\s+/g, ' ').trim()
const QUICK_CHARGES = [0.5, 1, 1.5, 2]

export default function SwapModal({ isZh, swaps, onAdd, onRemove, onClose }) {
  const { menu } = useMenu()
  const [from, setFrom]     = useState(null)   // { zh, en, translating? }
  const [to, setTo]         = useState(null)
  const [active, setActive] = useState('from')
  const [query, setQuery]   = useState('')
  const [cat, setCat]       = useState(null)
  const [charging, setCharging] = useState(false)
  const [charge, setCharge]     = useState('')
  const [optionsOf, setOptionsOf] = useState(null)   // { item, opts } while picking a dish's option
  const listRef = useRef(null)

  // Set menus and banquets aren't something you swap in
  const cats = useMemo(() =>
    menu
      .map(c => ({ ...c, items: c.items.filter(i => !i.isOffer && !i.isBanquet) }))
      .filter(c => c.items.length > 0),
    [menu]
  )

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    const all = cats.flatMap(c => c.items)
    if (q) return all.filter(i => i.nameEn.toLowerCase().includes(q) || (i.nameZh || '').includes(query.trim()))
    if (cat) return cats.find(c => c.category === cat)?.items ?? []
    return all
  }, [cats, query, cat])

  const setSlot = (key, val) => (key === 'from' ? setFrom : setTo)(val)

  function pick(choice) {
    const key = active
    setSlot(key, choice)
    if (key === 'from' && !to) setActive('to')
    if (key === 'to' && !from) setActive('from')
    setQuery('')
    listRef.current?.scrollTo?.(0, 0)
    return key
  }

  // A dish with options (sauce, flavour, portion, drink) asks which one first
  function pickItem(item) {
    const opts = swapOptionsFor(item)
    if (opts) { setOptionsOf({ item, opts }); return }
    pick({ zh: clean(item.nameZh || item.nameEn), en: item.nameEn })
  }

  function pickOption(o) {
    const zh = clean(o.zh)
    rememberSwapName(zh, o.en)   // so the English line names the exact option
    const key = pick({ zh, en: o.en })
    // Swapping *to* a dish with a surcharge (e.g. Cashew +£2): suggest charging it
    if (key === 'to' && o.extra > 0 && !charging) { setCharging(true); setCharge(String(o.extra)) }
    setOptionsOf(null)
  }

  // Typed dish: use it straight away, then swap in the Chinese when it arrives
  function pickTyped(text) {
    if (isChinese(text)) { pick({ zh: text, en: text }); return }
    const key = pick({ zh: text, en: text, translating: true })
    translateNoteOnline(text).then(zh => {
      const zhClean = clean(zh)
      const done = zhClean ? { zh: zhClean, en: text } : { zh: text, en: text }
      if (zhClean) rememberSwapName(zhClean, text)
      ;(key === 'from' ? setFrom : setTo)(cur => (cur?.translating && cur.en === text ? done : cur))
    }).catch(() => {
      ;(key === 'from' ? setFrom : setTo)(cur => (cur?.translating && cur.en === text ? { zh: text, en: text } : cur))
    })
  }

  const typed = clean(query)
  const chargeNum = charging ? Math.max(0, parseFloat(charge) || 0) : 0
  const ready = from && to && !from.translating && !to.translating

  function addCurrent() {
    if (!ready) return false
    onAdd(makeSwapNote(from.zh, to.zh, chargeNum))
    return true
  }

  function handleAdd() {
    if (!addCurrent()) return
    setFrom(null)
    setTo(null)
    setActive('from')
    setCharging(false)
    setCharge('')
  }

  function handleDone() {
    addCurrent()   // a swap that's filled in but not added yet still counts
    onClose()
  }

  const slot = (key, label, value) => (
    <button
      type="button"
      className={`swap-slot${active === key ? ' swap-slot--active' : ''}${value ? ' swap-slot--set' : ''}`}
      onClick={() => setActive(key)}
    >
      <span className="swap-slot__label">{label}</span>
      {value ? (
        <>
          <span className="swap-slot__zh">{value.translating ? value.en : value.zh}</span>
          {value.translating
            ? <span className="swap-slot__en">{isZh ? '翻译中…' : 'Translating…'}</span>
            : value.en !== value.zh && <span className="swap-slot__en">{value.en}</span>}
        </>
      ) : (
        <span className="swap-slot__empty">{isZh ? '点选菜品' : 'Tap a dish'}</span>
      )}
    </button>
  )

  return (
    <div className="overlay overlay--top" onClick={onClose}>
      <div className="modal swap-modal" onClick={e => e.stopPropagation()}>
        <h2 style={{ marginBottom: 12 }}>{isZh ? '换菜 Swap' : 'Swap 换菜'}</h2>

        {swaps.length > 0 && (
          <div className="swap-added">
            {swaps.map((sw, i) => {
              const p = parseSwap(sw)
              return (
                <div key={`${sw}-${i}`} className="note-swap__chip">
                  <span className="note-swap__chip-text">
                    <span className="note-swap__chip-zh">
                      {p.from} → {p.to}
                      {p.price > 0 && <span className="note-swap__chip-price"> +£{p.price.toFixed(2)}</span>}
                    </span>
                    <span className="note-swap__chip-en">{swapToEn(sw)}</span>
                  </span>
                  <button type="button" className="note-swap__remove" aria-label="Remove swap" onClick={() => onRemove(i)}>×</button>
                </div>
              )
            })}
          </div>
        )}

        <div className="swap-slots">
          {slot('from', isZh ? '换掉 Swap' : 'Swap 换掉', from)}
          <span className="swap-slots__arrow">→</span>
          {slot('to', isZh ? '换成 For' : 'For 换成', to)}
        </div>

        {/* Optional charge for this swap */}
        <div className="swap-charge">
          <button
            type="button"
            className={`swap-charge__toggle${charging ? ' swap-charge__toggle--on' : ''}`}
            onClick={() => setCharging(c => !c)}
          >
            {charging
              ? (isZh ? '✓ 加收费用' : '✓ Charging')
              : (isZh ? '＋ £ 加收费用' : '＋ £ Charge for swap')}
          </button>
          {charging && (
            <>
              {QUICK_CHARGES.map(v => (
                <button
                  key={v}
                  type="button"
                  className={`swap-charge__quick${chargeNum === v ? ' swap-charge__quick--on' : ''}`}
                  onClick={() => setCharge(String(v))}
                >
                  £{v.toFixed(2)}
                </button>
              ))}
              <label className="swap-charge__input">
                <span>£</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.50"
                  value={charge}
                  onChange={e => setCharge(e.target.value)}
                  placeholder="0.00"
                  aria-label="Swap charge"
                />
              </label>
            </>
          )}
        </div>

        {!optionsOf && <input
          type="search"
          className="swap-search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder={isZh ? '搜索菜品…' : 'Search dishes…'}
          autoComplete="off"
          autoCorrect="off"
        />}

        {!optionsOf && !query.trim() && (
          <div className="swap-cats">
            <button type="button" className={`mobile-cat-chip${!cat ? ' mobile-cat-chip--active' : ''}`} onClick={() => setCat(null)}>
              {isZh ? '全部' : 'All'}
            </button>
            {cats.map(c => (
              <button
                key={c.category}
                type="button"
                className={`mobile-cat-chip${cat === c.category ? ' mobile-cat-chip--active' : ''}`}
                onClick={() => setCat(c.category)}
              >
                {isZh ? c.categoryZh : c.category}
              </button>
            ))}
          </div>
        )}

        {optionsOf ? (
          <div className="swap-list" ref={listRef}>
            <div className="swap-options__head">
              <button type="button" className="swap-options__back" onClick={() => setOptionsOf(null)}>
                ‹ {isZh ? '返回' : 'Back'}
              </button>
              <span className="swap-options__title">
                {isZh ? `选择 ${optionsOf.item.nameZh}` : `Which ${optionsOf.item.nameEn}?`}
              </span>
            </div>
            {optionsOf.opts.map(o => (
              <button key={o.id} type="button" className="swap-item" onClick={() => pickOption(o)}>
                <span className="swap-item__zh">{isZh ? o.label.zh : o.label.en}</span>
                <span className="swap-item__en">{isZh ? o.en : o.zh}</span>
                {o.extra > 0 && <span className="swap-item__extra">+£{o.extra.toFixed(2)}</span>}
              </button>
            ))}
          </div>
        ) : (
        <div className="swap-list" ref={listRef}>
          {typed && (
            <button type="button" className="swap-item swap-item--typed" onClick={() => pickTyped(typed)}>
              <span className="swap-item__zh">✎ {isZh ? `使用 “${typed}”` : `Use “${typed}”`}</span>
              <span className="swap-item__en">{isZh ? '不在菜单上（自动翻译成中文）' : 'Not on the menu (translated to Chinese)'}</span>
            </button>
          )}
          {shown.map(item => {
            const zh = clean(item.nameZh || item.nameEn)
            const chosen = (active === 'from' ? from : to)?.zh === zh
            return (
              <button
                key={item.id}
                type="button"
                className={`swap-item${chosen ? ' swap-item--selected' : ''}`}
                onClick={() => pickItem(item)}
              >
                <span className="swap-item__zh">{isZh ? item.nameZh || item.nameEn : item.nameEn}</span>
                <span className="swap-item__en">{isZh ? item.nameEn : item.nameZh}</span>
                {swapOptionsFor(item) && <span className="swap-item__more">{isZh ? '选项 ▸' : 'Options ▸'}</span>}
              </button>
            )
          })}
          {!typed && shown.length === 0 && (
            <div style={{ color: 'var(--text-muted)', padding: 12 }}>{isZh ? '没有菜品' : 'No dishes'}</div>
          )}
        </div>
        )}

        <div className="modal-btns" style={{ marginTop: 16 }}>
          <button
            className="modal-btn modal-btn--confirm"
            style={{ background: 'var(--accent-gold)', color: '#1a1a1a', opacity: ready ? 1 : 0.4 }}
            disabled={!ready}
            onClick={handleAdd}
          >
            {(from?.translating || to?.translating)
              ? (isZh ? '翻译中…' : 'Translating…')
              : (isZh ? '＋ 添加换菜' : '＋ Add Swap')}
            {ready && chargeNum > 0 ? ` +£${chargeNum.toFixed(2)}` : ''}
          </button>
          <button
            className="modal-btn modal-btn--confirm"
            style={{ background: 'var(--accent-green)' }}
            onClick={handleDone}
          >
            {isZh ? '完成' : 'Done'}{swaps.length + (ready ? 1 : 0) > 0 ? ` (${swaps.length + (ready ? 1 : 0)})` : ''}
          </button>
        </div>
      </div>
    </div>
  )
}
