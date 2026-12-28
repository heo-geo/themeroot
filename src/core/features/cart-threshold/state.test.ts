import { describe, expect, it } from 'vitest'
import { fillMessage, thresholdState, toPresentmentCents } from './state'

const tier = (amountCents: number, name: string) => ({
  amountCents,
  data: name,
})

describe('thresholdState', () => {
  const tiers = [tier(30000, 'gift'), tier(20000, 'shipping')]

  it('points at the first tier before any is reached', () => {
    const state = thresholdState(10800, tiers)
    expect(state.next?.data).toBe('shipping')
    expect(state.lastReached).toBeUndefined()
    expect(state.remainingCents).toBe(9200)
    expect(state.percent).toBe(36)
  })

  it('sorts tiers by amount and places their markers', () => {
    const state = thresholdState(0, tiers)
    expect(state.tiers.map((t) => t.data)).toEqual(['shipping', 'gift'])
    expect(state.positions[0]).toBeCloseTo(66.67, 1)
    expect(state.positions[1]).toBe(100)
  })

  it('counts a tier as reached at exactly its amount', () => {
    const state = thresholdState(20000, tiers)
    expect(state.lastReached?.data).toBe('shipping')
    expect(state.next?.data).toBe('gift')
    expect(state.remainingCents).toBe(10000)
  })

  it('has no next tier once every tier is reached', () => {
    const state = thresholdState(45000, tiers)
    expect(state.next).toBeUndefined()
    expect(state.lastReached?.data).toBe('gift')
    expect(state.remainingCents).toBe(0)
    expect(state.percent).toBe(100)
  })

  it('ignores tiers without a positive amount', () => {
    const state = thresholdState(500, [tier(0, 'zero'), tier(-1, 'negative')])
    expect(state.tiers).toEqual([])
    expect(state.next).toBeUndefined()
    expect(state.percent).toBe(0)
  })
})

describe('toPresentmentCents', () => {
  it('converts store currency to cents in the shopper currency', () => {
    expect(toPresentmentCents(200, '1.0')).toBe(20000)
    expect(toPresentmentCents(200, '1.35')).toBe(27000)
  })

  it('rounds up so the goal is never below the real threshold', () => {
    expect(toPresentmentCents(99.99, '1.333')).toBe(13329)
  })

  it('does not round float noise up a whole cent', () => {
    expect(toPresentmentCents(200, '1.1')).toBe(22000)
    expect(toPresentmentCents(1.1, '1')).toBe(110)
  })

  it('falls back to the store currency without a usable rate', () => {
    expect(toPresentmentCents(50, undefined)).toBe(5000)
    expect(toPresentmentCents(50, 'abc')).toBe(5000)
    expect(toPresentmentCents(50, 0)).toBe(5000)
  })
})

describe('fillMessage', () => {
  it('fills every placeholder', () => {
    expect(
      fillMessage('<strong>[remaining]</strong> away · Spend [threshold]', {
        remaining: '$92.00',
        threshold: '$200.00',
      })
    ).toBe('<strong>$92.00</strong> away · Spend $200.00')
  })

  it('escapes the inserted amounts', () => {
    expect(
      fillMessage('[remaining]', { remaining: '<b>1</b>', threshold: '' })
    ).toBe('&lt;b&gt;1&lt;/b&gt;')
  })
})
