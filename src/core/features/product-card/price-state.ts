import type { Variant } from '../../schemas/product'

export type CardBadge = 'sold_out' | 'sale' | 'low_stock' | null

// Theme settings > Badges. Hidden Sold out and Sale badges never fall back to
// each other; Low stock shows only when neither applies.
export type CardBadgeOptions = {
  showSale: boolean
  showSoldOut: boolean
  // Variant id → quantity, only for tracked variants at or below the threshold.
  lowStock?: Record<string, number>
}

const ALL_BADGES: CardBadgeOptions = { showSale: true, showSoldOut: true }

export type CardPriceState = {
  price: number
  compareAtPrice: number | null
  // undefined: the variant JSON had no unit price data, so leave it as is.
  unitPrice: { amount: number; reference: string } | null | undefined
  badge: CardBadge
  // Percent rounds like Liquid's `round`, so the badge reads the same after JS.
  saving: { amount: number; percent: number } | null
  lowStockQuantity: number | null
}

const reference = (value: number, unit: string): string =>
  value === 1 ? unit : `${value}${unit}`

export const cardPriceState = (
  variant: Variant,
  badges: CardBadgeOptions = ALL_BADGES
): CardPriceState => {
  const compareAt = variant.compare_at_price
  const onSale = typeof compareAt === 'number' && compareAt > variant.price
  const measurement = variant.unit_price_measurement
  const lowStockQuantity = badges.lowStock?.[String(variant.id)] ?? null
  return {
    price: variant.price,
    compareAtPrice: onSale ? compareAt : null,
    unitPrice:
      measurement === undefined
        ? undefined
        : measurement && typeof variant.unit_price === 'number'
          ? {
              amount: variant.unit_price,
              reference: reference(
                measurement.reference_value,
                measurement.reference_unit
              ),
            }
          : null,
    badge: !variant.available
      ? badges.showSoldOut
        ? 'sold_out'
        : null
      : onSale && badges.showSale
        ? 'sale'
        : lowStockQuantity !== null
          ? 'low_stock'
          : null,
    saving: onSale
      ? {
          amount: compareAt - variant.price,
          percent: Math.round(((compareAt - variant.price) * 100) / compareAt),
        }
      : null,
    lowStockQuantity,
  }
}
