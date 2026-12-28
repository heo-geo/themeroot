import { QueryObserver } from '@tanstack/query-core'
import { queryClient } from '../../query/client'
import { cartApi } from './api'
import { onCartMutation } from '../../utils/events/themeEvents'
import type { Cart } from './types'

export const cartKeys = {
  all: ['cart'] as const,
} as const

export const cartQueryOptions = {
  queryKey: cartKeys.all,
  queryFn: cartApi.get,
} as const

export const fetchCart = (): Promise<Cart> =>
  queryClient.fetchQuery(cartQueryOptions)

export const subscribeToCart = (
  callback: (
    cart: Cart | undefined,
    isLoading: boolean,
    isFetching: boolean,
    isError: boolean
  ) => void
): (() => void) => {
  const observer = new QueryObserver<Cart>(queryClient, cartQueryOptions)
  const unsubscribeObserver = observer.subscribe((result) => {
    callback(result.data, result.isPending, result.isFetching, result.isError)
  })

  // Each bundle has its own QueryClient (see query/client.ts); sync from the
  // cart bus so this observer sees other bundles' mutations.
  const offMutation = onCartMutation(({ result }) => {
    void result
      .then((cart) => queryClient.setQueryData(cartKeys.all, cart))
      // A refused change can still apply in part: re-read what Shopify kept.
      .catch(() => queryClient.invalidateQueries({ queryKey: cartKeys.all }))
      .catch(() => undefined)
  })

  return () => {
    unsubscribeObserver()
    offMutation()
  }
}
