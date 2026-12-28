import { addToCart } from '../../cart/api/mutations'
import { themeConfig } from '../../themeConfig'
import { addToCartErrorMessage } from '../../features/add-to-cart/errorMessage'
import {
  isQuickShopEnabled,
  openQuickShop,
  prefetchQuickShop,
} from '../../features/quick-shop/events'
import { observeImageSizes } from '../../utils/images'

// Enhances tr-snippet-upsell-card: adds a single-variant product in place, or
// opens quick shop from View options (the product link stays the fallback)
class UpsellCard extends HTMLElement {
  private abort: AbortController | null = null
  private stopFitting: (() => void) | null = null
  private busy = false
  // Restores the button after an add error; a newer error restores it first.
  private clearError: (() => void) | null = null

  connectedCallback(): void {
    this.abort = new AbortController()
    const { signal } = this.abort
    // The same card sits in rails of 2 to 6 columns and in the cart drawer.
    this.stopFitting = observeImageSizes(
      Array.from(
        this.querySelectorAll<HTMLImageElement>('img.upsell-card__image')
      )
    )
    this.querySelector('[data-upsell-add]')?.addEventListener(
      'submit',
      (event) => this.onSubmit(event),
      { signal }
    )
    const options = this.querySelector<HTMLElement>('[data-upsell-options]')
    const handle = this.dataset.productHandle
    if (!options || !handle) return
    const prefetch = (): void => prefetchQuickShop(handle)
    options.addEventListener('pointerenter', prefetch, { signal })
    options.addEventListener('focus', prefetch, { signal })
    options.addEventListener(
      'click',
      (event) => {
        if (!isQuickShopEnabled()) return
        event.preventDefault()
        openQuickShop(handle, options)
      },
      { signal }
    )
  }

  disconnectedCallback(): void {
    this.abort?.abort()
    this.abort = null
    this.stopFitting?.()
    this.stopFitting = null
  }

  private onSubmit(event: Event): void {
    event.preventDefault()
    const form = event.currentTarget
    if (!(form instanceof HTMLFormElement) || this.busy) return
    const id = Number(new FormData(form).get('id'))
    const button = form.querySelector<HTMLButtonElement>('[data-upsell-button]')
    if (!id) return
    this.busy = true
    // aria-disabled, not disabled: disabling the focused button drops focus.
    button?.setAttribute('aria-disabled', 'true')
    button?.setAttribute('aria-busy', 'true')
    void addToCart(id, 1, undefined, { context: 'cart' })
      .catch((error: unknown) => {
        console.error(`${themeConfig.themeName} Upsell add:`, error)
        if (!button) return
        const message = addToCartErrorMessage(error)
        // The label span, so the icon stays; the small card shows it too.
        const target =
          button.querySelector<HTMLElement>('.upsell-card__action-label') ??
          button
        this.clearError?.()
        const label = target.innerHTML
        target.textContent = message
        button.dataset.error = ''
        // A focused button's new name isn't announced.
        const alert = document.createElement('span')
        alert.className = 'visually-hidden'
        alert.setAttribute('role', 'alert')
        button.after(alert)
        alert.textContent = message
        const timer = window.setTimeout(() => this.clearError?.(), 4000)
        this.clearError = () => {
          window.clearTimeout(timer)
          target.innerHTML = label
          delete button.dataset.error
          alert.remove()
          this.clearError = null
        }
      })
      .finally(() => {
        this.busy = false
        button?.removeAttribute('aria-disabled')
        button?.removeAttribute('aria-busy')
      })
  }
}

export const registerUpsellCard = (): void => {
  if (customElements.get('tr-upsell-card')) return
  customElements.define('tr-upsell-card', UpsellCard)
}
