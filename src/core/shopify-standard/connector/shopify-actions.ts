import type { CartSummary } from '@shopify/standard-events'

// Shopify.actions, per shopify.dev/docs/api/storefront-events-and-actions/actions.
// Unlike event payloads, action results keep the Storefront API connection
// shape (`lines.nodes`): the runtime (cdn.shopify.com/storefront/
// standard-actions.js) unwraps `nodes` itself when it announces the events.

export type ShopifyCart = Omit<CartSummary, 'lines'> & {
  lines: { nodes: CartSummary['lines'] }
}

export type ShopifyCartUserError = {
  code?: string
  field?: string[]
  message: string
}

export type ShopifyCartWarning = {
  code?: string
  message: string
  target?: string
}

export type ShopifyCartResult = {
  cart: ShopifyCart | null
  userErrors?: ShopifyCartUserError[]
  warnings?: ShopifyCartWarning[]
  detail?: Record<string, unknown>
}

export type ShopifyCartAttributeInput = { key: string; value: string }

export type ShopifyCartLineInput = {
  id?: string
  merchandiseId?: string
  quantity: number
  attributes?: ShopifyCartAttributeInput[]
  sellingPlanId?: string
}

export type ShopifyUpdateCartPayload = {
  cartId?: string
  lines?: ShopifyCartLineInput[]
  note?: string
  discountCodes?: string[]
  attributes?: ShopifyCartAttributeInput[]
}

export type ShopifyUpdateCartOptions = {
  signal?: AbortSignal
  event?: {
    context?: 'product' | 'cart' | 'dialog' | 'standard-action'
    detail?: Record<string, unknown>
  }
}

export type OpenCartAction = {
  (): Promise<void>
  // Only the first configure() per action takes effect; later calls return false.
  configure(options: { handler: () => Promise<void> }): boolean
  isDefault(): boolean
}

export type UpdateCartAction = {
  (
    payload: ShopifyUpdateCartPayload,
    options?: ShopifyUpdateCartOptions
  ): Promise<ShopifyCartResult>
  configure(options: {
    eventTarget?: (meta: {
      type: string
      action?: string
    }) => EventTarget | null
    handler?: (
      defaultHandler: () => Promise<ShopifyCartResult>,
      payload: ShopifyUpdateCartPayload,
      options?: ShopifyUpdateCartOptions
    ) => Promise<ShopifyCartResult>
  }): boolean
  isDefault(): boolean
}

export type ShopifyActions = {
  openCart: OpenCartAction
  updateCart: UpdateCartAction
  getCart: (options?: {
    signal?: AbortSignal
  }) => Promise<{ cart: ShopifyCart | null }>
}
