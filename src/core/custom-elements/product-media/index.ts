import { z } from 'zod'
import { themeConfig } from '../../themeConfig'
import { readProductSelect } from '../../utils/events/themeEvents'
import { getLocaleString } from '../../utils/locale/getLocaleString'
import { RAIL_CHANGE_EVENT, ScrollRail } from '../scroll-rail'

const DESKTOP = '(min-width: 1024px)'

// Variant id → the key of its `tr_theme.assets` set ('' for none).
const VariantMediaMap = z.record(z.string(), z.string())

// The gallery from tr-snippet-product-media-gallery: thumbnails, on-demand
// video/3D, and the selected variant's image
class ProductMedia extends HTMLElement {
  private abort: AbortController | null = null

  connectedCallback(): void {
    this.abort = new AbortController()
    const { signal } = this.abort
    const rail = this.rail()

    this.addEventListener('click', (event) => this.onClick(event), { signal })
    rail?.addEventListener(
      RAIL_CHANGE_EVENT,
      (event) => {
        if (
          event instanceof CustomEvent &&
          typeof event.detail?.index === 'number'
        ) {
          this.setCurrent(event.detail.index)
        }
      },
      { signal }
    )

    // The product form sits in the same section and announces variant picks.
    const scope = this.closest('.shopify-section') ?? document
    scope.addEventListener(
      themeConfig.themeEvents.productSelect,
      (event) => {
        const detail = readProductSelect(event)
        if (!detail || String(detail.product.id) !== this.dataset.productId) {
          return
        }
        if (detail.variant && this.swapVariantMedia(detail.variant.id)) return
        const mediaId = detail.variant?.featured_media?.id
        if (mediaId != null) this.showMedia(String(mediaId))
      },
      { signal }
    )

    this.classList.add('is-ready')
  }

  disconnectedCallback(): void {
    this.abort?.abort()
    this.abort = null
    this.classList.remove('is-ready')
  }

  private rail(): ScrollRail | null {
    const rail = this.querySelector('tr-scroll-rail')
    return rail instanceof ScrollRail ? rail : null
  }

  private items(): HTMLElement[] {
    return Array.from(this.querySelectorAll<HTMLElement>('[data-media-id]'))
  }

  private onClick(event: Event): void {
    if (!(event.target instanceof Element)) return
    const target = event.target

    const thumb = target.closest<HTMLElement>('[data-thumb-index]')
    if (thumb) {
      this.rail()?.scrollToIndex(Number(thumb.dataset.thumbIndex))
      return
    }

    const play = target.closest<HTMLElement>('[data-media-play]')
    if (play) this.loadDeferred(play)
  }

  private setCurrent(index: number): void {
    const counter = this.querySelector('[data-media-counter]')
    if (counter) counter.textContent = String(index + 1)
    this.querySelectorAll<HTMLElement>('[data-thumb-index]').forEach(
      (thumb) => {
        if (Number(thumb.dataset.thumbIndex) === index) {
          thumb.setAttribute('aria-current', 'true')
        } else {
          thumb.removeAttribute('aria-current')
        }
      }
    )
    // A video scrolled out of view keeps playing otherwise.
    this.items().forEach((item, i) => {
      if (i === index) return
      item.querySelectorAll('video').forEach((video) => video.pause())
    })
  }

  private variantKey(variantId: number): string | null {
    const map = this.querySelector('script[data-variant-media-map]')
    if (!map?.textContent) return null
    try {
      const parsed = VariantMediaMap.safeParse(JSON.parse(map.textContent))
      return parsed.success ? (parsed.data[String(variantId)] ?? null) : null
    } catch (error) {
      console.error(`${themeConfig.themeName} Variant media map:`, error)
      return null
    }
  }

  // Replaces the previous variant's `tr_theme.assets` slides and thumbnails
  // with the new variant's. Returns false when the variant has no files of
  // its own, so the caller falls back to its featured image.
  private swapVariantMedia(variantId: number): boolean {
    const key = this.variantKey(variantId)
    if (key === null) return false
    if (key !== this.dataset.variantKey) {
      const template = Array.from(
        this.querySelectorAll<HTMLTemplateElement>(
          'template[data-variant-media]'
        )
      ).find((t) => t.dataset.variantMedia === key)
      const content = template?.content
      this.querySelectorAll('[data-variant-slide]').forEach((node) =>
        node.remove()
      )
      const track = this.querySelector('[data-rail-track]')
      const thumbs = this.querySelector('.product-media__thumbs')
      const slides = content?.querySelector('[data-variant-slides]')
      const thumbItems = content?.querySelector('[data-variant-thumbs]')
      if (track && slides) {
        track.prepend(...document.importNode(slides, true).children)
      }
      if (thumbs && thumbItems) {
        thumbs.prepend(...document.importNode(thumbItems, true).children)
      }
      this.dataset.variantKey = key
      this.renumber()
    }
    if (key === '') return false
    // The rail re-reads its items after this task, so scroll by element.
    const first = this.items()[0]
    if (first) this.rail()?.scrollToItem(first)
    this.setCurrent(0)
    return true
  }

  // Thumbnail indexes, labels and the counter follow the new slide count.
  private renumber(): void {
    const count = this.items().length
    this.querySelectorAll<HTMLElement>('[data-thumb-index]').forEach(
      (thumb, index) => {
        thumb.dataset.thumbIndex = String(index)
        thumb.setAttribute(
          'aria-label',
          getLocaleString('products.media.show_media', {
            replacements: { index: String(index + 1) },
            fallback: `Show media ${index + 1}`,
          })
        )
      }
    )
    const total = this.querySelector('[data-media-total]')
    if (total) total.textContent = String(count)
    this.querySelectorAll<HTMLElement>(
      '[data-media-arrows], .product-media__thumbs, .product-media__counter'
    ).forEach((node) => {
      node.hidden = count < 2
    })
  }

  private showMedia(mediaId: string): void {
    const item = this.items().find((i) => i.dataset.mediaId === mediaId)
    const rail = this.rail()
    if (!item || !rail) return
    const stacked =
      rail.dataset.stackFrom === 'desktop' && window.matchMedia(DESKTOP).matches
    if (stacked) {
      // Stacked: the variant's media takes the lead slot; the page stays put.
      item.parentElement?.prepend(item)
      return
    }
    rail.scrollToItem(item)
  }

  private loadDeferred(button: HTMLElement): void {
    const container = button.closest<HTMLElement>('[data-deferred-media]')
    const template = container?.querySelector('template')
    if (!container || !template) return
    container.replaceChildren(document.importNode(template.content, true))
    container.classList.add('is-loaded')

    const media = container.querySelector('video, iframe, model-viewer')
    if (media instanceof HTMLElement) {
      media.setAttribute('tabindex', '-1')
      media.focus()
    }
    if (container.dataset.deferredMedia === 'model')
      this.setupModelViewer(container)
  }

  private setupModelViewer(container: HTMLElement): void {
    const viewer = container.querySelector('model-viewer')
    const shopify = window.Shopify
    if (!viewer || !shopify?.loadFeatures) return
    shopify.loadFeatures([
      {
        name: 'model-viewer-ui',
        version: '1.0',
        onLoad: (errors) => {
          const ModelViewerUI = window.Shopify?.ModelViewerUI
          if (errors || !ModelViewerUI) return
          new ModelViewerUI(viewer)
        },
      },
    ])
  }
}

export const registerProductMedia = (): void => {
  if (customElements.get('tr-product-media')) return
  customElements.define('tr-product-media', ProductMedia)
}
