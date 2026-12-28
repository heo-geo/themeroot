import type { RecommendationIntent } from './index'

type CardFetcher = (
  productId: number,
  limit: number,
  intent: RecommendationIntent
) => Promise<HTMLElement[]>

/**
 * Complementary recommendations need Search & Discovery data and come back
 * empty on a fresh store, so an empty complementary answer retries as related.
 */
export const withRelatedFallback =
  (fetcher: CardFetcher): CardFetcher =>
  async (productId, limit, intent) => {
    const cards = await fetcher(productId, limit, intent)
    return cards.length === 0 && intent === 'complementary'
      ? fetcher(productId, limit, 'related')
      : cards
  }
