import { initProductCard } from '../../features/product-card/initProductCard'

class ProductCard extends HTMLElement {
  private cleanup: (() => void) | null = null

  connectedCallback(): void {
    this.cleanup = initProductCard(this)
  }

  disconnectedCallback(): void {
    this.cleanup?.()
    this.cleanup = null
  }
}

export const registerProductCard = (): void => {
  if (customElements.get('tr-product-card')) return
  customElements.define('tr-product-card', ProductCard)
}
