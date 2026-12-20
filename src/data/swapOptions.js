// Options for dishes that need one picked before they can be ordered, so a swap
// to (or from) one of them names the exact dish: "Curry Chicken", "Plum Duck",
// "Half Duck", "Diet Coke". Each option: { id, label: {zh, en}, zh, en, extra }.
// zh/en are the full names that go in the swap; `extra` is any surcharge.
import { HOUSE_DISH_SAUCES, sauceDishName } from './houseDishes.js'
import { PORTIONS } from '../components/DuckPortionModal.jsx'
import { CAN_DRINKS, BOTTLE_DRINKS } from '../components/DrinkPickerModal.jsx'

const stripParen = s => (s || '').replace(/\s*\(.*\)\s*/, '').trim()
const DRINK_ZH = { coke: '可乐', diet: '健怡可乐', fanta: '芬达' }

export function swapOptionsFor(item) {
  if (item.choices?.length) {
    return item.choices.map(c => ({
      id: c.id, label: { zh: c.zh, en: c.en }, zh: c.nameZh, en: c.nameEn,
    }))
  }
  if (item.isHouseDish) {
    // Same naming as an ordered house dish (buildHouseDishItem)
    const dishEn = item.nameEn.replace(/^Fried /, '')
    return HOUSE_DISH_SAUCES.map(s => {
      const name = sauceDishName(s.id, dishEn, item.nameZh)
      return { id: s.id, label: { zh: s.zh, en: s.en }, zh: name.zh, en: name.en, extra: s.extra || 0 }
    })
  }
  if (item.isDuck) {
    const baseEn = stripParen(item.nameEn)
    return PORTIONS.map(p => ({
      id: p.id, label: { zh: p.zh, en: p.en }, zh: p.ticketZh, en: `${baseEn} (${p.en})`,
    }))
  }
  if (item.isDrink) {
    const list = /bottle/i.test(item.nameEn) ? BOTTLE_DRINKS : CAN_DRINKS
    const kind = /bottle/i.test(item.nameEn) ? '瓶装' : '罐装'
    return list.map(d => ({
      id: d.id, label: { zh: DRINK_ZH[d.id] || d.nameEn, en: d.nameEn },
      zh: `${DRINK_ZH[d.id] || d.nameEn} (${kind})`, en: `${d.nameEn} (${kind === '瓶装' ? 'Bottle' : 'Can'})`,
    }))
  }
  return null
}
