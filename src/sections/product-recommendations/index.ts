import { sectionInit } from '../../core/sections-manager/section-initializer.js'
import { themeConfig } from '../../core/themeConfig.js'
import { fetchSectionDocument } from '../../core/utils/sections/fetchSectionDocument.js'
import { readRecentlyViewed } from '../../core/features/recently-viewed/storage.js'

const ROOT = '[data-recommendations]'

// Shopify only computes recommendations on the recommendations endpoint, so
// the section fetches itself from it when it nears the viewport: for the
// product page's product, or elsewhere the last product viewed. Liquid
// already rendered the fallback collection, kept when nothing comes back.
sectionInit('js-product-recommendations-section', {
  onInit: (section) => {
    const root = section.querySelector<HTMLElement>(ROOT)
    const baseUrl = root?.dataset.baseUrl
    const sectionId = section.id.replace(/^shopify-section-/, '')
    if (!root || !baseUrl || !sectionId) return
    const abort = new AbortController()
    const hasFallback = root.children.length > 0

    const seed = (): number | null => {
      const productId = Number(root.dataset.productId) || null
      return productId ?? readRecentlyViewed()[0]?.id ?? null
    }

    const load = async (): Promise<void> => {
      const productId = seed()
      if (productId === null) {
        section.hidden = !hasFallback
        return
      }
      try {
        const url = `${baseUrl}&product_id=${productId}`
        const doc = await fetchSectionDocument(url, sectionId, abort.signal)
        const next = doc.querySelector(ROOT)
        if (next && next.children.length > 0) {
          root.replaceChildren(...Array.from(next.childNodes))
        } else {
          section.hidden = !hasFallback
        }
      } catch (error) {
        if (!abort.signal.aborted) {
          console.error(`${themeConfig.themeName} Recommendations:`, error)
        }
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer.disconnect()
        void load()
      },
      { rootMargin: '0px 0px 400px 0px' }
    )
    observer.observe(section)

    return () => {
      observer.disconnect()
      abort.abort()
    }
  },
})
