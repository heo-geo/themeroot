import { describe, expect, it } from 'vitest'
import { addToCartErrorMessage } from './errorMessage'
import { CartApiError } from '../../cart/api/types'

describe('addToCartErrorMessage', () => {
  it("passes on Shopify's reason for a refused add", () => {
    const refused = new CartApiError(422, 'Only 2 left in stock.')
    expect(addToCartErrorMessage(refused)).toBe('Only 2 left in stock.')
  })

  it('falls back to a retry hint for anything else', () => {
    const fallback = "Couldn't add to cart. Try again."
    expect(addToCartErrorMessage(new TypeError('Failed to fetch'))).toBe(
      fallback
    )
    expect(addToCartErrorMessage(new CartApiError(500, 'Server error'))).toBe(
      fallback
    )
    expect(addToCartErrorMessage(new CartApiError(422, ''))).toBe(fallback)
  })
})
