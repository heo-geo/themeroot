import { describe, expect, it } from 'vitest'
import {
  GIFT_PROPERTY,
  giftActions,
  qualifyingTotal,
  type GiftCart,
  type GiftLine,
} from './gift'

const line = (
  key: string,
  price: number,
  tierId?: string,
  finalPrice = price,
  quantity = 1
): GiftLine => ({
  key,
  variant_id: 1,
  quantity,
  properties: tierId ? { [GIFT_PROPERTY]: tierId } : {},
  original_line_price: price,
  final_line_price: finalPrice,
})

const cart = (items: GiftLine[]): GiftCart => ({
  token: 'token',
  items,
  original_total_price: items.reduce((s, i) => s + i.original_line_price, 0),
  total_price: items.reduce((s, i) => s + i.final_line_price, 0),
})

describe('qualifyingTotal', () => {
  it('leaves gift lines out of the total', () => {
    const c = cart([line('a', 16000), line('g', 4000, 'tier-1')])
    expect(qualifyingTotal(c, 'total')).toBe(16000)
  })

  it('uses the original price when based on the total before discounts', () => {
    const c = cart([
      line('a', 16000, undefined, 12000),
      line('g', 4000, 't', 0),
    ])
    expect(qualifyingTotal(c, 'original')).toBe(16000)
    expect(qualifyingTotal(c, 'total')).toBe(12000)
  })

  it('never goes below zero', () => {
    const c = { ...cart([line('g', 4000, 't')]), total_price: 0 }
    expect(qualifyingTotal(c, 'total')).toBe(0)
  })
})

describe('giftActions', () => {
  const tiers = [
    { id: 'ship', variantId: 1, reached: true },
    { id: 'gift', variantId: 2, reached: true },
  ]

  it('adds the first reached gift that is not in the cart', () => {
    const actions = giftActions(cart([line('a', 1)]), tiers, new Set())
    expect(actions.add?.id).toBe('ship')
    expect(actions.remove).toBeUndefined()
  })

  it('skips gifts already in the cart or declined', () => {
    const c = cart([line('a', 1), line('g', 1, 'ship')])
    expect(giftActions(c, tiers, new Set()).add?.id).toBe('gift')
    expect(giftActions(c, tiers, new Set(['gift'])).add).toBeUndefined()
  })

  it('removes a gift whose tier is no longer reached before adding', () => {
    const c = cart([line('a', 1), line('g', 1, 'ship')])
    const lowered = [
      { id: 'ship', variantId: 1, reached: false },
      { id: 'gift', variantId: 2, reached: true },
    ]
    const actions = giftActions(c, lowered, new Set())
    expect(actions.remove?.key).toBe('g')
    expect(actions.add).toBeUndefined()
  })

  it('trims a gift line back to one before adding more', () => {
    const c = cart([line('a', 1), line('g', 2, 'ship', 2, 2)])
    const actions = giftActions(c, tiers, new Set())
    expect(actions.trim?.key).toBe('g')
    expect(actions.add).toBeUndefined()
  })

  it('removes a gift whose tier block was deleted', () => {
    const c = cart([line('a', 1), line('g', 1, 'gone')])
    expect(giftActions(c, tiers, new Set()).remove?.key).toBe('g')
  })
})
