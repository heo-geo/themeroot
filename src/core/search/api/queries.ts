import { QueryObserver, keepPreviousData } from '@tanstack/query-core'
import { queryClient } from '../../query/client'
import { searchApi } from './api'
import type { PredictiveSearchResults } from './types'

export const MIN_SEARCH_TERM_LENGTH = 2

export const searchKeys = {
  all: ['predictive-search'] as const,
  suggest: (term: string, limit: number) =>
    [...searchKeys.all, term, limit] as const,
} as const

const normalizeTerm = (term: string): string => term.trim().toLowerCase()

export const predictiveSearchQueryOptions = (term: string, limit: number) =>
  ({
    queryKey: searchKeys.suggest(normalizeTerm(term), limit),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      searchApi.suggest(normalizeTerm(term), { limit }, signal),
    staleTime: 1000 * 60,
    placeholderData: keepPreviousData,
    enabled: normalizeTerm(term).length >= MIN_SEARCH_TERM_LENGTH,
  }) as const

export const observePredictiveSearch = (
  limit: number,
  callback: (
    results: PredictiveSearchResults | undefined,
    isFetching: boolean,
    isError: boolean
  ) => void
): { setTerm: (term: string) => void; unsubscribe: () => void } => {
  const observer = new QueryObserver<PredictiveSearchResults>(
    queryClient,
    predictiveSearchQueryOptions('', limit)
  )
  const unsubscribe = observer.subscribe((result) => {
    callback(result.data, result.isFetching, result.isError)
  })

  return {
    // The superseded query loses its observer; because queryFn consumes
    // `signal`, TanStack aborts it.
    setTerm: (term) =>
      observer.setOptions(predictiveSearchQueryOptions(term, limit)),
    unsubscribe,
  }
}
