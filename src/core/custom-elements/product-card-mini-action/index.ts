import { ProductDataSchema } from '../../schemas/product'
import type { Variant } from '../../schemas/product'
import { addToCart } from '../../cart/api/mutations'
import { addToCartErrorMessage } from '../../features/add-to-cart/errorMessage'
import { getLocaleString } from '../../utils/locale/getLocaleString'
import { themeConfig } from '../../themeConfig'
import { localizeUrl } from '../../utils/routes'
import {
  isQuickShopEnabled,
  openQuickShop,
  prefetchQuickShop,
} from '../../features/quick-shop/events'
import { hasRealOptions } from '../../features/product-form/options'

const ERROR_MS = 4000

const QUICK_SHOP_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="color: var(--tr-icon-color, currentColor)"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" /><line x1="3" y1="6" x2="21" y2="6" /><path d="M16 10a4 4 0 0 1-8 0" /></svg>`

// Product Card Mini's button: adds a single-variant product to the cart; for a
// product with options it's View options, which opens quick shop (or the
// product page when Enable quick shop is off).
class ProductCardMiniAction extends HTMLElement {
  private button: HTMLButtonElement | null = null
  // An icon button shows no text, so a failed add is announced here.
  private alert: HTMLElement | null = null
  private error = ''
  private loading = false
  private added = false
  private addedTimer: number | undefined
  private productTitle = ''
  private variant: Variant | null = null
  private hasOptions = false
  private handle = ''
  private handleClick = () => this.onClick()
  private handleIntent = () => {
    if (this.hasOptions) prefetchQuickShop(this.handle)
  }

  connectedCallback(): void {
    const script = this.querySelector('.js-product-card-mini-data')
    let raw: unknown = {}
    try {
      raw = script?.textContent ? JSON.parse(script.textContent) : {}
    } catch (err) {
      console.error(
        `${themeConfig.themeName} Unable to parse product-card-mini-action data:`,
        err
      )
      return
    }

    const result = ProductDataSchema.safeParse(raw)
    if (!result.success) {
      console.error(
        `${themeConfig.themeName} Invalid product-card-mini-action data:`,
        result.error
      )
      return
    }

    const data = result.data
    this.productTitle = data.title
    this.handle = data.handle
    this.hasOptions = hasRealOptions(data)
    this.variant = data.selected_or_first_available_variant

    this.button = document.createElement('button')
    this.button.type = 'button'
    this.button.className = 'tr-block-product-card-action-button'
    this.button.innerHTML = `${QUICK_SHOP_ICON_SVG}<span class="visually-hidden"></span>`
    this.insertBefore(this.button, this.firstChild)
    this.alert = document.createElement('span')
    this.alert.className = 'visually-hidden'
    this.alert.setAttribute('role', 'alert')
    this.button.after(this.alert)
    this.updateState()

    if (this.hasOptions && isQuickShopEnabled()) {
      this.button.setAttribute('aria-haspopup', 'dialog')
    }
    this.button.addEventListener('click', this.handleClick)
    this.button.addEventListener('pointerenter', this.handleIntent)
    this.button.addEventListener('focus', this.handleIntent)
  }

  disconnectedCallback(): void {
    this.button?.removeEventListener('click', this.handleClick)
    this.button?.removeEventListener('pointerenter', this.handleIntent)
    this.button?.removeEventListener('focus', this.handleIntent)
    window.clearTimeout(this.addedTimer)
    this.alert?.remove()
    this.alert = null
    this.button?.remove()
    this.button = null
  }

  private label(): string {
    if (this.hasOptions) {
      const view = getLocaleString('products.form.view_options', {
        fallback: 'View options',
      })
      return `${view}: ${this.productTitle}`
    }
    if (this.loading) {
      return getLocaleString('products.form.adding', { fallback: 'Adding...' })
    }
    if (this.error) return this.error
    if (!this.variant?.available) {
      return getLocaleString('products.form.sold_out', {
        fallback: 'Sold out',
      })
    }
    if (this.added) {
      return getLocaleString('products.form.added', { fallback: 'Added' })
    }
    const add = getLocaleString('products.form.add_to_cart', {
      fallback: 'Add to cart',
    })
    return `${add}: ${this.productTitle}`
  }

  private updateState(): void {
    if (!this.button) return
    const label = this.label()
    this.button.disabled = !this.hasOptions && !this.variant?.available
    // aria-disabled while adding: disabling the focused button drops focus.
    this.button.setAttribute('aria-disabled', String(this.loading))
    this.button.setAttribute('aria-busy', String(this.loading))
    this.button.setAttribute('aria-label', label)
    if (this.added) this.button.dataset.added = ''
    else delete this.button.dataset.added
    if (this.error) {
      this.button.dataset.error = ''
      this.button.title = this.error
    } else {
      delete this.button.dataset.error
      this.button.removeAttribute('title')
    }
    if (this.alert) this.alert.textContent = this.error
    const span = this.button.querySelector('.visually-hidden')
    if (span) span.textContent = label
  }

  private onClick(): void {
    if (this.hasOptions && this.button) {
      if (isQuickShopEnabled()) openQuickShop(this.handle, this.button)
      else window.location.assign(localizeUrl(`/products/${this.handle}`))
      return
    }
    if (!this.variant?.available || this.loading) return

    this.loading = true
    this.error = ''
    window.clearTimeout(this.addedTimer)
    this.updateState()
    void addToCart(this.variant.id)
      .then(() => {
        this.added = true
        this.addedTimer = window.setTimeout(() => {
          this.added = false
          this.updateState()
        }, 2000)
      })
      .catch((err: unknown) => {
        console.error(
          `${themeConfig.themeName} Unable to add product to cart:`,
          err
        )
        this.error = addToCartErrorMessage(err)
        this.addedTimer = window.setTimeout(() => {
          this.error = ''
          this.updateState()
        }, ERROR_MS)
      })
      .finally(() => {
        this.loading = false
        this.updateState()
      })
  }
}

export const registerProductCardMiniAction = (): void => {
  if (customElements.get('tr-product-card-mini-action')) return
  customElements.define('tr-product-card-mini-action', ProductCardMiniAction)
}
