import { sectionInit } from '../../core/sections-manager/section-initializer.js'
import { themeConfig } from '../../core/themeConfig.js'
import {
  fetchProductCards,
  fetchRecommendedCards,
} from '../../core/features/card-feed/index.js'
import { readRecentlyViewed } from '../../core/features/recently-viewed/storage.js'

const intentOf = (value: string | undefined) =>
  value === 'complementary' ? 'complementary' : 'related'

sectionInit('js-recommendation-tabs-section', {
  onInit: (section) => {
    const root = section.querySelector<HTMLElement>('[data-rail-tabs]')
    if (!root) return
    let active = true

    const productId = Number(root.dataset.productId) || null
    const limit = Number(root.dataset.limit) || 10
    const recent = readRecentlyViewed(productId ? [productId] : [])
    // Off product pages, recommend from the last product the shopper viewed.
    const seed = productId ?? recent[0]?.id ?? null

    const fill = (tabId: string, cards: Promise<HTMLElement[]> | null) => {
      const tab = root.querySelector<HTMLElement>(`[data-rail-tab="${tabId}"]`)
      const track = tab?.querySelector<HTMLElement>('[data-rail-track]')
      if (!tab || !track) return Promise.resolve()
      if (!cards) {
        tab.remove()
        return Promise.resolve()
      }
      return cards
        .then((items) => {
          if (!active) return
          // Cards are shared with the cart upsell, which keeps its buttons
          for (const item of items) {
            item
              .querySelectorAll('[data-upsell-action]')
              .forEach((action) => action.remove())
          }
          if (items.length === 0) tab.remove()
          else track.replaceChildren(...items)
        })
        .catch((error: unknown) => {
          console.error(`${themeConfig.themeName} Rail tabs:`, error)
          tab.remove()
        })
    }

    void Promise.all([
      fill(
        'recommendations',
        seed
          ? fetchRecommendedCards(seed, limit, intentOf(root.dataset.intent))
          : null
      ),
      fill(
        'recent',
        recent.length > 0
          ? fetchProductCards(
              recent.slice(0, limit).map((viewed) => viewed.handle)
            )
          : null
      ),
    ]).then(() => {
      if (active && !root.querySelector('[data-rail-tab]'))
        section.hidden = true
    })

    return () => {
      active = false
    }
  },
})
