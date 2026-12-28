import { describe, expect, it } from 'vitest'
import { groupLines } from './lineGroups'
import type { CartItem } from '../api/types'

const line = (
  key: string,
  variantId: number,
  quantity: number,
  extra: Record<string, unknown> = {}
): CartItem =>
  // Only the fields grouping reads matter here.
  JSON.parse(
    JSON.stringify({
      key,
      variant_id: variantId,
      quantity,
      properties: {},
      line_price: quantity * 1000,
      original_line_price: quantity * 1000,
      final_line_price: quantity * 1000,
      total_discount: 0,
      discounts: [],
      ...extra,
    })
  )

describe('groupLines', () => {
  it('joins the lines Shopify split one product into', () => {
    const groups = groupLines([
      line('gift', 2, 1, { properties: { _tr_gift: 'tier' } }),
      line('a', 1, 4, { discounts: [{ title: 'Gift', amount: 0 }] }),
      line('b', 1, 1),
    ])
    expect(groups).toHaveLength(2)
    const hoodie = groups[1]
    expect(hoodie?.item.key).toBe('a')
    expect(hoodie?.item.quantity).toBe(5)
    expect(hoodie?.item.final_line_price).toBe(5000)
    expect(hoodie?.item.discounts).toEqual([{ title: 'Gift', amount: 0 }])
  })

  it('keeps lines with different properties or plans apart', () => {
    const groups = groupLines([
      line('a', 1, 1, { properties: { Engraving: 'A' } }),
      line('b', 1, 1, { properties: { Engraving: 'B' } }),
      line('c', 1, 1, {
        selling_plan_allocation: { selling_plan: { id: 9 } },
      }),
      line('d', 1, 1),
    ])
    expect(groups).toHaveLength(4)
    expect(new Set(groups.map((group) => group.id)).size).toBe(4)
  })

  it('keeps a key stable when Shopify re-keys the line', () => {
    const [before] = groupLines([line('old-key', 1, 2)])
    const [after] = groupLines([line('new-key', 1, 2)])
    expect(before?.id).toBe(after?.id)
  })
})
