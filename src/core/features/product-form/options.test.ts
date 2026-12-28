import { describe, expect, it } from 'vitest'
import { hasRealOptions } from './options'

const variants = (count: number) => Array.from({ length: count }, () => ({}))

describe('hasRealOptions', () => {
  it('is false for the default variant only', () => {
    expect(
      hasRealOptions({ has_only_default_variant: true, variants: variants(1) })
    ).toBe(false)
  })

  it('is false for one variant under a named option', () => {
    expect(
      hasRealOptions({ has_only_default_variant: false, variants: variants(1) })
    ).toBe(false)
  })

  it('is true when there is a variant to choose', () => {
    expect(
      hasRealOptions({ has_only_default_variant: false, variants: variants(2) })
    ).toBe(true)
  })
})
