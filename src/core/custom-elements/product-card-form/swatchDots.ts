import type { ProductData } from '../../schemas/product'
import {
  isConfiguredSwatchOption,
  resolveSwatch,
} from '../../utils/product/swatches'
import type { Swatch } from '../../utils/product/swatches'

export type SwatchDots = {
  option: string
  dots: { value: string; swatch: Swatch }[]
}

/**
 * The first option that renders as swatches (native swatches or a theme
 * catalog option title) with every value resolving to a color or image.
 * Cards that open quick shop show it as passive dots.
 */
export const getSwatchDots = (
  data: Pick<ProductData, 'options_with_values' | 'option_swatches'>
): SwatchDots | null => {
  for (const option of data.options_with_values) {
    const native = data.option_swatches[option.name]
    const hasNative = option.values.some((value) =>
      Boolean(native?.[value]?.image || native?.[value]?.color)
    )
    if (!hasNative && !isConfiguredSwatchOption(option.name)) {
      continue
    }

    const dots = option.values.map((value) => ({
      value,
      swatch: resolveSwatch(native?.[value], value),
    }))
    if (dots.length > 1 && dots.every((dot) => dot.swatch !== null)) {
      return {
        option: option.name,
        dots: dots.flatMap(({ value, swatch }) =>
          swatch ? [{ value, swatch }] : []
        ),
      }
    }
  }
  return null
}
