import type { PredictiveSearchResults } from '../../../core/search/api'

type PopularInput = {
  popularCount: number
  hasTerm: boolean
  results: PredictiveSearchResults | undefined
}

// Popular searches fill the side column before a term is typed, and after
// one when the results have no suggestions or collection, article or page
// links (only products, or nothing).
export const shouldShowPopular = ({
  popularCount,
  hasTerm,
  results,
}: PopularInput): boolean => {
  if (popularCount === 0) return false
  if (!hasTerm) return true
  if (!results) return false
  return (
    results.queries.length === 0 &&
    results.collections.length === 0 &&
    results.articles.length === 0 &&
    results.pages.length === 0
  )
}
