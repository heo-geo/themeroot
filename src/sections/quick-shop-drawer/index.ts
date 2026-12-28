import { sectionInit } from '../../core/sections-manager/section-initializer'
import { makeEventNamespace } from '../../core/utils/events/makeEventNamespace'
import { createTrap } from '../../core/utils/focus-trap'
import { freezeBody, unfreezeBody } from '../../core/utils/body-freeze'
import { themeConfig } from '../../core/themeConfig'
import { isHandoffCloseAll } from '../../core/features/overlay/events'
import {
  QUICK_SHOP_PREFETCH_EVENT,
  closeQuickShop,
  isQuickShopDetail,
} from '../../core/features/quick-shop/events'
import {
  cancelQuickShopProduct,
  fetchQuickShopProduct,
  prefetchQuickShopProduct,
} from './api/queries'

const CLOSE_DURATION = 400

sectionInit('js-quick-shop-drawer-section', {
  onInit: (section) => {
    const drawer = section.querySelector<HTMLElement>('.js-quick-shop-drawer')
    const closeButton = section.querySelector<HTMLElement>(
      '.js-quick-shop-close'
    )
    const content = section.querySelector<HTMLElement>('.js-quick-shop-content')
    const loading = section.querySelector<HTMLElement>('.js-quick-shop-loading')
    const error = section.querySelector<HTMLElement>('.js-quick-shop-error')
    const errorMessage = section.querySelector<HTMLElement>(
      '.js-quick-shop-error-message'
    )
    const ns = makeEventNamespace()

    if (!drawer || !content || !loading || !error || !errorMessage) {
      return
    }

    let activeTrigger: HTMLElement | null = null
    let currentHandle = ''
    let requestId = 0
    let animationFrame: number | undefined
    let closeTimer: number | undefined
    const inertElements = new Set<HTMLElement>()

    const isOpen = (): boolean => drawer.classList.contains('is-open')

    const trap = createTrap(drawer, {
      escapeDeactivates: false,
      clickOutsideDeactivates: false,
      allowOutsideClick: true,
      initialFocus: () => closeButton ?? false,
      setReturnFocus: () => activeTrigger ?? false,
    })

    const setLoading = (isLoading: boolean): void => {
      loading.hidden = !isLoading
      drawer.setAttribute('aria-busy', String(isLoading))
    }

    const setError = (hasError: boolean): void => {
      error.hidden = !hasError
      errorMessage.textContent = hasError
        ? (errorMessage.dataset.message ?? '')
        : ''
    }

    const setPageInert = (inert: boolean): void => {
      if (!inert) {
        for (const element of inertElements) {
          element.inert = false
        }
        inertElements.clear()
        return
      }

      let branch: HTMLElement = section
      let parent = branch.parentElement
      while (parent) {
        for (const sibling of parent.children) {
          if (
            sibling instanceof HTMLElement &&
            sibling !== branch &&
            !sibling.inert
          ) {
            sibling.inert = true
            inertElements.add(sibling)
          }
        }
        branch = parent
        parent = parent.parentElement
      }
    }

    const loadProduct = async (productHandle: string): Promise<void> => {
      const ownRequestId = ++requestId
      setLoading(true)
      setError(false)
      content.replaceChildren()

      try {
        const markup = await fetchQuickShopProduct(productHandle)
        if (
          ownRequestId !== requestId ||
          !section.classList.contains('active')
        ) {
          return
        }
        content.innerHTML = markup
        currentHandle = productHandle
        setLoading(false)
      } catch (err) {
        if (
          ownRequestId !== requestId ||
          !section.classList.contains('active')
        ) {
          return
        }
        setLoading(false)
        setError(true)
        console.error(
          themeConfig.themeName,
          'Unable to load Quick Shop product:',
          err
        )
      }
    }

    const openDrawer = (productHandle: string, trigger?: HTMLElement): void => {
      activeTrigger = trigger ?? activeTrigger

      if (closeTimer !== undefined) {
        window.clearTimeout(closeTimer)
        closeTimer = undefined
      }
      if (animationFrame !== undefined) {
        window.cancelAnimationFrame(animationFrame)
        animationFrame = undefined
      }

      // Gate on the visual state: `active` lingers during the close, so a
      // reopen mid-close would be skipped.
      const wasVisuallyOpen = isOpen()
      section.classList.add('active')
      drawer.setAttribute('aria-hidden', 'false')

      if (!wasVisuallyOpen) {
        freezeBody()
        setPageInert(true)
        animationFrame = window.requestAnimationFrame(() => {
          animationFrame = undefined
          section.classList.add('animated')
          drawer.classList.add('is-open')
          trap.activate()
        })
      }

      if (currentHandle === productHandle && content.childElementCount > 0) {
        setLoading(false)
        setError(false)
        return
      }

      const previousHandle = currentHandle
      currentHandle = productHandle
      if (previousHandle && previousHandle !== productHandle) {
        void cancelQuickShopProduct(previousHandle)
      }
      void loadProduct(productHandle)
    }

    const closeDrawer = (returnFocus: boolean, immediate = false): void => {
      if (!isOpen() && !section.classList.contains('active')) {
        return
      }

      requestId += 1
      if (animationFrame !== undefined) {
        window.cancelAnimationFrame(animationFrame)
        animationFrame = undefined
      }

      if (immediate) {
        // Overlay handoff: snap the backdrop away; the incoming overlay's
        // backdrop takes over this frame.
        section.classList.add('no-fade')
        window.requestAnimationFrame(() => section.classList.remove('no-fade'))
      }

      drawer.classList.remove('is-open')
      section.classList.remove('animated')
      trap.deactivate({ returnFocus: false })
      if (
        document.activeElement instanceof HTMLElement &&
        drawer.contains(document.activeElement)
      ) {
        document.activeElement.blur()
      }
      drawer.setAttribute('aria-hidden', 'true')
      setPageInert(false)
      if (returnFocus && activeTrigger?.isConnected) {
        activeTrigger.focus()
      }
      unfreezeBody()

      closeTimer = window.setTimeout(() => {
        section.classList.remove('active')
        closeTimer = undefined
      }, CLOSE_DURATION)
    }

    ns.addEventListener(document, QUICK_SHOP_PREFETCH_EVENT, (event) => {
      if (event instanceof CustomEvent && isQuickShopDetail(event.detail)) {
        void prefetchQuickShopProduct(event.detail.productHandle).catch(
          (err) => {
            console.warn(
              themeConfig.themeName,
              'Unable to prefetch Quick Shop product:',
              err
            )
          }
        )
      }
    })

    ns.addEventListener(
      document,
      themeConfig.overlayEvents.quickShopOpen,
      (event) => {
        if (event instanceof CustomEvent && isQuickShopDetail(event.detail)) {
          openDrawer(event.detail.productHandle, event.detail.trigger)
        }
      }
    )

    ns.addEventListener(
      document,
      themeConfig.overlayEvents.quickShopClose,
      () => closeDrawer(true)
    )

    ns.addEventListener(document, themeConfig.overlayEvents.closeAll, (event) =>
      closeDrawer(false, isHandoffCloseAll(event))
    )

    ns.addEventListener(document, 'keydown', (event) => {
      if (
        event instanceof KeyboardEvent &&
        event.key === 'Escape' &&
        isOpen()
      ) {
        closeDrawer(true)
      }
    })

    ns.addDelegatedEventListener(section, '.js-quick-shop-close', 'click', () =>
      closeQuickShop()
    )

    ns.addDelegatedEventListener(
      section,
      '.js-quick-shop-retry',
      'click',
      () => {
        if (currentHandle) {
          void loadProduct(currentHandle)
        }
      }
    )

    ns.addEventListener(section, 'click', (event) => {
      if (isOpen() && event.target === section) {
        closeDrawer(true)
      }
    })

    return () => {
      requestId += 1
      if (animationFrame !== undefined) {
        window.cancelAnimationFrame(animationFrame)
      }
      if (closeTimer !== undefined) {
        window.clearTimeout(closeTimer)
      }
      if (section.classList.contains('active')) {
        unfreezeBody()
      }
      trap.deactivate({ returnFocus: false })
      setPageInert(false)
      content.replaceChildren()
      ns.destroy()
    }
  },
})
