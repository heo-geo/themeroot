import { makeEventNamespace } from '../../utils/events/makeEventNamespace'
import { themeConfig } from '../../themeConfig'
import { freezeBody, unfreezeBody, isBodyFrozen } from '../../utils/body-freeze'
import { createTrap } from '../../utils/focus-trap'
import type { FocusTrap } from '../../utils/focus-trap'
import { dispatchCloseAll, isHandoffCloseAll } from '../overlay/events'
import {
  isOverlayOpenDetail,
  clearOverlayHash,
  parseOverlayHash,
  isThemeEditor,
  findOverlayDialog,
  findOverlayTrigger,
} from '../hash-overlay/events'

const getDrawer = (root: HTMLElement, drawerId: string): HTMLElement | null =>
  findOverlayDialog(root, 'drawer', drawerId)

const findDrawerByBlockId = (
  root: HTMLElement,
  blockId: string
): HTMLElement | null =>
  root.querySelector<HTMLElement>(
    `.js-drawer-dialog[data-shopify-editor-block*="${blockId}"]`
  )

const findTriggerFallback = (drawerId: string): HTMLElement | undefined =>
  findOverlayTrigger('drawer', drawerId)

export const initDrawerDialogs = (root: HTMLElement): (() => void) => {
  const ns = makeEventNamespace()

  let currentDrawer: HTMLElement | undefined
  let currentTrap: FocusTrap | undefined
  let currentTrigger: HTMLElement | undefined
  // Timers are per dialog: switching dialogs in one tick would otherwise cancel
  // the first dialog's close timer.
  const closeTimers = new Map<HTMLElement, number>()
  const inertElements = new Set<HTMLElement>()

  // From the dialog, not `root`: the section's own content (a results grid
  // next to its filter drawer) must go inert too.
  const setPageInert = (dialog: HTMLElement | null): void => {
    if (!dialog) {
      for (const element of inertElements) {
        element.inert = false
      }
      inertElements.clear()
      return
    }

    let branch: HTMLElement = dialog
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

  const closeDrawer = (immediate = false): void => {
    const dialog = currentDrawer
    const panel = dialog?.querySelector<HTMLElement>('.js-drawer-panel')
    if (!dialog || !panel) return

    if (immediate) {
      dialog.classList.add('no-fade')
      window.requestAnimationFrame(() => dialog.classList.remove('no-fade'))
    }

    panel.classList.remove('is-open')
    dialog.classList.remove('animated')

    // Release the trap and blur before setting aria-hidden, so focus never sits
    // inside an aria-hidden subtree.
    currentTrap?.deactivate({ returnFocus: false })
    currentTrap = undefined
    if (
      document.activeElement instanceof HTMLElement &&
      dialog.contains(document.activeElement)
    ) {
      document.activeElement.blur()
    }

    dialog.setAttribute('aria-hidden', 'true')
    clearOverlayHash('drawer', dialog.dataset.drawerId ?? '')
    setPageInert(null)
    unfreezeBody()

    if (!immediate) {
      const returnTarget = currentTrigger?.isConnected
        ? currentTrigger
        : findTriggerFallback(dialog.dataset.drawerId ?? '')
      returnTarget?.focus()
    }

    const existingTimer = closeTimers.get(dialog)
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer)
    }
    const timer = window.setTimeout(() => {
      dialog.classList.remove('active')
      closeTimers.delete(dialog)
    }, 500)
    closeTimers.set(dialog, timer)

    currentDrawer = undefined
  }

  const activateDialog = (dialog: HTMLElement, panel: HTMLElement): void => {
    panel.classList.add('is-open')
    const closeBtn = dialog.querySelector<HTMLElement>('.js-drawer-close')
    currentTrap = createTrap(dialog, {
      escapeDeactivates: false,
      clickOutsideDeactivates: false,
      allowOutsideClick: true,
      initialFocus: () => closeBtn ?? false,
      setReturnFocus: () => currentTrigger ?? false,
    })
    currentTrap.activate()
  }

  const openDrawer = (drawerId: string, trigger?: HTMLElement): void => {
    const dialog = getDrawer(root, drawerId)
    const panel = dialog?.querySelector<HTMLElement>('.js-drawer-panel')
    if (!dialog || !panel) return
    if (currentDrawer === dialog) return

    if (currentDrawer && currentDrawer !== dialog) {
      closeDrawer(true)
    }

    currentTrigger = trigger

    const staleTimer = closeTimers.get(dialog)
    if (staleTimer !== undefined) {
      window.clearTimeout(staleTimer)
      closeTimers.delete(dialog)
    }

    // The caller (hash-overlay) already dispatched closeAll; isBodyFrozen()
    // only decides whether to skip the fade.
    const isHandoff = isBodyFrozen()

    currentDrawer = dialog
    dialog.classList.add('active')
    dialog.setAttribute('aria-hidden', 'false')
    freezeBody()
    setPageInert(dialog)

    if (isHandoff) {
      dialog.classList.add('no-fade', 'animated')
      window.requestAnimationFrame(() => dialog.classList.remove('no-fade'))
      window.requestAnimationFrame(() => activateDialog(dialog, panel))
    } else {
      setTimeout(() => {
        dialog.classList.add('animated')
        activateDialog(dialog, panel)
      }, 50)
    }
  }

  ns.addEventListener(
    document,
    themeConfig.overlayEvents.drawerOpen,
    (event) => {
      if (
        event instanceof CustomEvent &&
        isOverlayOpenDetail(event.detail) &&
        event.detail.kind === 'drawer'
      ) {
        openDrawer(event.detail.id, event.detail.trigger)
      }
    }
  )

  ns.addEventListener(document, themeConfig.overlayEvents.drawerClose, () => {
    if (currentDrawer) closeDrawer()
  })

  ns.addDelegatedEventListener(root, '.js-drawer-close', 'click', () =>
    closeDrawer()
  )

  ns.addEventListener(root, 'click', (e) => {
    if (
      currentDrawer &&
      e.target instanceof HTMLElement &&
      e.target.classList.contains('js-drawer-dialog') &&
      e.target.classList.contains('active')
    ) {
      closeDrawer()
    }
  })

  ns.addEventListener(document, 'keydown', (e) => {
    if (e instanceof KeyboardEvent && e.key === 'Escape' && currentDrawer) {
      closeDrawer()
    }
  })

  ns.addEventListener(document, themeConfig.overlayEvents.closeAll, (event) => {
    if (currentDrawer) {
      closeDrawer(isHandoffCloseAll(event))
    }
  })

  // A Theme Editor re-render runs onInit again and would close a drawer still
  // named in the hash. On the storefront the core opens it once from the URL;
  // opening it here too closed and reopened it, which dropped the hash.
  const initialHash = isThemeEditor()
    ? parseOverlayHash(location.hash)
    : undefined
  if (initialHash?.kind === 'drawer') {
    openDrawer(initialHash.id, findTriggerFallback(initialHash.id))
  }

  return () => {
    for (const timer of closeTimers.values()) {
      window.clearTimeout(timer)
    }
    if (currentDrawer) {
      setPageInert(null)
      unfreezeBody()
    }
    currentTrap?.deactivate({ returnFocus: false })
    ns.destroy()
  }
}

export const handleDrawerBlockSelect = (
  root: HTMLElement,
  blockId: string
): void => {
  const dialog = findDrawerByBlockId(root, blockId)
  const panel = dialog?.querySelector<HTMLElement>('.js-drawer-panel')
  if (!dialog || !panel) return

  dispatchCloseAll()
  dialog.classList.add('active', 'animated')
  dialog.setAttribute('aria-hidden', 'false')
  panel.classList.add('is-open')
  freezeBody()
}

export const handleDrawerBlockDeselect = (
  root: HTMLElement,
  blockId: string
): void => {
  const dialog = findDrawerByBlockId(root, blockId)
  const panel = dialog?.querySelector<HTMLElement>('.js-drawer-panel')
  if (!dialog || !panel) return

  panel.classList.remove('is-open')
  dialog.classList.remove('active', 'animated')
  dialog.setAttribute('aria-hidden', 'true')
  unfreezeBody()
}
