import { afterEach, describe, expect, it } from 'vitest'
import { getRootUrl, localizeUrl } from './index'

afterEach(() => {
  window.Shopify = undefined
})

describe('routes', () => {
  it('defaults the root to /', () => {
    expect(getRootUrl()).toBe('/')
    expect(localizeUrl('/checkout')).toBe('/checkout')
  })

  it('prefixes root-relative URLs with a localized root', () => {
    window.Shopify = { routes: { root: '/es/' } }
    expect(localizeUrl('/checkout')).toBe('/es/checkout')
    expect(localizeUrl('/products/shirt?variant=1')).toBe(
      '/es/products/shirt?variant=1'
    )
  })

  it.each(['/es/cart', '//cdn.shopify.com/x.js', 'https://shop.com/a', 'cart'])(
    'leaves %s untouched',
    (url) => {
      window.Shopify = { routes: { root: '/es/' } }
      expect(localizeUrl(url)).toBe(url)
    }
  )
})
