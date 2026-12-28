import { getLocaleString } from '../../utils/locale/getLocaleString'
import type { SwatchDots } from './swatchDots'

type ProductCardSwatchDotsProps = {
  swatches: SwatchDots
}

export const ProductCardSwatchDots = ({
  swatches,
}: ProductCardSwatchDotsProps) => (
  <span
    className="product-card-dots"
    role="img"
    aria-label={getLocaleString('products.form.swatch_count', {
      fallback: '{{ count }} colors',
      replacements: { count: String(swatches.dots.length) },
    })}
  >
    {swatches.dots.map(({ value, swatch }) => (
      <span
        key={value}
        className="product-card-dots__dot"
        title={value}
        aria-hidden="true"
        style={{
          backgroundColor: swatch.color ?? undefined,
          backgroundImage: swatch.image ? `url(${swatch.image})` : undefined,
        }}
      />
    ))}
  </span>
)
