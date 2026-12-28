import { queryClient } from '../../../core/query/client'
import { getRootUrl } from '../../../core/utils/routes'
import { fetchQuickShopSection } from './fetch-product-section'

const quickShopKeys = {
  all: ['quick-shop-section'] as const,
  detail: (productHandle: string) =>
    [...quickShopKeys.all, getRootUrl(), productHandle] as const,
}

const quickShopQueryOptions = (productHandle: string) => ({
  queryKey: quickShopKeys.detail(productHandle),
  queryFn: ({ signal }: { signal: AbortSignal }) =>
    fetchQuickShopSection(productHandle, signal),
  staleTime: 1000 * 60,
})

export const fetchQuickShopProduct = (productHandle: string): Promise<string> =>
  queryClient.fetchQuery(quickShopQueryOptions(productHandle))

export const prefetchQuickShopProduct = (
  productHandle: string
): Promise<void> => fetchQuickShopProduct(productHandle).then(() => undefined)

export const cancelQuickShopProduct = (productHandle: string): Promise<void> =>
  queryClient.cancelQueries({ queryKey: quickShopKeys.detail(productHandle) })
