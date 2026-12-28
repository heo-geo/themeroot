import { getRootUrl } from '../../../core/utils/routes'

const QUICK_SHOP_SECTION_ID = 'tr-section-product-main-quick-shop'
const QUICK_SHOP_VIEW = 'quick-shop'

export class QuickShopFetchError extends Error {
  readonly context: Record<string, unknown>

  constructor(message: string, context: Record<string, unknown>) {
    super(message)
    this.name = 'QuickShopFetchError'
    this.context = context
  }
}

const getProductUrl = (productHandle: string): URL => {
  return new URL(
    `${getRootUrl()}products/${encodeURIComponent(productHandle)}`,
    window.location.origin
  )
}

export const fetchQuickShopSection = async (
  productHandle: string,
  signal: AbortSignal
): Promise<string> => {
  const url = getProductUrl(productHandle)
  url.searchParams.set('view', QUICK_SHOP_VIEW)

  const response = await fetch(url, {
    headers: { Accept: 'text/html' },
    signal,
  })

  if (!response.ok) {
    throw new QuickShopFetchError('Quick Shop section request failed', {
      productHandle,
      status: response.status,
      url: url.toString(),
    })
  }

  const markup = await response.text()
  const document = new DOMParser().parseFromString(markup, 'text/html')
  const renderedSection = document.getElementById(
    `shopify-section-${QUICK_SHOP_SECTION_ID}`
  )
  const productMain = renderedSection?.querySelector(
    '[data-quick-shop-product-main]'
  )

  if (!renderedSection || !productMain) {
    throw new QuickShopFetchError(
      'Quick Shop product section was missing from the response',
      { productHandle, url: url.toString() }
    )
  }

  return renderedSection.innerHTML
}
