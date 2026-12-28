import { describe, expect, it } from 'vitest'
import { getDiscountBreakdown, getSubtotal } from './getDiscountBreakdown'

const cart = (lines: { original: number; discount: number }[]) => {
  const original = lines.reduce((sum, line) => sum + line.original, 0)
  const discount = lines.reduce((sum, line) => sum + line.discount, 0)
  return {
    original_total_price: original,
    items_subtotal_price: original - discount,
    total_price: original - discount,
    total_discount: discount,
    items: lines.map((line) => ({
      discounts: [{ amount: line.discount, title: 'Gift' }],
    })),
  }
}

describe('getDiscountBreakdown', () => {
  it('sums each discount title and skips zero allocations', () => {
    const c = cart([
      { original: 2800, discount: 2800 },
      { original: 8200, discount: 0 },
    ])
    expect(getDiscountBreakdown(c)).toEqual([{ title: 'Gift', amount: 2800 }])
  })
})

describe('getSubtotal', () => {
  it('starts from the pre-discount sum when line discounts are listed', () => {
    const c = cart([
      { original: 2800, discount: 2800 },
      { original: 8200, discount: 0 },
    ])
    const breakdown = getDiscountBreakdown(c)
    const listed = breakdown.reduce((sum, entry) => sum + entry.amount, 0)

    expect(getSubtotal(c, breakdown)).toBe(11000)
    expect(getSubtotal(c, breakdown) - listed).toBe(c.total_price)
  })

  it('is the items subtotal when nothing is discounted', () => {
    const c = cart([{ original: 8200, discount: 0 }])
    expect(getSubtotal(c, getDiscountBreakdown(c))).toBe(8200)
  })
})
