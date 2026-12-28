// Which cards of an upsell list to show: never a product already in the
// cart, never twice, and at most `limit`.
export const visibleCards = (
  productIds: number[],
  inCart: ReadonlySet<number>,
  limit: number
): boolean[] => {
  const seen = new Set<number>()
  let shown = 0
  return productIds.map((id) => {
    if (inCart.has(id) || seen.has(id) || shown >= limit) return false
    seen.add(id)
    shown += 1
    return true
  })
}
