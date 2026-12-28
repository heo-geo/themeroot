import { themeConfig } from '../../themeConfig'
import { readProductSelect } from '../../utils/events/themeEvents'

// Shows the SKU of the variant the product form in the same section selects
class ProductSku extends HTMLElement {
  private abort: AbortController | null = null

  connectedCallback(): void {
    this.abort = new AbortController()
    const scope = this.closest('.shopify-section') ?? document
    scope.addEventListener(
      themeConfig.themeEvents.productSelect,
      (event) => {
        const detail = readProductSelect(event)
        if (!detail || String(detail.product.id) !== this.dataset.productId) {
          return
        }
        const sku = detail.variant?.sku ?? ''
        const value = this.querySelector('[data-sku-value]')
        if (value) value.textContent = sku
        this.hidden = sku === ''
      },
      { signal: this.abort.signal }
    )
  }

  disconnectedCallback(): void {
    this.abort?.abort()
    this.abort = null
  }
}

export const registerProductSku = (): void => {
  if (customElements.get('tr-product-sku')) return
  customElements.define('tr-product-sku', ProductSku)
}
