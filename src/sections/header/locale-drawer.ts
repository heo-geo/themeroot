import { makeEventNamespace } from '../../core/utils/events/makeEventNamespace'
import { themeConfig } from '../../core/themeConfig'
import {
  freezeBody,
  isBodyFrozen,
  unfreezeBody,
} from '../../core/utils/body-freeze'
import { createTrap } from '../../core/utils/focus-trap'
import { inertOutside } from '../../core/utils/inert-outside'
import {
  dispatchCloseAll,
  isHandoffCloseAll,
  withoutBackdropFade,
} from '../../core/features/overlay/events'

export const initLocaleDrawer = (section: HTMLElement): (() => void) => {
  const drawer = section.querySelector<HTMLElement>('.js-header-locale')
  if (!drawer) {
    return () => {}
  }

  const ns = makeEventNamespace()
  const toggles = [
    ...section.querySelectorAll<HTMLElement>('.js-header-locale-toggle'),
  ]
  const closeButton = drawer.querySelector<HTMLElement>(
    '.js-header-locale-close'
  )
  const trap = createTrap(drawer, {
    escapeDeactivates: false,
    clickOutsideDeactivates: false,
    allowOutsideClick: true,
    returnFocusOnDeactivate: false,
    initialFocus: () => closeButton ?? false,
    fallbackFocus: drawer,
  })

  let isOpen = false
  let selfDispatching = false
  let returnTarget: HTMLElement | null = null
  let restoreBackground: (() => void) | undefined

  const setExpanded = (expanded: boolean): void => {
    toggles.forEach((toggle) =>
      toggle.setAttribute('aria-expanded', String(expanded))
    )
  }

  const openDrawer = (opener: HTMLElement): void => {
    if (isOpen) {
      return
    }
    // Another overlay (the mobile nav) already covers the page: take over its
    // backdrop instead of cross-fading with it.
    const isHandoff = isBodyFrozen()
    // Locked before close-all: handing off from the mobile nav keeps the
    // ref-counted scroll lock instead of briefly releasing it.
    freezeBody()
    selfDispatching = true
    dispatchCloseAll()
    selfDispatching = false

    isOpen = true
    // The mobile nav has just closed, so its toggle takes focus back instead.
    returnTarget = opener.closest('.js-header-nav')
      ? section.querySelector<HTMLElement>('.js-header-nav-toggle')
      : opener
    if (isHandoff) {
      withoutBackdropFade(drawer, () => drawer.classList.add('is-open'))
    } else {
      drawer.classList.add('is-open')
    }
    setExpanded(true)
    restoreBackground = inertOutside(drawer)
    trap.activate()
  }

  const closeDrawer = (restoreFocus = true, immediate = false): void => {
    if (!isOpen) {
      return
    }
    isOpen = false
    if (immediate) {
      withoutBackdropFade(drawer, () => drawer.classList.remove('is-open'))
    } else {
      drawer.classList.remove('is-open')
    }
    setExpanded(false)
    trap.deactivate()
    restoreBackground?.()
    restoreBackground = undefined
    unfreezeBody()
    if (restoreFocus) {
      returnTarget?.focus()
    }
    returnTarget = null
  }

  ns.addDelegatedEventListener(
    section,
    '.js-header-locale-toggle',
    'click',
    (toggle) => {
      if (toggle instanceof HTMLElement) {
        openDrawer(toggle)
      }
    }
  )

  ns.addDelegatedEventListener(drawer, '.js-header-locale-close', 'click', () =>
    closeDrawer()
  )

  ns.addEventListener(drawer, 'click', (event) => {
    if (event.target === drawer) {
      closeDrawer()
    }
  })

  ns.addEventListener(document, 'keydown', (event) => {
    if (event instanceof KeyboardEvent && event.key === 'Escape' && isOpen) {
      closeDrawer()
    }
  })

  ns.addEventListener(document, themeConfig.overlayEvents.closeAll, (event) => {
    if (!selfDispatching) {
      closeDrawer(false, isHandoffCloseAll(event))
    }
  })

  return () => {
    closeDrawer(false)
    ns.destroy()
  }
}
