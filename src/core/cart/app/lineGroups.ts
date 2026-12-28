import { lineIdentity } from '../api/lines'
import type { CartItem, CartItemDiscount } from '../api/types/cart-item'

export type LineGroup = {
  // lineIdentity(): the React key and what setLineQuantity() targets.
  id: string
  // The group's lines summed into one, in the first line's place.
  item: CartItem
}

const mergeDiscounts = (lines: CartItem[]): CartItemDiscount[] => {
  const totals = new Map<string, number>()
  for (const line of lines) {
    for (const { title, amount } of line.discounts) {
      totals.set(title, (totals.get(title) ?? 0) + amount)
    }
  }
  return [...totals].map(([title, amount]) => ({ title, amount }))
}

const sum = (lines: CartItem[], field: (line: CartItem) => number): number =>
  lines.reduce((total, line) => total + field(line), 0)

// Shopify splits one product into several lines when a discount covers only
// part of its quantity; the shopper sees and changes it as one.
export const groupLines = (items: CartItem[]): LineGroup[] => {
  const groups = new Map<string, CartItem[]>()
  for (const item of items) {
    const id = lineIdentity(item)
    groups.set(id, [...(groups.get(id) ?? []), item])
  }
  return [...groups].flatMap(([id, lines]) => {
    const [first] = lines
    if (!first) return []
    if (lines.length === 1) return [{ id, item: first }]
    return [
      {
        id,
        item: {
          ...first,
          quantity: sum(lines, (line) => line.quantity),
          line_price: sum(lines, (line) => line.line_price),
          original_line_price: sum(lines, (line) => line.original_line_price),
          final_line_price: sum(lines, (line) => line.final_line_price),
          total_discount: sum(lines, (line) => line.total_discount),
          discounts: mergeDiscounts(lines),
        },
      },
    ]
  })
}
