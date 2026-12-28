import { sectionInit } from '../../core/sections-manager/section-initializer'
import { makeEventNamespace } from '../../core/utils/events/makeEventNamespace'
import { themeConfig } from '../../core/themeConfig'
import {
  freezeBody,
  unfreezeBody,
  isBodyFrozen,
} from '../../core/utils/body-freeze'
import { createTrap } from '../../core/utils/focus-trap'
import { inertOutside } from '../../core/utils/inert-outside'
import {
  dispatchCloseAll,
  isHandoffCloseAll,
  withoutBackdropFade,
} from '../../core/features/overlay/events'
import { onCartMutation } from '../../core/cart/api'
import { getLocaleString } from '../../core/utils/locale/getLocaleString'
import { createReactLoader } from '../../core/utils/react/create-react-loader'
import { App as PredictiveSearchApp } from './predictive-search/app'
import { PredictiveSearchDataSchema } from './predictive-search/io'
import { initLocaleDrawer } from './locale-drawer'

const DESKTOP_QUERY = '(min-width: 1024px)'
const CLOSING_CLASS = 'is-closing'
const SOLIDIFYING_CLASS = 'is-solidifying'
// Matches the header's .is-fading transition (style.scss).
const HEADER_FADE_MS = 250
// Matches the search and mega menu drop-down animations (style.scss).
const DROP_DOWN_MS = 350
const CLOSE_FALLBACK_MS = 450
const DRAWER_TRANSITION_MS = 400
const SCROLL_DELTA = 8
const HIDE_THRESHOLD = 120
// Hysteresis: a wide band so a small drift at the top (trackpad, end of a
// momentum scroll) can't start a full fade to solid and back.
// SOLID_AFTER_PX is mirrored by the inline script in section.liquid.
const SOLID_AFTER_PX = 80
const TRANSPARENT_AT_PX = 20
const FADING_CLASS = 'is-fading'
// Leaving or returning to the top fades the header as a whole, never stopping
// half transparent. Matches .is-scroll-fading (style.scss).
const SCROLL_FADING_CLASS = 'is-scroll-fading'
const SCROLL_FADE_MS = 400
const HEADER_VISIBLE_HEIGHT_VAR = '--header-visible-height'
const HEADER_HIDDEN_CLASS = 'header-hidden'

const getCartLabel = (count: number): string =>
  getLocaleString(
    count === 1 ? 'header.cart_count.one' : 'header.cart_count.other',
    {
      replacements: { count: String(count) },
      fallback: `Cart, ${count} items`,
    }
  )

createReactLoader({
  tagName: 'tr-predictive-search',
  App: PredictiveSearchApp,
  dataSelector: 'js-predictive-search-data',
  dataParser: (data) => PredictiveSearchDataSchema.safeParse(data),
})

