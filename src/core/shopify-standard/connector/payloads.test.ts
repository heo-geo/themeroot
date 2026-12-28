import { describe, expect, it } from 'vitest'
import { CartApiError } from '../../cart/api/types'
import {
  classifyCartFailure,
  idFromGid,
  toAttributeUpdate,
  toMoneyAmount,
  toStandardCart,
  toStandardVariant,
} from './payloads'

describe('toMoneyAmount', () => {
  it('uses the currency’s decimal places', () => {
    expect(toMoneyAmount(123456, 'USD')).toBe('1234.56')
    expect(toMoneyAmount(123400, 'JPY')).toBe('1234')
    expect(toMoneyAmount(5, 'EUR')).toBe('0.05')
  })

  it('falls back to two decimals for an unknown currency', () => {
    expect(toMoneyAmount(1999, '')).toBe('19.99')
  })
})

describe('toStandardCart', () => {
  it('maps an AJAX cart to the standard CartSummary', () => {
    expect(
      toStandardCart({
        token: 'abc?key=1',
        item_count: 3,
        total_price: 4500,
        currency: 'USD',
        discount_codes: [{ code: 'SAVE', applicable: false }, { code: 'NEW' }],
        items: [{ key: '42:ff', quantity: 3, final_line_price: 4500 }],
      })
    ).toEqual({
      id: 'gid://shopify/Cart/abc?key=1',
      totalQuantity: 3,
      cost: { totalAmount: { amount: '45.00', currencyCode: 'USD' } },
      lines: [
        {
          id: '42:ff',
          quantity: 3,
          cost: { totalAmount: { amount: '45.00', currencyCode: 'USD' } },
        },
      ],
      discountCodes: [
        { code: 'SAVE', applicable: false },
        { code: 'NEW', applicable: true },
      ],
    })
  })
})

describe('toStandardVariant', () => {
  it('returns a GID and MoneyV2 price', () => {
    const options = [{ name: 'Size', value: 'L' }]
    expect(
      toStandardVariant(
        { id: 7, title: 'L', price: 2999, available: true },
        options,
        'USD'
      )
    ).toEqual({
      id: 'gid://shopify/ProductVariant/7',
      title: 'L',
      availableForSale: true,
      price: { amount: '29.99', currencyCode: 'USD' },
      selectedOptions: options,
    })
  })
})

describe('classifyCartFailure', () => {
  it('treats a 422 as a refusal the buyer can act on', () => {
    expect(
      classifyCartFailure(new CartApiError(422, 'All 2 are in your cart.'))
    ).toEqual({ kind: 'refused', message: 'All 2 are in your cart.' })
  })

  it('maps server and network failures to SERVICE_UNAVAILABLE', () => {
    expect(classifyCartFailure(new CartApiError(503, 'Down'))).toMatchObject({
      kind: 'failed',
      code: 'SERVICE_UNAVAILABLE',
    })
    expect(classifyCartFailure(new CartApiError(429, 'Slow'))).toMatchObject({
      code: 'SERVICE_UNAVAILABLE',
    })
    expect(classifyCartFailure(new TypeError('Failed to fetch'))).toMatchObject(
      { kind: 'failed', code: 'SERVICE_UNAVAILABLE' }
    )
  })

  it('maps other client errors to INVALID', () => {
    expect(classifyCartFailure(new CartApiError(400, 'Bad'))).toEqual({
      kind: 'failed',
      message: 'Bad',
      code: 'INVALID',
    })
    expect(classifyCartFailure('nope')).toMatchObject({ code: 'INVALID' })
  })
})

describe('idFromGid', () => {
  it('reads the numeric id from a GID or a raw id', () => {
    expect(idFromGid('gid://shopify/ProductVariant/123')).toBe(123)
    expect(idFromGid('gid://shopify/CartLine/9?cart=abc')).toBe(9)
    expect(idFromGid(55)).toBe(55)
    expect(idFromGid('gid://shopify/Product/')).toBeNull()
  })
})

describe('toAttributeUpdate', () => {
  it('replaces the whole set, clearing attributes that were dropped', () => {
    expect(
      toAttributeUpdate([{ key: 'gift', value: 'yes' }], {
        gift: 'no',
        source: 'ad',
      })
    ).toEqual({ gift: 'yes', source: '' })
  })
})
