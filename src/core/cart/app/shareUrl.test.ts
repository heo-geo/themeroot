import { afterEach, describe, expect, it } from 'vitest'
import { buildCartShareUrl } from './shareUrl'

const ORIGIN = 'https://shop.example'

describe('buildCartShareUrl', () => {
  afterEach(() => {
    window.Shopify = undefined
  })

  it('lists every variant with its quantity', () => {
    const items = [
      { variant_id: 101, quantity: 2 },
      { variant_id: 202, quantity: 1 },
    ]
    expect(buildCartShareUrl(items, ORIGIN)).toBe(
      'https://shop.example/cart/101:2,202:1'
    )
  })

  it('merges lines of the same variant', () => {
    const items = [
      { variant_id: 101, quantity: 1 },
      { variant_id: 101, quantity: 3 },
    ]
    expect(buildCartShareUrl(items, ORIGIN)).toBe(
      'https://shop.example/cart/101:4'
    )
  })

  it('keeps the storefront locale', () => {
    window.Shopify = { routes: { root: '/es/' } }
    expect(buildCartShareUrl([{ variant_id: 7, quantity: 1 }], ORIGIN)).toBe(
      'https://shop.example/es/cart/7:1'
    )
  })
})
