import { sectionInit } from '../../core/sections-manager/section-initializer'
import { createRoot } from 'react-dom/client'
import { App } from './app/app'
import { themeConfig } from '../../core/themeConfig'
import { makeEventNamespace } from '../../core/utils/events/makeEventNamespace'
import {
  freezeBody,
  unfreezeBody,
  isBodyFrozen,
} from '../../core/utils/body-freeze'
import { onCartMutation, subscribeToCart } from '../../core/cart/api'
import type { Cart } from '../../core/cart/api'
import { emitCartView } from '../../core/shopify-standard/connector/emit'
import { createTrap } from '../../core/utils/focus-trap'
import { initCartUpsell } from '../../core/features/cart-upsell'
import {
  dispatchCloseAll,
  isHandoffCloseAll,
} from '../../core/features/overlay/events'

sectionInit('js-cart-drawer-section', {
  onInit: (section) => {
    const drawer = section.querySelector<HTMLElement>('.js-cart-drawer')
    const mount = section.querySelector<HTMLElement>('.js-cart-drawer-app')
    const closeBtn = section.querySelector<HTMLElement>('.js-cart-drawer-close')
    const count = section.querySelector<HTMLElement>('.js-cart-drawer-count')
    const namespace = makeEventNamespace()

    if (!drawer || !mount) return

    const isOpen = (): boolean => drawer.classList.contains('is-open')
    let _selfDispatching = false
    let closeTimer: number | undefined
    let currentCart: Cart | undefined
    const unsubCart = subscribeToCart((cart) => {
      currentCart = cart
      const items = cart?.item_count ?? 0
      if (count) count.textContent = items > 0 ? `(${items})` : ''
    })

    const trap = createTrap(drawer, {
      escapeDeactivates: false,
      clickOutsideDeactivates: false,
      allowOutsideClick: true,
      initialFocus: () => closeBtn ?? false,
    })

    const closeDrawer = (immediate = false): void => {
      if (immediate) {
        // Overlay handoff: snap the backdrop away; the incoming overlay's
        // backdrop takes over this frame.
        section.classList.add('no-fade')
        window.requestAnimationFrame(() => section.classList.remove('no-fade'))
      }

      drawer.classList.remove('is-open')
      section.classList.remove('animated')
      trap.deactivate()
      unfreezeBody()
      closeTimer = window.setTimeout(() => {
        section.classList.remove('active')
        closeTimer = undefined
      }, 500)
    }

    const destroyUpsell = initCartUpsell(section)
    const root = createRoot(mount)
    root.render(
      <App
        showDiscountInput={mount.dataset.showDiscountInput === 'true'}
        showNote={mount.dataset.showNote === 'true'}
        taxesIncluded={mount.dataset.taxesIncluded === 'true'}
        checkoutButtons={section.querySelector<HTMLElement>(
          '.js-cart-additional-checkout'
        )}
        upsell={section.querySelector<HTMLElement>('.js-cart-upsell')}
        upsellHome={section.querySelector<HTMLElement>('.js-cart-upsell-panel')}
        upsellInline={mount.dataset.upsellPosition === 'inline'}
        checkoutShowTotal={mount.dataset.checkoutShowTotal === 'true'}
        showViewCart={mount.dataset.showViewCart === 'true'}
        showShareCart={mount.dataset.showShareCart === 'true'}
        noteLabel={mount.dataset.noteLabel}
        emptyExtra={section.querySelector<HTMLElement>('.js-cart-empty-extra')}
      />
    )

    const activatePanel = (): void => {
      drawer.classList.add('is-open')
      trap.activate()
      emitCartView(currentCart, drawer)
      drawer.addEventListener(
        'transitionend',
        () => window.dispatchEvent(new Event('cart:drawer-opened')),
        { once: true }
      )
    }

    const openDrawer = (): void => {
      // A pending close timer must not fire after a reopen, or it hides the
      // now-open drawer mid-animation.
      if (closeTimer !== undefined) {
        window.clearTimeout(closeTimer)
        closeTimer = undefined
      }

      const isHandoff = isBodyFrozen()

      dispatchCloseAll()
      _selfDispatching = true
      document.dispatchEvent(
        new CustomEvent(themeConfig.overlayEvents.cartOpen)
      )
      _selfDispatching = false

      section.classList.add('active')
      freezeBody()

      if (isHandoff) {
        section.classList.add('no-fade')
        section.classList.add('animated')
        window.requestAnimationFrame(() => section.classList.remove('no-fade'))
        window.requestAnimationFrame(activatePanel)
      } else {
        setTimeout(() => {
          section.classList.add('animated')
          activatePanel()
        }, 50)
      }
    }

    namespace.addEventListener(document, 'keydown', (e) => {
      if (e instanceof KeyboardEvent && e.key === 'Escape' && isOpen()) {
        closeDrawer()
      }
    })

    namespace.addEventListener(
      document,
      themeConfig.overlayEvents.cartOpen,
      () => {
        if (_selfDispatching) {
          return
        }
        if (isOpen()) {
          closeDrawer()
        } else {
          openDrawer()
        }
      }
    )

    namespace.addEventListener(
      document,
      themeConfig.overlayEvents.closeAll,
      (event) => {
        if (isOpen()) {
          closeDrawer(isHandoffCloseAll(event))
        }
      }
    )

    namespace.addEventListener(
      document,
      themeConfig.overlayEvents.cartClose,
      () => {
        if (isOpen()) {
          closeDrawer()
        }
      }
    )

    namespace.addDelegatedEventListener(
      section,
      '.js-cart-drawer-close',
      'click',
      () => {
        closeDrawer()
      }
    )

    namespace.addEventListener(section, 'click', (e) => {
      const element = e.target
      if (
        isOpen() &&
        element instanceof HTMLElement &&
        element.classList.contains('js-cart-drawer-section') &&
        element.classList.contains('active')
      ) {
        closeDrawer()
      }
    })

    const removeCartSubscription = onCartMutation((mutation) => {
      if (mutation.kind !== 'lines' || mutation.action !== 'add') return
      if (mutation.silent) return
      void mutation.result
        .then(() => {
          if (!isOpen()) openDrawer()
        })
        .catch(() => undefined)
    })

    return () => {
      if (closeTimer !== undefined) {
        window.clearTimeout(closeTimer)
      }
      if (isOpen()) {
        unfreezeBody()
      }
      unsubCart()
      destroyUpsell()
      removeCartSubscription()
      namespace.destroy()
      trap.deactivate({ returnFocus: false })
      root.unmount()
    }
  },
  // Its only blocks live inside the drawer: open it so the merchant sees the
  // block they selected in the Theme Editor.
  onBlockSelect: (section) => {
    if (section.querySelector('.js-cart-drawer.is-open')) return
    document.dispatchEvent(new CustomEvent(themeConfig.overlayEvents.cartOpen))
  },
})
