import type { Cart } from '../../cart/api'
import { subscribeToCart } from '../../cart/api'
import { themeConfig } from '../../themeConfig'
import {
  cardProductId,
  fetchProductCards,
  fetchRecommendedCards,
} from '../card-feed'
import type { RecommendationIntent } from '../card-feed'
import { readRecentlyViewed } from '../recently-viewed/storage'
import { visibleCards } from './visible'

const LIST = '[data-upsell-list]'

const intentOf = (value: string | undefined): RecommendationIntent =>
  value === 'related' ? 'related' : 'complementary'

const fill = (list: HTMLElement, cards: HTMLElement[]): void => {
  list.querySelector('[data-rail-track]')?.replaceChildren(...cards)
}

// Fills and filters the cart drawer's upsell lists: recommendations for the
// newest cart line, recently viewed from storage, best sellers from Liquid.
export const initCartUpsell = (section: HTMLElement): (() => void) => {
  const upsell = section.querySelector<HTMLElement>('.js-cart-upsell')
  if (!upsell) return () => undefined

  const limit = Number(upsell.dataset.limit) || 6
  const intent = intentOf(upsell.dataset.intent)
  const recommendations = upsell.querySelector<HTMLElement>(
    '[data-upsell-list="recommendations"]'
  )
  const recentlyViewed = upsell.querySelector<HTMLElement>(
    '[data-upsell-list="recently-viewed"]'
  )
  let active = true
  let recommendedFor: number | null = null
  let recentLoaded = false
  let latest: Cart | undefined
  // Lists waiting on their first cards show placeholders, so the desktop
  // column opens with the cart instead of after the fetch.
  const pending = new Set<HTMLElement>()

  const refresh = (): void => {
    const cart = latest
    const inCart = new Set((cart?.items ?? []).map((item) => item.product_id))
    let anyVisible = false
    upsell.querySelectorAll<HTMLElement>(LIST).forEach((list) => {
      const items = Array.from(
        list.querySelectorAll<HTMLElement>('[data-rail-track] > li')
      )
      const visible = visibleCards(items.map(cardProductId), inCart, limit)
      items.forEach((item, i) => {
        item.hidden = !visible[i]
      })
      const loading = pending.has(list) && !visible.some(Boolean)
      list.toggleAttribute('data-loading', loading)
      list.setAttribute('aria-busy', String(loading))
      list.hidden = !visible.some(Boolean) && !loading
      anyVisible ||= !list.hidden
    })
    upsell.hidden = !cart || cart.item_count === 0 || !anyVisible
  }

  const load = (cards: Promise<HTMLElement[]>, list: HTMLElement): void => {
    pending.add(list)
    cards
      .then((items) => {
        if (active) fill(list, items)
      })
      .finally(() => {
        pending.delete(list)
        if (active) refresh()
      })
      .catch((error: unknown) => {
        console.error(`${themeConfig.themeName} Cart upsell:`, error)
      })
  }

  const unsubscribe = subscribeToCart((cart) => {
    latest = cart
    if (!cart) return
    // Shopify lists the most recently added line first.
    const newest = cart.items[0]?.product_id ?? null
    if (recommendations && newest !== null && newest !== recommendedFor) {
      recommendedFor = newest
      // Ask for extra: products already in the cart are filtered out.
      const count = limit + cart.items.length
      load(fetchRecommendedCards(newest, count, intent), recommendations)
    }
    if (recentlyViewed && !recentLoaded && cart.item_count > 0) {
      recentLoaded = true
      const handles = readRecentlyViewed()
        .slice(0, limit + cart.items.length)
        .map((product) => product.handle)
      if (handles.length > 0) load(fetchProductCards(handles), recentlyViewed)
    }
    refresh()
  })

  return () => {
    active = false
    unsubscribe()
  }
}
