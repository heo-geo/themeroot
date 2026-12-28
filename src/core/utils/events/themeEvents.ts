import { themeConfig } from '../../themeConfig'
import type { Cart } from '../../cart/api/types'
import type { Variant } from '../../schemas/product'

const { cartMutation, productSelect } = themeConfig.themeEvents

export type CartEventContext = 'product' | 'cart' | 'dialog'

// 'standard-action': a Shopify.actions.updateCart call, which Shopify already
// announces as standard events. 'external': a resync after a change the theme
// didn't make.
export type CartMutationSource = 'theme' | 'standard-action' | 'external'

export type CartMutation =
  | {
      kind: 'lines'
      action: 'add'
      context: CartEventContext
      lines: Array<{ variantId: number; quantity: number }>
    }
  | {
      kind: 'lines'
      action: 'update' | 'remove'
      context: CartEventContext
      lines: Array<{ key: string; quantity: number }>
    }
  | { kind: 'note'; context: CartEventContext; note: string }
  | {
      kind: 'attributes'
      context: CartEventContext
      attributes: Record<string, string>
    }
  | { kind: 'discount'; codes: string[] }
  | { kind: 'sync' }

// Fires before the request; `result` settles with the cart afterwards.
export type CartMutationDetail = CartMutation & {
  source: CartMutationSource
  silent?: boolean
  result: Promise<Cart>
}

export type ProductSelectDetail = {
  product: { id: number; title: string; handle: string }
  selectedOptions: Array<{ name: string; value: string }>
  variant: Variant | null
  // 'standard-event': resolved from a shopify:product:select the theme didn't
  // dispatch (an app or a Sidekick-built section).
  origin: 'theme' | 'standard-event'
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const isCartMutationDetail = (value: unknown): value is CartMutationDetail =>
  isObject(value) && 'kind' in value && value.result instanceof Promise

const isProductSelectDetail = (value: unknown): value is ProductSelectDetail =>
  isObject(value) &&
  'variant' in value &&
  isObject(value.product) &&
  Array.isArray(value.selectedOptions)

// Dispatched on document, not through a module singleton: dev builds give each
// section bundle its own copy of this module.
export const emitCartMutation = (detail: CartMutationDetail): void => {
  document.dispatchEvent(new CustomEvent(cartMutation, { detail }))
}

export const onCartMutation = (
  handler: (detail: CartMutationDetail) => void
): (() => void) => {
  const listener = (event: Event): void => {
    if (event instanceof CustomEvent && isCartMutationDetail(event.detail)) {
      handler(event.detail)
    }
  }
  document.addEventListener(cartMutation, listener)
  return () => document.removeEventListener(cartMutation, listener)
}

export const emitProductSelect = (
  target: EventTarget,
  detail: ProductSelectDetail
): void => {
  target.dispatchEvent(
    new CustomEvent(productSelect, { detail, bubbles: true, composed: true })
  )
}

export const readProductSelect = (event: Event): ProductSelectDetail | null =>
  event instanceof CustomEvent && isProductSelectDetail(event.detail)
    ? event.detail
    : null
