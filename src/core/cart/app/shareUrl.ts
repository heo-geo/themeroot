import { localizeUrl } from '../../utils/routes'

type ShareLine = { variant_id: number; quantity: number }

// Shopify's cart permalink opens checkout with these variants and quantities.
export const buildCartShareUrl = (
  items: ShareLine[],
  origin: string = window.location.origin
): string => {
  const quantities = new Map<number, number>()
  items.forEach((item) => {
    quantities.set(
      item.variant_id,
      (quantities.get(item.variant_id) ?? 0) + item.quantity
    )
  })
  const lines = [...quantities]
    .map(([variantId, quantity]) => `${variantId}:${quantity}`)
    .join(',')
  return new URL(localizeUrl(`/cart/${lines}`), origin).href
}
