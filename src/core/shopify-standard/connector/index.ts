import { configureActions } from './actions'
import { emitPageView } from './emit'
import { initInbound } from './inbound'
import { initOutbound } from './outbound'

// The only bridge between Shopify's standard storefront events/actions and
// the theme's internal tr:* bus. See
// docs/patterns/standard-events.md.

let initialized = false

export const initStandardConnector = (): void => {
  if (initialized) return
  initialized = true
  initOutbound()
  initInbound()
  // Shopify's actions runtime can load after DOMContentLoaded.
  if (!configureActions()) {
    window.addEventListener('load', configureActions, { once: true })
  }
  emitPageView()
}

export { emitPageView }
