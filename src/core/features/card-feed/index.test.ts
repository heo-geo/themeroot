import { describe, expect, it } from 'vitest'
import { recommendationsUrl } from './index'

describe('recommendationsUrl', () => {
  it('asks Shopify for the product, limit and intent', () => {
    const url = new URL(
      recommendationsUrl(42, 4, 'complementary'),
      'https://shop.test'
    )
    expect(url.pathname).toBe('/recommendations/products')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      product_id: '42',
      limit: '4',
      intent: 'complementary',
    })
  })
})
