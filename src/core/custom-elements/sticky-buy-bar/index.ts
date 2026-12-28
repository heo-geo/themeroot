import { themeConfig } from '../../themeConfig'
import { readProductSelect } from '../../utils/events/themeEvents'
import { formatMoney } from '../../utils/money'

const SHOWN_CLASS = 'has-sticky-buy-bar'
const BAR_SHOWN_CLASS = 'is-shown'
const DESKTOP_QUERY = '(min-width: 1024px)'

/**
 * Phone and tablet bar that repeats the product's buy button once the main
 * one has scrolled away. It submits the main product form, so adding to the
 * cart keeps one code path, and follows the variant the form selects.
 */
class StickyBuyBar extends HTMLElement {
  private observer: IntersectionObserver | null = null
  private scope: Element | null = null
  private form: HTMLFormElement | null = null
  private passed = false
  private readonly desktop = window.matchMedia(DESKTOP_QUERY)

  private onSelect = (event: Event): void => {
    const detail = readProductSelect(event)
    if (!detail || String(detail.product.id) !== this.dataset.productId) return
    const variant = detail.variant
    const label = this.querySelector<HTMLElement>('[data-sticky-variant]')
    const price = this.querySelector<HTMLElement>('[data-sticky-price]')
    const button = this.querySelector<HTMLButtonElement>('[data-sticky-add]')
    if (label) label.textContent = variant?.title ?? ''
    if (price && variant) price.textContent = formatMoney(variant.price)
    if (button) button.disabled = !variant?.available
  }

  private onClick = (): void => {
    const form = this.form
    if (!form) return
    const submit = form.querySelector<HTMLButtonElement>('[type="submit"]')
    form.requestSubmit(submit ?? undefined)
  }

  private update = (): void => {
    const show = this.passed && !this.desktop.matches
    this.classList.toggle(BAR_SHOWN_CLASS, show)
    document.documentElement.classList.toggle(SHOWN_CLASS, show)
    document.documentElement.style.setProperty(
      '--sticky-buy-bar-height',
      show ? `${this.offsetHeight}px` : '0px'
    )
  }

  connectedCallback(): void {
    this.scope = this.closest('.shopify-section')
    this.form =
      this.scope?.querySelector<HTMLFormElement>('[data-product-form]') ?? null
    const target =
      this.form?.querySelector('[type="submit"]') ?? this.form ?? null
    if (!target) return
    // Laid out from now on so it can slide in; CSS keeps it invisible.
    this.hidden = false

    // Shown only after the shopper scrolls past the button, not before it.
    this.observer = new IntersectionObserver(([entry]) => {
      if (!entry) return
      this.passed = !entry.isIntersecting && entry.boundingClientRect.bottom < 0
      this.update()
    })
    this.observer.observe(target)
    this.scope?.addEventListener(
      themeConfig.themeEvents.productSelect,
      this.onSelect
    )
    this.querySelector('[data-sticky-add]')?.addEventListener(
      'click',
      this.onClick
    )
    this.desktop.addEventListener('change', this.update)
  }

  disconnectedCallback(): void {
    this.observer?.disconnect()
    this.observer = null
    this.scope?.removeEventListener(
      themeConfig.themeEvents.productSelect,
      this.onSelect
    )
    this.querySelector('[data-sticky-add]')?.removeEventListener(
      'click',
      this.onClick
    )
    this.desktop.removeEventListener('change', this.update)
    this.classList.remove(BAR_SHOWN_CLASS)
    this.hidden = true
    document.documentElement.classList.remove(SHOWN_CLASS)
    document.documentElement.style.removeProperty('--sticky-buy-bar-height')
  }
}

export const registerStickyBuyBar = (): void => {
  if (customElements.get('tr-sticky-buy-bar')) return
  customElements.define('tr-sticky-buy-bar', StickyBuyBar)
}
