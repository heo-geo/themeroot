import { describe, expect, it } from 'vitest'
import { visibleCards } from './visible'

describe('visibleCards', () => {
  it('hides products already in the cart', () => {
    expect(visibleCards([1, 2, 3], new Set([2]), 10)).toEqual([
      true,
      false,
      true,
    ])
  })

  it('caps the list and skips duplicates', () => {
    expect(visibleCards([1, 1, 2, 3, 4], new Set(), 3)).toEqual([
      true,
      false,
      true,
      true,
      false,
    ])
  })
})
