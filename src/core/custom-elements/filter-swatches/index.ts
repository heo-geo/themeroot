import { resolveSwatch } from '../../utils/product/swatches'

const PENDING = '[data-swatch-fallback]'
const UNAVAILABLE = 'Filters__swatch-visual--unavailable'

// Colors filter dots that have no native Shopify swatch from the theme
// catalog or the built-in color map; re-runs whenever the filters re-render
class FilterSwatches extends HTMLElement {
  connectedCallback(): void {
    this.querySelectorAll<HTMLElement>(PENDING).forEach((visual) => {
      const swatch = resolveSwatch(
        undefined,
        visual.dataset.swatchFallback ?? ''
      )
      if (swatch?.image) {
        visual.style.backgroundImage = `url(${swatch.image})`
      } else if (swatch?.color) {
        visual.style.backgroundColor = swatch.color
      }
      visual.classList.toggle(UNAVAILABLE, !swatch)
    })
    this.classList.add('is-ready')
  }

  disconnectedCallback(): void {
    this.classList.remove('is-ready')
  }
}

export const registerFilterSwatches = (): void => {
  if (customElements.get('tr-filter-swatches')) return
  customElements.define('tr-filter-swatches', FilterSwatches)
}
