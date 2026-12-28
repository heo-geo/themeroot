import { CartApiError } from '../../cart/api/types'
import { getLocaleString } from '../../utils/locale/getLocaleString'

// Shopify's own reason for a refused add ("only 2 left"), else a retry hint.
export const addToCartErrorMessage = (error: unknown): string =>
  error instanceof CartApiError &&
  error.status === 422 &&
  error.shopifyMessage !== ''
    ? error.shopifyMessage
    : getLocaleString('products.form.error', {
        fallback: "Couldn't add to cart. Try again.",
      })
