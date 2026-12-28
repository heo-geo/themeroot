import { describe, expect, it } from 'vitest'
import type { Variant } from '../../schemas/product'
import { cardPriceState } from './price-state'

const variant = (overrides: Partial<Variant> = {}): Variant => ({
  id: 1,
  title: 'Default',
  price: 1000,
  compare_at_price: null,
  available: true,
  option1: null,
  option2: null,
  option3: null,
  options: [],
  featured_image: null,
  selling_plan_allocations: [],
  ...overrides,
})

describe('cardPriceState', () => {
  it('shows a plain price and no badge', () => {
    expect(cardPriceState(variant())).toEqual({
      price: 1000,
      compareAtPrice: null,
      unitPrice: undefined,
      badge: null,
      saving: null,
      lowStockQuantity: null,
    })
  })

  it('marks a discounted variant as on sale', () => {
    const state = cardPriceState(variant({ compare_at_price: 1500 }))
    expect(state.compareAtPrice).toBe(1500)
    expect(state.badge).toBe('sale')
  })

  it('puts sold out ahead of sale', () => {
    const state = cardPriceState(
      variant({ compare_at_price: 1500, available: false })
    )
    expect(state.badge).toBe('sold_out')
  })

  it('reports the saving in cents and as a rounded percent', () => {
    expect(cardPriceState(variant({ compare_at_price: 1500 })).saving).toEqual({
      amount: 500,
      percent: 33,
    })
    expect(
      cardPriceState(variant({ price: 1250, compare_at_price: 2500 })).saving
    ).toEqual({ amount: 1250, percent: 50 })
  })

  it('hides badges the theme settings turn off, without falling back', () => {
    const soldOutOnSale = variant({ compare_at_price: 1500, available: false })
    expect(
      cardPriceState(soldOutOnSale, { showSale: true, showSoldOut: false })
        .badge
    ).toBe(null)
    expect(
      cardPriceState(variant({ compare_at_price: 1500 }), {
        showSale: false,
        showSoldOut: true,
      }).badge
    ).toBe(null)
  })

  it('shows low stock last, for variants in the low stock map', () => {
    const lowStock = { '1': 3 }
    const options = { showSale: true, showSoldOut: true, lowStock }
    const low = cardPriceState(variant(), options)
    expect(low.badge).toBe('low_stock')
    expect(low.lowStockQuantity).toBe(3)
    expect(
      cardPriceState(variant({ compare_at_price: 1500 }), options).badge
    ).toBe('sale')
    expect(cardPriceState(variant({ available: false }), options).badge).toBe(
      'sold_out'
    )
    expect(cardPriceState(variant({ id: 2 }), options).badge).toBe(null)
  })

  it('formats the unit price reference', () => {
    const measured = (reference_value: number) =>
      cardPriceState(
        variant({
          unit_price: 250,
          unit_price_measurement: { reference_value, reference_unit: 'kg' },
        })
      ).unitPrice
    expect(measured(1)).toEqual({ amount: 250, reference: 'kg' })
    expect(measured(100)).toEqual({ amount: 250, reference: '100kg' })
    expect(
      cardPriceState(variant({ unit_price_measurement: null })).unitPrice
    ).toBe(null)
  })
})
