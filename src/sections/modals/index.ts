import { sectionInit } from '../../core/sections-manager/section-initializer'
import { makeEventNamespace } from '../../core/utils/events/makeEventNamespace'
import { themeConfig } from '../../core/themeConfig'
import {
  freezeBody,
  unfreezeBody,
  isBodyFrozen,
} from '../../core/utils/body-freeze'
import { createTrap } from '../../core/utils/focus-trap'
import type { FocusTrap } from '../../core/utils/focus-trap'
import {
  dispatchCloseAll,
  isHandoffCloseAll,
} from '../../core/features/overlay/events'
import {
  isOverlayOpenDetail,
  clearOverlayHash,
  parseOverlayHash,
  isThemeEditor,
  findOverlayDialog,
  findOverlayTrigger,
} from '../../core/features/hash-overlay/events'

const getModal = (section: HTMLElement, modalId: string): HTMLElement | null =>
  findOverlayDialog(section, 'modal', modalId)

const findModalByBlockId = (
  section: HTMLElement,
  blockId: string
): HTMLElement | null =>
  section.querySelector<HTMLElement>(
    `.js-modal-dialog[data-shopify-editor-block*="${blockId}"]`
  )

const findTriggerFallback = (modalId: string): HTMLElement | undefined =>
  findOverlayTrigger('modal', modalId)

sectionInit('js-modals-section', {
  onInit: (section) => {
    const ns = makeEventNamespace()

    let currentModal: HTMLElement | undefined
    let currentTrap: FocusTrap | undefined
    let currentTrigger: HTMLElement | undefined
    // Timers are per dialog: switching dialogs in one tick would otherwise
    // cancel the first dialog's close timer.
    const closeTimers = new Map<HTMLElement, number>()
    const inertElements = new Set<HTMLElement>()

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

    const closeModal = (immediate = false): void => {
      const dialog = currentModal
      const panel = dialog?.querySelector<HTMLElement>('.js-modal-panel')
      if (!dialog || !panel) return

      if (immediate) {
        dialog.classList.add('no-fade')
        window.requestAnimationFrame(() => dialog.classList.remove('no-fade'))
      }

      panel.classList.remove('is-open')
      dialog.classList.remove('animated')

      // Release the trap and blur before setting aria-hidden, so focus never
      // sits inside an aria-hidden subtree.
      currentTrap?.deactivate({ returnFocus: false })
      currentTrap = undefined
      if (
        document.activeElement instanceof HTMLElement &&
        dialog.contains(document.activeElement)
      ) {
        document.activeElement.blur()
      }

      dialog.setAttribute('aria-hidden', 'true')
      clearOverlayHash('modal', dialog.dataset.modalId ?? '')
      setPageInert(false)
      unfreezeBody()

      if (!immediate) {
        const returnTarget = currentTrigger?.isConnected
          ? currentTrigger
          : findTriggerFallback(dialog.dataset.modalId ?? '')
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

      currentModal = undefined
    }

    const activateDialog = (dialog: HTMLElement, panel: HTMLElement): void => {
      panel.classList.add('is-open')
      const closeBtn = dialog.querySelector<HTMLElement>('.js-modal-close')
      currentTrap = createTrap(dialog, {
        escapeDeactivates: false,
        clickOutsideDeactivates: false,
        allowOutsideClick: true,
        initialFocus: () => closeBtn ?? false,
        setReturnFocus: () => currentTrigger ?? false,
      })
      currentTrap.activate()
    }

    const openModal = (modalId: string, trigger?: HTMLElement): void => {
      const dialog = getModal(section, modalId)
      const panel = dialog?.querySelector<HTMLElement>('.js-modal-panel')
      if (!dialog || !panel) return
      if (currentModal === dialog) return

      if (currentModal && currentModal !== dialog) {
        closeModal(true)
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

      currentModal = dialog
      dialog.classList.add('active')
      dialog.setAttribute('aria-hidden', 'false')
      freezeBody()
      setPageInert(true)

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
      themeConfig.overlayEvents.modalOpen,
      (event) => {
        if (
          event instanceof CustomEvent &&
          isOverlayOpenDetail(event.detail) &&
          event.detail.kind === 'modal'
        ) {
          openModal(event.detail.id, event.detail.trigger)
        }
      }
    )

    ns.addEventListener(document, themeConfig.overlayEvents.modalClose, () => {
      if (currentModal) closeModal()
    })

    ns.addDelegatedEventListener(section, '.js-modal-close', 'click', () =>
      closeModal()
    )

    ns.addEventListener(section, 'click', (e) => {
      if (
        currentModal &&
        e.target instanceof HTMLElement &&
        e.target.classList.contains('js-modal-dialog') &&
        e.target.classList.contains('active')
      ) {
        closeModal()
      }
    })

    ns.addEventListener(document, 'keydown', (e) => {
      if (e instanceof KeyboardEvent && e.key === 'Escape' && currentModal) {
        closeModal()
      }
    })

    ns.addEventListener(
      document,
      themeConfig.overlayEvents.closeAll,
      (event) => {
        if (currentModal) {
          closeModal(isHandoffCloseAll(event))
        }
      }
    )

    // A Theme Editor re-render runs onInit again and would close a modal still
    // named in the hash. On the storefront the core opens it once from the URL;
    // opening it here too closed and reopened it, which dropped the hash.
    const initialHash = isThemeEditor()
      ? parseOverlayHash(location.hash)
      : undefined
    if (initialHash?.kind === 'modal') {
      openModal(initialHash.id, findTriggerFallback(initialHash.id))
    }

    return () => {
      for (const timer of closeTimers.values()) {
        window.clearTimeout(timer)
      }
      if (currentModal) {
        setPageInert(false)
        unfreezeBody()
      }
      currentTrap?.deactivate({ returnFocus: false })
      ns.destroy()
    }
  },

  onBlockSelect: (section, blockId) => {
    const dialog = findModalByBlockId(section, blockId)
    const panel = dialog?.querySelector<HTMLElement>('.js-modal-panel')
    if (!dialog || !panel) return

    dispatchCloseAll()
    dialog.classList.add('active', 'animated')
    dialog.setAttribute('aria-hidden', 'false')
    panel.classList.add('is-open')
    freezeBody()
  },

  onBlockDeselect: (section, blockId) => {
    const dialog = findModalByBlockId(section, blockId)
    const panel = dialog?.querySelector<HTMLElement>('.js-modal-panel')
    if (!dialog || !panel) return

    panel.classList.remove('is-open')
    dialog.classList.remove('active', 'animated')
    dialog.setAttribute('aria-hidden', 'true')
    unfreezeBody()
  },
})
