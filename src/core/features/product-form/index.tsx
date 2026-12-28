import type { Variant } from '../../schemas/product'
import { formatMoney } from '../../utils/money'

export { hasRealOptions } from './options'

type PriceDisplayProps = {
  variant: Variant | null
}

export const PriceDisplay = ({ variant }: PriceDisplayProps) => {
  if (!variant) return null
  return (
    <div className="product-form__price">
      <span className="product-form__price-current">
        {formatMoney(variant.price)}
      </span>
      {variant.compare_at_price != null &&
        variant.compare_at_price > variant.price && (
          <s className="product-form__price-compare">
            {formatMoney(variant.compare_at_price)}
          </s>
        )}
    </div>
  )
}
