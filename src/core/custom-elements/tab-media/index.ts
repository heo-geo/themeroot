import { TABS_CHANGE_EVENT } from '../tabs/index'

const DEFAULT = '[data-tab-media-default]'
const SLOT = '[data-tab-media-slot]'
const TAB_MEDIA = ':scope > template.js-tab-media'
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

const fadeIn = (element: HTMLElement): void => {
  if (reducedMotion.matches) return
  element.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: 250,
    easing: 'ease-out',
  })
}

// The Product details section's image area: shows the open tab's own image
// (a Tab block's <template class="js-tab-media">) in place of the section's
// image, and hides itself when neither has one (data-empty).
class TabMedia extends HTMLElement {
  private abort: AbortController | null = null
  private current: HTMLTemplateElement | null = null

  connectedCallback(): void {
    this.abort = new AbortController()
    const scope = this.closest('.shopify-section') ?? this.parentElement
    scope?.addEventListener(
      TABS_CHANGE_EVENT,
      (event) => {
        if (
          event instanceof CustomEvent &&
          event.detail?.panel instanceof HTMLElement
        ) {
          this.show(event.detail.panel)
        }
      },
      { signal: this.abort.signal }
    )
    // <tr-tabs> comes first in the DOM, so it may have announced already.
    this.show(
      scope?.querySelector<HTMLElement>(
        'tr-tabs [role="tabpanel"]:not([hidden])'
      ) ?? null
    )
    this.classList.add('is-ready')
  }

  disconnectedCallback(): void {
    this.abort?.abort()
    this.abort = null
    this.current = null
    this.classList.remove('is-ready')
  }

  private show(panel: HTMLElement | null): void {
    const fallback = this.querySelector<HTMLElement>(DEFAULT)
    const slot = this.querySelector<HTMLElement>(SLOT)
    if (!fallback || !slot) return

    const template =
      panel
        ?.closest('.js-tab')
        ?.querySelector<HTMLTemplateElement>(TAB_MEDIA) ?? null
    if (template === this.current) return
    this.current = template

    if (template) {
      slot.replaceChildren(template.content.cloneNode(true))
      slot.hidden = false
      fallback.hidden = true
      this.hidden = false
      fadeIn(slot)
      return
    }
    slot.replaceChildren()
    slot.hidden = true
    fallback.hidden = false
    this.hidden = this.hasAttribute('data-empty')
    fadeIn(fallback)
  }
}

export const registerTabMedia = (): void => {
  if (customElements.get('tr-tab-media')) return
  customElements.define('tr-tab-media', TabMedia)
}
