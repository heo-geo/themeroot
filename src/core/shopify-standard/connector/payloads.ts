import type {
  CartErrorPayload,
  CartSummary,
  ProductSelectResult,
} from '@shopify/standard-events'
import { CartApiError } from '../../cart/api/types'
import type { Cart, CartItem } from '../../cart/api/types'
import type { Variant } from '../../schemas/product'

// Pure mappings from the theme's AJAX data to standard event payloads. Kept
// free of the CDN library so Vitest can import them.

export type CartErrorCode = CartErrorPayload['code']

export type CartFailure =
  | { kind: 'refused'; message: string }
  | { kind: 'failed'; message: string; code: CartErrorCode }

type SelectedOption = { name: string; value: string }

type CartFields = Pick<
  Cart,
  'token' | 'item_count' | 'total_price' | 'currency' | 'discount_codes'
> & { items: Array<Pick<CartItem, 'key' | 'quantity' | 'final_line_price'>> }

const fractionDigits = (currency: string): number => {
  try {
    return (
      new Intl.NumberFormat('en', {
        style: 'currency',
        currency,
      }).resolvedOptions().maximumFractionDigits ?? 2
    )
  } catch {
    return 2
  }
}

// AJAX amounts are in hundredths of the currency unit for every currency.
export const toMoneyAmount = (cents: number, currency: string): string =>
  (cents / 100).toFixed(fractionDigits(currency))

export const toStandardCart = (cart: CartFields): CartSummary => ({
  id: `gid://shopify/Cart/${cart.token}`,
  totalQuantity: cart.item_count,
  cost: {
    totalAmount: {
      amount: toMoneyAmount(cart.total_price, cart.currency),
      currencyCode: cart.currency,
    },
  },
  lines: cart.items.map((item) => ({
    id: item.key,
    quantity: item.quantity,
    cost: {
      totalAmount: {
        amount: toMoneyAmount(item.final_line_price, cart.currency),
        currencyCode: cart.currency,
      },
    },
  })),
  discountCodes: (cart.discount_codes ?? []).map((discount) => ({
    code: discount.code,
    applicable:
      typeof discount.applicable === 'boolean' ? discount.applicable : true,
  })),
})

export const toStandardVariant = (
  variant: Pick<Variant, 'id' | 'title' | 'price' | 'available'>,
  selectedOptions: SelectedOption[],
  currency: string
): NonNullable<ProductSelectResult['variant']> => ({
  id: `gid://shopify/ProductVariant/${variant.id}`,
  title: variant.title,
  availableForSale: variant.available,
  price: {
    amount: toMoneyAmount(variant.price, currency),
    currencyCode: currency,
  },
  selectedOptions,
})

// The AJAX API answers a declined change (sold out, over the maximum) with
// 422; the spec reports that as userErrors on a resolved promise, not a
// failure.
export const classifyCartFailure = (error: unknown): CartFailure => {
  if (error instanceof CartApiError) {
    if (error.status === 422) {
      return { kind: 'refused', message: error.shopifyMessage }
    }
    return {
      kind: 'failed',
      message: error.shopifyMessage,
      code:
        error.status === 429 || error.status >= 500
          ? 'SERVICE_UNAVAILABLE'
          : 'INVALID',
    }
  }
  if (error instanceof TypeError) {
    return {
      kind: 'failed',
      message: error.message,
      code: 'SERVICE_UNAVAILABLE',
    }
  }
  return {
    kind: 'failed',
    message: error instanceof Error ? error.message : String(error),
    code: 'INVALID',
  }
}

export const idFromGid = (id: string | number): number | null => {
  const match = /(\d+)(?:\?.*)?$/.exec(String(id))
  return match?.[1] === undefined ? null : Number(match[1])
}

// updateCart's `attributes` is the complete set; the AJAX API merges, so
// attributes missing from the set are cleared with ''.
export const toAttributeUpdate = (
  next: Array<{ key: string; value: string }>,
  current: Record<string, string>
): Record<string, string> => ({
  ...Object.fromEntries(Object.keys(current).map((key) => [key, ''])),
  ...Object.fromEntries(next.map(({ key, value }) => [key, value])),
})
