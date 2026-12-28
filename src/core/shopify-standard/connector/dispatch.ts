import type { ShopifyStandardEvent } from '@shopify/standard-events'

// Events the connector dispatched itself, so its inbound listeners skip them.
const own = new WeakSet<Event>()

export const isOwnEvent = (event: Event): boolean => own.has(event)

export const dispatchStandardEvent = (
  target: EventTarget,
  event: ShopifyStandardEvent
): void => {
  own.add(event)
  // The spec rejects these promises on failure; listeners that ignore them
  // shouldn't surface as unhandled rejections.
  if ('promise' in event && event.promise instanceof Promise) {
    event.promise.catch(() => undefined)
  }
  target.dispatchEvent(event)
}

export const shopCurrency = (fallback = ''): string =>
  window.Shopify?.currency?.active ?? fallback
