import { sectionInit } from '../../core/sections-manager/section-initializer.js'
import { makeEventNamespace } from '../../core/utils/events/makeEventNamespace.js'

// Matches mq.media-laptop and the header's DESKTOP_QUERY.
const DESKTOP_QUERY = '(min-width: 1024px)'
const TOGGLE_SELECTOR = '.js-footer-accordion-toggle'

const getPanel = (
  section: HTMLElement,
  toggle: Element
): HTMLElement | null => {
  const panelId = toggle.getAttribute('aria-controls')
  if (!panelId) return null
  const panel = section.querySelector(`#${CSS.escape(panelId)}`)
  return panel instanceof HTMLElement ? panel : null
}

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

const openPanel = (toggle: Element, panel: HTMLElement): void => {
  toggle.setAttribute('aria-expanded', 'true')
  panel.removeAttribute('hidden')
  if (reducedMotion.matches) return

  panel.style.height = '0px'
  // Flush the start height so the transition runs.
  panel.getBoundingClientRect()
  panel.style.height = `${panel.scrollHeight}px`
}

// With reduced motion there is no transitionend, so hide immediately.
const closePanel = (toggle: Element, panel: HTMLElement): void => {
  toggle.setAttribute('aria-expanded', 'false')
  if (reducedMotion.matches) {
    panel.setAttribute('hidden', '')
    return
  }

  panel.style.height = `${panel.scrollHeight}px`
  panel.getBoundingClientRect()
  panel.style.height = '0px'
}

sectionInit('js-footer-section', {
  onInit: (section) => {
    const ns = makeEventNamespace()
    const desktop = window.matchMedia(DESKTOP_QUERY)
    const toggles = Array.from(section.querySelectorAll(TOGGLE_SELECTOR))

    // Desktop shows every column: the toggles stay in the heading but are
    // forced open and aria-disabled, per the APG accordion pattern.
    const applyLayout = (): void => {
      for (const toggle of toggles) {
        const panel = getPanel(section, toggle)
        if (!panel) continue

        panel.style.removeProperty('height')
        if (desktop.matches) {
          toggle.setAttribute('aria-expanded', 'true')
          toggle.setAttribute('aria-disabled', 'true')
          panel.removeAttribute('hidden')
        } else {
          toggle.setAttribute('aria-expanded', 'false')
          toggle.removeAttribute('aria-disabled')
          panel.setAttribute('hidden', '')
        }
      }
    }

    ns.addDelegatedEventListener(
      section,
      TOGGLE_SELECTOR,
      'click',
      (toggle) => {
        if (desktop.matches) return
        const panel = getPanel(section, toggle)
        if (!panel) return

        if (toggle.getAttribute('aria-expanded') === 'true') {
          closePanel(toggle, panel)
        } else {
          openPanel(toggle, panel)
        }
      }
    )

    ns.addDelegatedEventListener(
      section,
      '.js-footer-accordion-panel',
      'transitionend',
      (panel, event) => {
        if (!(panel instanceof HTMLElement) || event.target !== panel) return
        const toggle = section.querySelector(
          `[aria-controls="${CSS.escape(panel.id)}"]`
        )
        if (toggle?.getAttribute('aria-expanded') === 'true') {
          // Auto height keeps the panel correct when the viewport reflows.
          panel.style.removeProperty('height')
        } else {
          panel.setAttribute('hidden', '')
          panel.style.removeProperty('height')
        }
      }
    )

    desktop.addEventListener('change', applyLayout)
    applyLayout()

    return () => {
      ns.destroy()
      desktop.removeEventListener('change', applyLayout)
    }
  },
})
