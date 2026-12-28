import { sectionInit } from '../../core/sections-manager/section-initializer'
import { createRoot, type Root } from 'react-dom/client'
import { App } from './app/app'
import { initCartUpsell } from '../../core/features/cart-upsell'
import { makeEventNamespace } from '../../core/utils/events/makeEventNamespace'

const EXTRAS = '.js-cart-page-extras'

// The Cart drawer section (footer group) renders the threshold, upsell lists
// and empty-cart content on /cart; this section adopts them: the threshold
// in the summary, the upsell below the cart, the empty content in the list.
sectionInit('js-cart-section', {
  onInit: (section) => {
    const mount = section.querySelector<HTMLElement>('.js-cart-section-app')
    const upsellSlot = section.querySelector<HTMLElement>(
      '.js-cart-page-upsell'
    )
    if (!mount) return
    const namespace = makeEventNamespace()
    let root: Root | null = null
    let destroyUpsell: () => void = () => undefined

    const render = (): void => {
      const extras = document.querySelector<HTMLElement>(EXTRAS)
      const upsell = extras?.querySelector<HTMLElement>('.js-cart-upsell')
      if (upsell && upsellSlot) {
        upsellSlot.replaceChildren(upsell)
        destroyUpsell = initCartUpsell(upsellSlot)
      }
      root = createRoot(mount)
      root.render(
        <App
          showDiscountInput={extras?.dataset.showDiscountInput === 'true'}
          showNote={extras?.dataset.showNote === 'true'}
          noteLabel={extras?.dataset.noteLabel}
          taxesIncluded={mount.dataset.taxesIncluded === 'true'}
          checkoutShowTotal={extras?.dataset.checkoutShowTotal === 'true'}
          summaryTop={
            extras?.querySelector<HTMLElement>('.js-cart-summary-top') ?? null
          }
          emptyExtra={
            extras?.querySelector<HTMLElement>('.js-cart-empty-extra') ?? null
          }
          checkoutButtons={section.querySelector<HTMLElement>(
            '.js-cart-additional-checkout'
          )}
        />
      )
    }

    const teardown = (): void => {
      destroyUpsell()
      destroyUpsell = () => undefined
      root?.unmount()
      root = null
    }

    render()

    // Theme editor: the drawer section re-rendered with new settings.
    namespace.addEventListener(document, 'shopify:section:load', (event) => {
      if (
        event.target instanceof Element &&
        event.target.querySelector(EXTRAS)
      ) {
        teardown()
        render()
      }
    })

    return () => {
      namespace.destroy()
      teardown()
    }
  },
})
