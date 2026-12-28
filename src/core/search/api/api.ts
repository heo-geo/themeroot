import {
  PredictiveSearchSchema,
  SearchApiError,
  SearchErrorSchema,
} from './types'
import type { PredictiveSearchResults } from './types'
import { getRootUrl } from '../../utils/routes'

export type SuggestOptions = {
  limit: number
}

const toResults = async (res: Response): Promise<PredictiveSearchResults> => {
  if (!res.ok) {
    let message = res.statusText
    try {
      const body: unknown = await res.json()
      const parsed = SearchErrorSchema.safeParse(body)
      if (parsed.success) message = parsed.data.description
    } catch {
      // Non-JSON error body: keep statusText.
    }
    throw new SearchApiError(res.status, message)
  }

  const data: unknown = await res.json()
  const result = PredictiveSearchSchema.safeParse(data)
  if (!result.success) {
    throw new Error(`Predictive search parse error: ${result.error.message}`)
  }
  const { queries, products, collections, articles, pages } =
    result.data.resources.results
  return { queries, products, collections, articles, pages }
}

export const searchApi = {
  suggest: (
    term: string,
    { limit }: SuggestOptions,
    signal?: AbortSignal
  ): Promise<PredictiveSearchResults> => {
    const params = new URLSearchParams({
      q: term,
      'resources[type]': 'query,product,collection,article,page',
      'resources[limit]': String(limit),
      // Shopify applies the limit to all types combined by default, so one
      // suggestion, collection and article left a single product slot.
      'resources[limit_scope]': 'each',
      'resources[options][unavailable_products]': 'last',
    })

    return fetch(`${getRootUrl()}search/suggest.json?${params.toString()}`, {
      headers: { Accept: 'application/json' },
      signal,
    }).then(toResults)
  },
}
