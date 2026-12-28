import { describe, expect, it } from 'vitest'
import { isCodeRejected } from './discountCodes'

describe('isCodeRejected', () => {
  it('flags a code Shopify kept but could not apply', () => {
    const cart = { discount_codes: [{ code: 'GIFT-1234', applicable: false }] }
    expect(isCodeRejected(cart, 'gift-1234')).toBe(true)
  })

  it('accepts an applied code', () => {
    const cart = { discount_codes: [{ code: 'SAVE10', applicable: true }] }
    expect(isCodeRejected(cart, 'SAVE10')).toBe(false)
  })

  it('ignores other codes and carts without codes', () => {
    const cart = { discount_codes: [{ code: 'OLD', applicable: false }] }
    expect(isCodeRejected(cart, 'NEW')).toBe(false)
    expect(isCodeRejected({}, 'NEW')).toBe(false)
  })
})
