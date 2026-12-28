import type { Cart } from '../api/types'

// Shopify keeps a code it can't apply (applicable: false) and applies it
// later if the cart becomes eligible, e.g. once a minimum spend is reached.
export const isCodeRejected = (
  cart: Pick<Cart, 'discount_codes'>,
  code: string
): boolean => {
  const lower = code.toLowerCase()
  return (cart.discount_codes ?? []).some(
    (entry) => entry.code.toLowerCase() === lower && entry.applicable === false
  )
}