sectionInit('js-header-section', {
  onInit: (section) => {
    const wrapper = section.querySelector<HTMLElement>('.js-header-wrapper')
    const nav = section.querySelector<HTMLElement>('.js-header-nav')
    if (!wrapper || !nav) {
      return undefined
    }

    const ns = makeEventNamespace()
    const desktop = window.matchMedia(DESKTOP_QUERY)
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const rootStyle = document.documentElement.style
    const rootClassList = document.documentElement.classList
    const stickyMode = wrapper.dataset.sticky ?? 'always'
    const transparentEnabled = wrapper.dataset.transparent === 'true'

    const menus = [
      ...section.querySelectorAll<HTMLDetailsElement>('.js-header-megamenu'),
    ]
    const navToggle = section.querySelector<HTMLElement>(
      '.js-header-nav-toggle'
    )
    const navClose = section.querySelector<HTMLElement>('.js-header-nav-close')
    const search = section.querySelector<HTMLElement>('.js-header-search')
    const searchToggles = [
      ...section.querySelectorAll<HTMLElement>('.js-header-search-toggle'),
    ]
    const cartCount = section.querySelector<HTMLElement>(
      '.js-header-cart-count'
    )
    const cartLabel = section.querySelector<HTMLElement>(
      '.js-header-cart-label'
    )

    let selfDispatching = false
    let navOpen = false
    let searchOpener: HTMLElement | null = null
    let hidden = false

    const isSearchOpen = (): boolean =>
      search !== null &&
      !search.hidden &&
      !search.classList.contains(CLOSING_CLASS)
    const isClosing = (menu: HTMLDetailsElement): boolean =>
      menu.classList.contains(CLOSING_CLASS)
    const openMenu = (): HTMLDetailsElement | undefined =>
      menus.find((menu) => menu.open && !isClosing(menu))

    let overlayFrozen = false
    const syncBodyFreeze = (shouldFreeze: boolean): void => {
      if (shouldFreeze && !overlayFrozen) {
        overlayFrozen = true
        freezeBody()
      } else if (!shouldFreeze && overlayFrozen) {
        overlayFrozen = false
        unfreezeBody()
      }
    }

    let pastTop = window.scrollY > SOLID_AFTER_PX
    let solidLevel = transparentEnabled ? 0 : 1
    let forcedSolid = false
    let fadeTimer = 0
    let scrollFadeTimer = 0

    const fadeScrollChange = (): void => {
      wrapper.classList.add(SCROLL_FADING_CLASS)
      window.clearTimeout(scrollFadeTimer)
      scrollFadeTimer = window.setTimeout(
        () => wrapper.classList.remove(SCROLL_FADING_CLASS),
        SCROLL_FADE_MS
      )
    }

    const fadeForcedChange = (): void => {
      wrapper.classList.add(FADING_CLASS)
      window.clearTimeout(fadeTimer)
      fadeTimer = window.setTimeout(
        () => wrapper.classList.remove(FADING_CLASS),
        HEADER_FADE_MS
      )
    }
    const updatePastTop = (): boolean => {
      const scrollY = window.scrollY
      if (pastTop ? scrollY <= TRANSPARENT_AT_PX : scrollY > SOLID_AFTER_PX) {
        pastTop = !pastTop
        return true
      }
      return false
    }

    const updateState = (): void => {
      const overlayOpen =
        isSearchOpen() || (desktop.matches && openMenu() !== undefined)
      wrapper.classList.toggle('is-overlay-open', overlayOpen)
      syncBodyFreeze(overlayOpen)

      if (transparentEnabled) {
        const crossedTop = updatePastTop()
        const panelVisible =
          overlayOpen ||
          menus.some((menu) => menu.open) ||
          (search !== null && !search.hidden)
        const nextForcedSolid = panelVisible || navOpen
        if (nextForcedSolid !== forcedSolid) {
          forcedSolid = nextForcedSolid
          fadeForcedChange()
        }
        if (crossedTop && !forcedSolid) {
          fadeScrollChange()
        }
        solidLevel = forcedSolid || pastTop ? 1 : 0
        wrapper.style.setProperty('--hd-solid', String(solidLevel))
        wrapper.classList.toggle('is-transparent', !pastTop && !forcedSolid)
      }
    }

    // CSS delays the drop-down while .is-solidifying is set; call before
    // opening, while solidLevel is still pre-open.
    let solidifyTimer = 0
    const solidifyBeforeOpen = (): void => {
      window.clearTimeout(solidifyTimer)
      if (!transparentEnabled || solidLevel >= 1) {
        wrapper.classList.remove(SOLIDIFYING_CLASS)
        return
      }
      wrapper.classList.add(SOLIDIFYING_CLASS)
      // Held until the drop-down ends: dropping the delay mid-animation makes
      // it jump ahead.
      solidifyTimer = window.setTimeout(
        () => wrapper.classList.remove(SOLIDIFYING_CLASS),
        HEADER_FADE_MS + DROP_DOWN_MS
      )
    }

    const menuList = section.querySelector<HTMLElement>('.js-header-menu')
    const drawerExtras = [
      ...section.querySelectorAll<HTMLElement>('.js-header-drawer-extra'),
    ]
    const setSubmenuIsolation = (
      menu: HTMLDetailsElement,
      isolated: boolean
    ): void => {
      // The drill-down panel also covers the drawer content and footer.
      drawerExtras.forEach((extra) => {
        extra.inert = isolated
      })
      if (!menuList) {
        return
      }
      for (const item of menuList.children) {
        if (item instanceof HTMLElement && item !== menu) {
          item.inert = isolated
        }
      }
      const summary = menu.querySelector<HTMLElement>(':scope > summary')
      if (summary) {
        summary.inert = isolated
      }
    }

    const finishClose = (menu: HTMLDetailsElement): void => {
      setSubmenuIsolation(menu, false)
      menu.classList.remove(CLOSING_CLASS)
      menu.open = false
      updateState()
    }

    // Only the panel's own animationend counts — child animations (e.g. a
    // slider) bubble up too.
    const closeMenu = (menu: HTMLDetailsElement, animate = true): void => {
      if (!menu.open) {
        return
      }
      if (!animate || reducedMotion.matches) {
        finishClose(menu)
        return
      }
      if (isClosing(menu)) {
        return
      }

      // Release first so focus can return to the <summary> immediately.
      setSubmenuIsolation(menu, false)

      const panel = menu.querySelector<HTMLElement>('.js-header-megamenu-panel')
      let fallbackTimer = 0
      const finish = (event?: Event): void => {
        if (event && event.target !== panel) {
          return
        }
        window.clearTimeout(fallbackTimer)
        panel?.removeEventListener('animationend', finish)
        if (isClosing(menu)) {
          finishClose(menu)
        }
      }

      menu.classList.add(CLOSING_CLASS)
      updateState()
      panel?.addEventListener('animationend', finish)
      fallbackTimer = window.setTimeout(finish, CLOSE_FALLBACK_MS)
    }

    const closeMenus = (except?: HTMLDetailsElement, animate = true): void => {
      menus.forEach((menu) => {
        if (menu !== except) {
          closeMenu(menu, animate)
        }
      })
    }

    const cancelClose = (menu: HTMLDetailsElement): void => {
      menu.classList.remove(CLOSING_CLASS)
      updateState()
    }

    const claimOverlay = (): void => {
      selfDispatching = true
      dispatchCloseAll()
      selfDispatching = false
    }

    const setSearchExpanded = (expanded: boolean): void => {
      searchToggles.forEach((toggle) =>
        toggle.setAttribute('aria-expanded', String(expanded))
      )
    }

    const searchTrap = search
      ? createTrap(search, {
          escapeDeactivates: false,
          clickOutsideDeactivates: false,
          allowOutsideClick: true,
          returnFocusOnDeactivate: false,
          initialFocus: () =>
            search.querySelector<HTMLElement>('.js-header-search-input') ??
            false,
          fallbackFocus: search,
        })
      : null

    type CloseSearchOptions = { restoreFocus?: boolean; animate?: boolean }

    const closeSearch = ({
      restoreFocus = true,
      animate = true,
    }: CloseSearchOptions = {}): void => {
      if (!search || search.hidden) {
        return
      }
      searchTrap?.deactivate()
      setSearchExpanded(false)
      if (restoreFocus) {
        searchOpener?.focus()
      }
      searchOpener = null

      const hide = (): void => {
        search.classList.remove(CLOSING_CLASS)
        search.hidden = true
        updateState()
      }

      if (!animate || reducedMotion.matches) {
        hide()
        return
      }
      if (search.classList.contains(CLOSING_CLASS)) {
        return
      }

      let fallbackTimer = 0
      const finish = (event?: Event): void => {
        if (event && event.target !== search) {
          return
        }
        window.clearTimeout(fallbackTimer)
        search.removeEventListener('animationend', finish)
        if (search.classList.contains(CLOSING_CLASS)) {
          hide()
        }
      }

      search.classList.add(CLOSING_CLASS)
      updateState()
      search.addEventListener('animationend', finish)
      fallbackTimer = window.setTimeout(finish, CLOSE_FALLBACK_MS)
    }

    const openSearch = (opener: HTMLElement): void => {
      if (!search) {
        return
      }
      const fromNav = nav.contains(opener)
      closeMenus(undefined, false)
      // From the mobile drawer, this section's own close-all listener must run
      // too (claimOverlay skips it) to close the drawer; its toggle takes
      // focus back.
      if (fromNav) {
        dispatchCloseAll()
      } else {
        claimOverlay()
      }
      solidifyBeforeOpen()
      search.classList.remove(CLOSING_CLASS)
      search.hidden = false
      searchOpener = fromNav ? navToggle : opener
      setSearchExpanded(true)
      // Looked up lazily: the React island replaces the server-rendered input.
      searchTrap?.activate()
      updateState()
    }

    ns.addDelegatedEventListener(
      section,
      '.js-header-search-toggle',
      'click',
      (toggle) => {
        if (!(toggle instanceof HTMLElement)) {
          return
        }
        if (isSearchOpen()) {
          closeSearch()
        } else {
          openSearch(toggle)
        }
      }
    )

    ns.addDelegatedEventListener(
      section,
      '.js-header-search-close',
      'click',
      () => closeSearch()
    )

    menus.forEach((menu) => {
      ns.addEventListener(menu, 'toggle', () => {
        if (menu.open) {
          menu.classList.remove(CLOSING_CLASS)
          closeMenus(menu, false)
          closeSearch({ restoreFocus: false, animate: false })
          if (desktop.matches) {
            claimOverlay()
          } else {
            setSubmenuIsolation(menu, true)
            menu.querySelector<HTMLElement>('.js-header-megamenu-back')?.focus()
          }
        } else {
          setSubmenuIsolation(menu, false)
        }
        updateState()
      })

      // A null relatedTarget (click elsewhere, window blur) is left to the
      // outside-click handler.
      ns.addEventListener(menu, 'focusout', (event) => {
        if (
          !desktop.matches ||
          !menu.open ||
          isClosing(menu) ||
          !(event instanceof FocusEvent)
        ) {
          return
        }
        const next = event.relatedTarget
        if (next instanceof Node && !menu.contains(next)) {
          closeMenu(menu)
        }
      })
    })

    ns.addDelegatedEventListener(
      section,
      '.js-header-megamenu-back',
      'click',
      (button) => {
        const menu = button.closest<HTMLDetailsElement>('.js-header-megamenu')
        if (menu) {
          closeMenu(menu)
          menu.querySelector('summary')?.focus()
        }
      }
    )

    // Native <details> would close instantly; route through the animated close.
    ns.addDelegatedEventListener(
      section,
      '.js-header-megamenu > summary',
      'click',
      (summary, event) => {
        const menu = summary.closest<HTMLDetailsElement>('.js-header-megamenu')
        if (!menu) {
          return
        }
        if (!menu.open) {
          if (desktop.matches) {
            solidifyBeforeOpen()
          }
          return
        }
        event.preventDefault()
        if (isClosing(menu)) {
          cancelClose(menu)
        } else {
          closeMenu(menu)
        }
      }
    )

    const trap = createTrap(nav, {
      escapeDeactivates: false,
      clickOutsideDeactivates: false,
      allowOutsideClick: true,
      initialFocus: () => navClose ?? false,
    })
    let restoreBackground: (() => void) | undefined

    const openNav = (): void => {
      if (navOpen || desktop.matches) {
        return
      }
      closeSearch({ restoreFocus: false, animate: false })
      claimOverlay()
      selfDispatching = true
      document.dispatchEvent(new CustomEvent(themeConfig.overlayEvents.navOpen))
      selfDispatching = false
      navOpen = true
      nav.classList.add('is-open')
      nav.setAttribute('role', 'dialog')
      nav.setAttribute('aria-modal', 'true')
      nav.setAttribute(
        'aria-label',
        getLocaleString('header.menu', { fallback: 'Menu' })
      )
      navToggle?.setAttribute('aria-expanded', 'true')
      freezeBody()
      restoreBackground = inertOutside(nav)
      trap.activate()
      updateState()
    }

    // `immediate`: another overlay is opening in its place and its backdrop
    // takes over this frame.
    const closeNav = (restoreFocus = true, immediate = false): void => {
      if (!navOpen) {
        return
      }
      navOpen = false
      if (immediate) {
        withoutBackdropFade(nav, () => nav.classList.remove('is-open'))
      } else {
        nav.classList.remove('is-open')
      }
      nav.removeAttribute('role')
      nav.removeAttribute('aria-modal')
      nav.removeAttribute('aria-label')
      navToggle?.setAttribute('aria-expanded', 'false')
      trap.deactivate({ returnFocus: false })
      restoreBackground?.()
      restoreBackground = undefined
      unfreezeBody()
      window.setTimeout(() => {
        if (!navOpen) {
          closeMenus(undefined, false)
        }
      }, DRAWER_TRANSITION_MS)
      updateState()
      // Safari doesn't focus buttons on click, so the trap's remembered opener
      // isn't reliably the toggle.
      if (restoreFocus) {
        navToggle?.focus()
      }
    }

    if (navToggle) {
      ns.addEventListener(navToggle, 'click', () => {
        if (navOpen) {
          closeNav()
        } else {
          openNav()
        }
      })
    }

    if (navClose) {
      ns.addEventListener(navClose, 'click', () => closeNav())
    }

    ns.addEventListener(nav, 'click', (event) => {
      if (navOpen && event.target === nav) {
        closeNav()
      }
    })

    const onBreakpointChange = (): void => {
      closeNav(false)
      closeMenus(undefined, false)
      updateState()
    }
    desktop.addEventListener('change', onBreakpointChange)

    ns.addEventListener(document, 'keydown', (event) => {
      if (!(event instanceof KeyboardEvent) || event.key !== 'Escape') {
        return
      }
      const menu = openMenu()
      if (menu) {
        closeMenu(menu)
        menu.querySelector('summary')?.focus()
      } else if (isSearchOpen()) {
        closeSearch()
      } else if (navOpen) {
        closeNav()
      }
    })

    ns.addEventListener(document, 'click', (event) => {
      if (!desktop.matches || !(event.target instanceof Node)) {
        return
      }
      // Path, not contains(): React may already have unmounted the target.
      const insideHeader = event.composedPath().includes(wrapper)
      const onBackdrop =
        event.target instanceof Element &&
        event.target.closest('.js-header-backdrop') !== null

      if (!insideHeader || onBackdrop) {
        closeMenus()
        closeSearch({ restoreFocus: false })
      }
    })

    ns.addEventListener(
      document,
      themeConfig.overlayEvents.closeAll,
      (event) => {
        if (selfDispatching) {
          return
        }
        closeMenus(undefined, false)
        closeSearch({ restoreFocus: false, animate: false })
        const handoff = isHandoffCloseAll(event)
        closeNav(!handoff, handoff)
      }
    )

    ns.addEventListener(document, themeConfig.overlayEvents.navOpen, () => {
      if (selfDispatching) {
        return
      }
      if (navOpen) {
        closeNav()
      } else {
        openNav()
      }
    })

    ns.addDelegatedEventListener(
      section,
      '.js-header-cart',
      'click',
      (_link, event) => {
        if (document.querySelector('.js-cart-drawer-section') === null) {
          return
        }
        event.preventDefault()
        closeNav(false)
        document.dispatchEvent(
          new CustomEvent(themeConfig.overlayEvents.cartOpen)
        )
      }
    )

    const offCart = onCartMutation(({ result }) => {
      void result
        .then(({ item_count: count }) => {
          if (cartCount) {
            cartCount.textContent = String(count)
            cartCount.hidden = count === 0
          }
          if (cartLabel) {
            cartLabel.textContent = getCartLabel(count)
          }
        })
        .catch(() => undefined)
    })

    const applyHeightVars = (): void => {
      const height = wrapper.offsetHeight
      section.style.setProperty('--hd-height', `${height}px`)
      const visible = stickyMode !== 'none' && !hidden ? height : 0
      rootStyle.setProperty(HEADER_VISIBLE_HEIGHT_VAR, `${visible}px`)
      rootClassList.toggle(HEADER_HIDDEN_CLASS, hidden)
    }

    const resizeObserver = new ResizeObserver(applyHeightVars)
    resizeObserver.observe(wrapper)

    let lastScrollY = window.scrollY
    let ticking = false

    const onScrollFrame = (): void => {
      ticking = false
      // Scroll is locked under an overlay: any movement now is programmatic
      // (e.g. focus), not the shopper scrolling.
      if (isBodyFrozen()) {
        return
      }
      const scrollY = window.scrollY
      const delta = scrollY - lastScrollY

      if (stickyMode === 'scroll-up' && Math.abs(delta) >= SCROLL_DELTA) {
        const busy = navOpen || isSearchOpen() || openMenu() !== undefined
        const shouldHide = delta > 0 && scrollY > HIDE_THRESHOLD && !busy
        if (shouldHide !== hidden) {
          hidden = shouldHide
          applyHeightVars()
        }
        lastScrollY = scrollY
      }

      updateState()
    }

    ns.addEventListener(
      window,
      'scroll',
      () => {
        if (!ticking) {
          ticking = true
          window.requestAnimationFrame(onScrollFrame)
        }
      },
      { passive: true }
    )

    applyHeightVars()
    updateState()
    // Tells the inline pre-load script in section.liquid to stop snapping, so
    // scrolling from here on fades.
    wrapper.dataset.scrollSync = 'js'

    const destroyLocaleDrawer = initLocaleDrawer(section)

    return () => {
      destroyLocaleDrawer()
      closeNav(false)
      window.clearTimeout(solidifyTimer)
      window.clearTimeout(fadeTimer)
      window.clearTimeout(scrollFadeTimer)
      searchTrap?.deactivate()
      syncBodyFreeze(false)
      ns.destroy()
      desktop.removeEventListener('change', onBreakpointChange)
      offCart()
      resizeObserver.disconnect()
      rootStyle.removeProperty(HEADER_VISIBLE_HEIGHT_VAR)
      rootClassList.remove(HEADER_HIDDEN_CLASS)
    }
  },

  onBlockSelect: (section, blockId) => {
    const block = section.querySelector<HTMLElement>(
      `[data-shopify-editor-block*="${blockId}"]`
    )
    const menu = block?.closest<HTMLDetailsElement>('.js-header-megamenu')
    const inDrawerContent = block?.closest('.js-header-drawer-content')
    if (!menu && !inDrawerContent) {
      return
    }
    const toggle = section.querySelector<HTMLElement>('.js-header-nav-toggle')
    if (
      !window.matchMedia(DESKTOP_QUERY).matches &&
      toggle?.getAttribute('aria-expanded') === 'false'
    ) {
      toggle.click()
    }
    if (menu) {
      menu.open = true
    }
  },

  onBlockDeselect: (section, blockId) => {
    const block = section.querySelector<HTMLElement>(
      `[data-shopify-editor-block*="${blockId}"]`
    )
    const menu = block?.closest<HTMLDetailsElement>('.js-header-megamenu')
    if (menu) {
      menu.open = false
    }
  },
})
