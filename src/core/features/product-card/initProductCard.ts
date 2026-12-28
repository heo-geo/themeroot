import { z } from 'zod'
import { makeEventNamespace } from '../../utils/events/makeEventNamespace'
import { themeConfig } from '../../themeConfig'
import { readProductSelect } from '../../utils/events/themeEvents'
import { emitProductView } from '../../shopify-standard/connector/emit'
import { formatMoney } from '../../utils/money'
import { getLocaleString } from '../../utils/locale/getLocaleString'
import { cardPriceState } from './price-state'
import { initHoverImage } from './hoverImage'
import {
  CARD_IMAGE_WIDTHS,
  measuredSizes,
  observeImageSizes,
  shopifySrcset,
} from '../../utils/images'
import type { CardBadgeOptions, CardPriceState } from './price-state'
import type { Variant } from '../../schemas/product'

const { ATTR_INITIALIZED } = themeConfig.productCard
// Only browsers without srcset support load `src`.
const FALLBACK_WIDTH = 800

// Labels and style come from Theme settings > Badges via the badge's data-.
const badgeText = (state: CardPriceState, data: DOMStringMap): string => {
  if (state.badge === 'sold_out') {
    return (
      data.soldOutLabel ??
      getLocaleString('products.form.sold_out', { fallback: 'Sold out' })
    )
  }
  if (state.badge === 'low_stock' && state.lowStockQuantity !== null) {
    const quantity = String(state.lowStockQuantity)
    return data.lowStockLabel
      ? data.lowStockLabel.split('[count]').join(quantity)
      : getLocaleString('general.product_card.low_stock', {
          replacements: { quantity },
          fallback: `Last ${quantity}`,
        })
  }
  if (state.badge !== 'sale' || !state.saving) return ''
  if (data.saleStyle === 'percent') {
    const percent = String(state.saving.percent)
    return getLocaleString('general.product_card.sale_percent', {
      replacements: { percent },
      fallback: `-${percent}%`,
    })
  }
  if (data.saleStyle === 'amount') {
    const amount = formatMoney(state.saving.amount)
    return getLocaleString('general.product_card.sale_amount', {
      replacements: { amount },
      fallback: `Save ${amount}`,
    })
  }
  return (
    data.saleLabel ??
    getLocaleString('general.product_card.sale', { fallback: 'Sale' })
  )
}

const LowStockSchema = z.record(z.string(), z.number())

const parseLowStock = (
  raw: string | undefined
): Record<string, number> | undefined => {
  if (!raw) return undefined
  try {
    const result = LowStockSchema.safeParse(JSON.parse(raw))
    return result.success ? result.data : undefined
  } catch {
    return undefined
  }
}

const badgeOptions = (badge: HTMLElement | null): CardBadgeOptions => ({
  showSale: badge?.dataset.showSale !== 'false',
  showSoldOut: badge?.dataset.showSoldOut !== 'false',
  lowStock: parseLowStock(badge?.dataset.lowStock),
})

const paintBadge = (badge: HTMLElement, state: CardPriceState): void => {
  badge.hidden = state.badge === null
  badge.classList.toggle(
    'product-card-media__badge--sold-out',
    state.badge === 'sold_out'
  )
  badge.classList.toggle(
    'product-card-media__badge--low-stock',
    state.badge === 'low_stock'
  )
  badge.textContent = badgeText(state, badge.dataset)
}

/** Re-renders a tr-snippet-product-badge for the selected variant. */
export const renderBadge = (badge: HTMLElement, variant: Variant): void => {
  paintBadge(badge, cardPriceState(variant, badgeOptions(badge)))
}

export const initProductCard = (scope: Element): (() => void) => {
  const ns = makeEventNamespace()

  const isSelf =
    scope instanceof HTMLElement && scope.classList.contains('js-product-card')
  const cards: HTMLElement[] = isSelf
    ? [scope]
    : Array.from(scope.querySelectorAll<HTMLElement>('.js-product-card'))
  for (const card of cards) {
    if (card.hasAttribute(ATTR_INITIALIZED)) continue
    card.setAttribute(ATTR_INITIALIZED, 'true')
  }

  ns.addEventListener(scope, themeConfig.themeEvents.productSelect, (event) => {
    const variant = readProductSelect(event)?.variant
    const image = variant?.featured_image
    const img = scope.querySelector<HTMLImageElement>('.js-product-card-image')
    if (image && img) {
      img
        .closest('picture')
        ?.querySelectorAll('source')
        .forEach((source) => source.remove())
      if (image.width && image.height) {
        img.width = image.width
        img.height = image.height
      }
      // sizes before srcset, so the browser picks a file once
      img.sizes = measuredSizes(img) ?? img.sizes
      img.srcset = shopifySrcset(image.src, CARD_IMAGE_WIDTHS, image.width)
      const fallback = new URL(image.src, window.location.origin)
      fallback.searchParams.set('width', String(FALLBACK_WIDTH))
      img.src = fallback.toString()
    }

    if (!variant) return
    const badge = scope.querySelector<HTMLElement>('[data-card-badge]')
    const state = cardPriceState(variant, badgeOptions(badge))
    for (const price of scope.querySelectorAll<HTMLElement>(
      '.js-product-card-price'
    )) {
      const from = price.querySelector<HTMLElement>('[data-price-from]')
      if (from) from.hidden = true
      const current = price.querySelector<HTMLElement>(
        '.product-form__price-current'
      )
      if (current) current.textContent = formatMoney(state.price)
      const compare = price.querySelector<HTMLElement>('[data-price-compare]')
      if (compare) {
        compare.hidden = state.compareAtPrice === null
        compare.textContent =
          state.compareAtPrice === null ? '' : formatMoney(state.compareAtPrice)
      }
      const unit = price.querySelector<HTMLElement>('[data-unit-price]')
      if (unit && state.unitPrice !== undefined) {
        unit.hidden = state.unitPrice === null
        unit.textContent = state.unitPrice
          ? `${formatMoney(state.unitPrice.amount)}/${state.unitPrice.reference}`
          : ''
      }
    }
    if (badge) paintBadge(badge, state)
  })

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          if (!(entry.target instanceof HTMLElement)) continue
          const card = entry.target
          const product = {
            id: card.dataset.productId ?? '',
            title: card.dataset.productTitle ?? '',
            handle: card.dataset.productHandle ?? '',
          }
          emitProductView(card, product, 'collection')
          observer.unobserve(entry.target)
        }
      }
    },
    { threshold: 0.5 }
  )

  for (const card of cards) {
    observer.observe(card)
  }
  const hoverCleanups = cards.map(initHoverImage)
  const stopFitting = observeImageSizes(
    cards.flatMap((card) =>
      Array.from(
        card.querySelectorAll<HTMLImageElement>('.js-product-card-image')
      )
    )
  )

  return () => {
    hoverCleanups.forEach((cleanup) => cleanup())
    stopFitting()
    for (const card of cards) {
      card.removeAttribute(ATTR_INITIALIZED)
    }
    observer.disconnect()
    ns.destroy()
  }
}
