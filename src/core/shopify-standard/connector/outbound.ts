import {
  CartAttributesUpdateEvent,
  CartDiscountUpdateEvent,
  CartErrorEvent,
  CartLinesUpdateEvent,
  CartNoteUpdateEvent,
  ProductSelectEvent,
} from '@shopify/standard-events'
import type { CartLinesUpdateResult } from '@shopify/standard-events'
import { fetchCart } from '../../cart/api'
import type { Cart } from '../../cart/api/types'
import { themeConfig } from '../../themeConfig'
import {
  onCartMutation,
  readProductSelect,
} from '../../utils/events/themeEvents'
import type { CartMutationDetail } from '../../utils/events/themeEvents'
import { dispatchStandardEvent, shopCurrency } from './dispatch'
import {
  classifyCartFailure,
  toStandardCart,
  toStandardVariant,
} from './payloads'

// One failed request can back several events (updateCart with a note and a
// discount); report its cart:error once.
const reportedFailures = new WeakSet<Promise<Cart>>()

const currentCart = (): Promise<CartLinesUpdateResult['cart']> =>
  fetchCart().then(toStandardCart, () => null)

const toResult = (result: Promise<Cart>): Promise<CartLinesUpdateResult> =>
  result.then(
    (cart) => ({ cart: toStandardCart(cart) }),
    async (error: unknown) => {
      const failure = classifyCartFailure(error)
      if (failure.kind === 'refused') {
        return {
          cart: await currentCart(),
          userErrors: [{ message: failure.message }],
        }
      }
      if (!reportedFailures.has(result)) {
        reportedFailures.add(result)
        dispatchStandardEvent(
          document,
          new CartErrorEvent({ error: failure.message, code: failure.code })
        )
      }
      throw error
    }
  )

const announceCartMutation = (mutation: CartMutationDetail): void => {
  // Shopify.actions.updateCart already announced these.
  if (mutation.source === 'standard-action' || mutation.kind === 'sync') return
  if (mutation.kind === 'lines' && mutation.lines.length === 0) return
  const promise = toResult(mutation.result)

  switch (mutation.kind) {
    case 'lines':
      dispatchStandardEvent(
        document,
        mutation.action === 'add'
          ? new CartLinesUpdateEvent({
              action: 'add',
              context: mutation.context,
              lines: mutation.lines.map(({ variantId, quantity }) => ({
                merchandiseId: variantId,
                quantity,
              })),
              promise,
            })
          : new CartLinesUpdateEvent({
              action: mutation.action,
              context: mutation.context,
              lines: mutation.lines.map(({ key, quantity }) => ({
                id: key,
                quantity,
              })),
              promise,
            })
      )
      return
    case 'note':
      dispatchStandardEvent(
        document,
        new CartNoteUpdateEvent({
          context: mutation.context,
          note: mutation.note,
          promise,
        })
      )
      return
    case 'attributes':
      dispatchStandardEvent(
        document,
        new CartAttributesUpdateEvent({
          context: mutation.context,
          attributes: Object.entries(mutation.attributes).map(
            ([key, value]) => ({ key, value })
          ),
          promise,
        })
      )
      return
    case 'discount':
      dispatchStandardEvent(
        document,
        new CartDiscountUpdateEvent({
          discountCodes: mutation.codes.map((code) => ({ code })),
          promise,
        })
      )
      return
  }
}

const announceProductSelect = (event: Event): void => {
  const detail = readProductSelect(event)
  const target = event.target
  // 'standard-event' selections came in as shopify:product:select already.
  if (!detail || detail.origin !== 'theme' || !target) return
  if (detail.selectedOptions.length === 0) return
  const { product, selectedOptions, variant } = detail

  dispatchStandardEvent(
    target,
    new ProductSelectEvent({
      product,
      selectedOptions,
      promise: Promise.resolve({
        variant: variant
          ? toStandardVariant(variant, selectedOptions, shopCurrency())
          : null,
      }),
    })
  )
}

export const initOutbound = (): (() => void) => {
  const offCart = onCartMutation(announceCartMutation)
  const { productSelect } = themeConfig.themeEvents
  document.addEventListener(productSelect, announceProductSelect)
  return () => {
    offCart()
    document.removeEventListener(productSelect, announceProductSelect)
  }
}
