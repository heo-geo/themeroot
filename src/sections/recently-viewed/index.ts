import { sectionInit } from '../../core/sections-manager/section-initializer.js'
import { themeConfig } from '../../core/themeConfig.js'
import { fetchProductCards } from '../../core/features/card-feed/index.js'
import { readRecentlyViewed } from '../../core/features/recently-viewed/storage.js'

sectionInit('js-recently-viewed-section', {
  onInit: (section) => {
    const root = section.querySelector<HTMLElement>('[data-recently-viewed]')
    const track = section.querySelector<HTMLElement>('[data-rail-track]')
    if (!root || !track) return
    let active = true

    const excludeId = Number(root.dataset.excludeId)
    const limit = Number(root.dataset.limit) || 8
    const handles = readRecentlyViewed(excludeId ? [excludeId] : [])
      .slice(0, limit)
      .map((product) => product.handle)

    if (handles.length > 0) {
      fetchProductCards(handles)
        .then((cards) => {
          if (!active) return
          // Cards are shared with the cart upsell, which keeps its buttons
          for (const card of cards) {
            card
              .querySelectorAll('[data-upsell-action]')
              .forEach((action) => action.remove())
          }
          track.replaceChildren(...cards)
        })
        .catch((error: unknown) => {
          console.error(`${themeConfig.themeName} Recently viewed:`, error)
        })
    }

    return () => {
      active = false
    }
  },
})
