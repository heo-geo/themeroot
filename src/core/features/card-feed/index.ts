import { getRootUrl } from '../../utils/routes'
import { fetchSectionDocument } from '../../utils/sections/fetchSectionDocument'
import { withRelatedFallback } from './fallback'

const SECTION = 'tr-section-card-feed'

const cache = new Map<string, Promise<HTMLElement[]>>()

const fetchCards = (url: string): Promise<HTMLElement[]> => {
  const cached = cache.get(url)
  if (cached) return cached
  const pending = fetchSectionDocument(
    url,
    SECTION,
    new AbortController().signal
  ).then((doc) =>
    Array.from(doc.querySelectorAll<HTMLElement>('[data-card-feed] > li'))
  )
  void pending.catch(() => cache.delete(url))
  cache.set(url, pending)
  return pending
}

const imported = (items: HTMLElement[]): HTMLElement[] =>
  items.map((item) => document.importNode(item, true))

// One request per product, in parallel; products that no longer exist are
// skipped and the rest keep the order they were asked in.
export const fetchProductCards = async (
  handles: string[]
): Promise<HTMLElement[]> => {
  const results = await Promise.allSettled(
    handles.map((handle) =>
      fetchCards(`${getRootUrl()}products/${encodeURIComponent(handle)}`)
    )
  )
  return imported(
    results.flatMap((result) =>
      result.status === 'fulfilled' ? result.value : []
    )
  )
}

export type RecommendationIntent = 'related' | 'complementary'

export const recommendationsUrl = (
  productId: number,
  limit: number,
  intent: RecommendationIntent
): string =>
  `${getRootUrl()}recommendations/products?product_id=${productId}&limit=${limit}&intent=${intent}`

export const fetchRecommendationCards = async (
  productId: number,
  limit: number,
  intent: RecommendationIntent
): Promise<HTMLElement[]> =>
  imported(await fetchCards(recommendationsUrl(productId, limit, intent)))

/** fetchRecommendationCards that retries an empty complementary answer as related. */
export const fetchRecommendedCards = withRelatedFallback(
  fetchRecommendationCards
)

export const cardProductId = (item: Element): number =>
  Number(item.getAttribute('data-product-id'))
