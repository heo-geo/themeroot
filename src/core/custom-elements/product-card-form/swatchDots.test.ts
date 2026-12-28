import { describe, expect, it } from 'vitest'
import { getSwatchDots } from './swatchDots'

const option = (name: string, values: string[]) => ({
  name,
  position: 1,
  values,
})

describe('getSwatchDots', () => {
  it('picks the swatch option of a multi-option product', () => {
    const result = getSwatchDots({
      options_with_values: [
        option('Size', ['S', 'M']),
        option('Colour', ['Ink', 'Oat']),
      ],
      option_swatches: {
        Colour: {
          Ink: { color: '#141414', image: null },
          Oat: { color: '#C9BBA0', image: null },
        },
      },
    })
    expect(result?.option).toBe('Colour')
    expect(result?.dots.map((dot) => dot.value)).toEqual(['Ink', 'Oat'])
  })

  it('uses the catalog option title when there are no native swatches', () => {
    const result = getSwatchDots({
      options_with_values: [option('Color', ['Red', 'Navy Blue'])],
      option_swatches: {},
    })
    expect(result?.dots).toHaveLength(2)
  })

  it('returns null for one value, unresolved values or non-swatch options', () => {
    const base = { option_swatches: {} }
    expect(
      getSwatchDots({
        ...base,
        options_with_values: [option('Color', ['Red'])],
      })
    ).toBeNull()
    expect(
      getSwatchDots({
        ...base,
        options_with_values: [option('Color', ['Red', 'Zzqx'])],
      })
    ).toBeNull()
    expect(
      getSwatchDots({
        ...base,
        options_with_values: [option('Size', ['S', 'M'])],
      })
    ).toBeNull()
  })
})
