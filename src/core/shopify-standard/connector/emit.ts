import {
  CartViewEvent,
  CollectionUpdateEvent,
  CollectionViewEvent,
  PageViewEvent,
  ProductViewEvent,
  SearchUpdateEvent,
} from '@shopify/standard-events'
import type { Cart } from '../../cart/api/types'
import { dispatchStandardEvent } from './dispatch'
import { toStandardCart } from './payloads'

type ProductRef = { id: number | string; title: string; handle: string }
type CollectionRef = {
  id: number | string | null
  handle: string
  productsCount: number
}

const searchParams = (url: string): URLSearchParams =>
  new URL(url, window.location.href).searchParams

export const emitPageView = (): void => {
  dispatchStandardEvent(
    document,
    new PageViewEvent({
      page: {
        template: document.body.dataset.template ?? '',
        title: document.title,
        url: window.location.href,
      },
    })
  )
}

export const emitProductView = (
  target: Element,
  product: ProductRef,
  context: ProductViewEvent['context'] = 'collection'
): void => {
  if (product.id === '') return
  dispatchStandardEvent(
    target,
    new ProductViewEvent({
      context,
      selectedOptions: [],
      product: { ...product, selectedVariant: null },
    })
  )
}

export const emitCartView = (
  cart: Cart | null | undefined,
  target: EventTarget = document,
  context: CartViewEvent['context'] = 'dialog'
): void => {
  dispatchStandardEvent(
    target,
    new CartViewEvent({ context, cart: cart ? toStandardCart(cart) : null })
  )
}

export const emitCollectionView = (
  target: Element,
  collection: CollectionRef
): void => {
  dispatchStandardEvent(target, new CollectionViewEvent({ collection }))
}

// Dispatched as the request starts; `productsCount` settles with the result.
export const emitCollectionUpdate = (
  target: Element,
  url: string,
  collection: CollectionRef,
  productsCount: Promise<number>
): void => {
  const params = searchParams(url)
  dispatchStandardEvent(
    target,
    new CollectionUpdateEvent({
      collection,
      productFilters: CollectionUpdateEvent.parseProductFilters(params),
      sortKey: CollectionUpdateEvent.getSortKey(params),
      promise: productsCount.then((count) => ({ productsCount: count })),
    })
  )
}

export const emitSearchUpdate = (
  target: Element,
  url: string,
  totalCount: Promise<number>
): void => {
  const params = searchParams(url)
  dispatchStandardEvent(
    target,
    new SearchUpdateEvent({
      search: {
        query: params.get('q') ?? '',
        productFilters: SearchUpdateEvent.parseProductFilters(params),
        sortKey: SearchUpdateEvent.getSortKey(params),
      },
      promise: totalCount.then((count) => ({ totalCount: count })),
    })
  )
}
