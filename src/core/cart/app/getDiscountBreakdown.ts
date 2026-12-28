import type { Cart } from '../api/types'

export type DiscountBreakdownEntry = { title: string; amount: number }

type DiscountedCart = {
  items: { discounts: DiscountBreakdownEntry[] }[]
}

type SubtotalCart = Pick<
  Cart,
  'total_discount' | 'original_total_price' | 'items_subtotal_price'
>

// Line-item `discounts` are the only per-discount { amount, title } source;
// cart-level applications have no amount.
export const getDiscountBreakdown = (
  cart: DiscountedCart
): DiscountBreakdownEntry[] => {
  const totals = new Map<string, number>()

  for (const item of cart.items) {
    for (const discount of item.discounts) {
      if (discount.amount === 0) continue
      totals.set(
        discount.title,
        (totals.get(discount.title) ?? 0) + discount.amount
      )
    }
  }

  return [...totals.entries()].map(([title, amount]) => ({ title, amount }))
}

// items_subtotal_price already has line discounts taken off, so a subtotal
// listed above them starts from the pre-discount sum.
export const getSubtotal = (
  cart: SubtotalCart,
  breakdown: DiscountBreakdownEntry[]
): number =>
  cart.total_discount > 0 && breakdown.length > 0
    ? cart.original_total_price
    : cart.items_subtotal_price
