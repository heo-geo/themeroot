import { z } from 'zod'
import {
  CartAttributesUpdateEvent,
  CartDiscountUpdateEvent,
  CartLinesUpdateEvent,
  CartNoteUpdateEvent,
  ProductSelectEvent,
} from '@shopify/standard-events'
import { syncCart } from '../../cart/api'
import { VariantSchema } from '../../schemas/product'
import type { Variant } from '../../schemas/product'
import { themeConfig } from '../../themeConfig'
import { getRootUrl } from '../../utils/routes'
import {
  emitCartMutation,
  emitProductSelect,
} from '../../utils/events/themeEvents'
import { isActionInFlight } from './actions'
import { isOwnEvent } from './dispatch'
import { idFromGid } from './payloads'

const ProductVariantsSchema = z.object({ variants: z.array(VariantSchema) })

const variantsByHandle = new Map<string, Promise<Variant[]>>()

// The spec payload carries ids only; theme listeners need the AJAX variant
// (image, compare-at price), so read it from the product's .js endpoint.
const fetchVariants = (handle: string): Promise<Variant[]> => {
  const cached = variantsByHandle.get(handle)
  if (cached) return cached
  const request = fetch(`${getRootUrl()}products/${handle}.js`)
    .then((res) => (res.ok ? res.json() : null))
    .then((data: unknown) => {
      const parsed = ProductVariantsSchema.safeParse(data)
      return parsed.success ? parsed.data.variants : []
    })
  variantsByHandle.set(handle, request)
  request.catch(() => variantsByHandle.delete(handle))
  return request
}

const resolveVariant = async (
  handle: string,
  variantId: string
): Promise<Variant | null> => {
  const id = idFromGid(variantId)
  if (id === null) return null
  const variants = await fetchVariants(handle)
  return variants.find((variant) => variant.id === id) ?? null
}

// A shopify:product:select from an app or a Sidekick-built picker drives the
// same theme listeners (media, URL, card price) as the theme's own forms.
const onProductSelect = (event: ProductSelectEvent): void => {
  const target = event.target
  if (isOwnEvent(event) || !target) return
  const { product, selectedOptions } = event
  const productId = idFromGid(product.id)
  if (productId === null) return

  void event.promise
    .then(async ({ variant }) => {
      emitProductSelect(target, {
        product: {
          id: productId,
          title: product.title,
          handle: product.handle,
        },
        selectedOptions,
        variant: variant
          ? await resolveVariant(product.handle, variant.id)
          : null,
        origin: 'standard-event',
      })
    })
    .catch((error: unknown) => {
      console.warn(
        themeConfig.themeName,
        'Could not apply shopify:product:select',
        error
      )
    })
}

const resync = (): void => {
  const result = syncCart()
  result.catch(() => undefined)
  emitCartMutation({ kind: 'sync', source: 'external', result })
}

const settledPromise = (event: Event): Promise<unknown> =>
  'promise' in event && event.promise instanceof Promise
    ? event.promise
    : Promise.resolve()

// Cart changes the theme didn't make (an app writing the cart itself): wait
// for them to land, then refresh every bundle's cart state.
const onForeignCartChange = (event: Event): void => {
  if (isOwnEvent(event) || isActionInFlight()) return
  // Shopify.actions.updateCart runs through the theme's handler already.
  if ('context' in event && event.context === 'standard-action') return
  void settledPromise(event).then(resync, resync)
}

const CART_EVENT_NAMES = [
  CartLinesUpdateEvent.eventName,
  CartNoteUpdateEvent.eventName,
  CartAttributesUpdateEvent.eventName,
  CartDiscountUpdateEvent.eventName,
]

export const initInbound = (): (() => void) => {
  document.addEventListener(ProductSelectEvent.eventName, onProductSelect)
  for (const name of CART_EVENT_NAMES) {
    document.addEventListener(name, onForeignCartChange)
  }
  return () => {
    document.removeEventListener(ProductSelectEvent.eventName, onProductSelect)
    for (const name of CART_EVENT_NAMES) {
      document.removeEventListener(name, onForeignCartChange)
    }
  }
}
