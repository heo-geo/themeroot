// Line property linking a cart line to the Tier block that added it.
export const GIFT_PROPERTY = '_tr_gift'

export type GiftLine = {
  key: string
  variant_id: number
  quantity: number
  properties: Record<string, string | null> | null
  final_line_price: number
  original_line_price: number
}

export type GiftCart = {
  token: string
  total_price: number
  original_total_price: number
  items: GiftLine[]
}

export type GiftTier = {
  id: string
  variantId: number
  reached: boolean
}

export type GiftActions = {
  add: GiftTier | undefined
  remove: GiftLine | undefined
  // Two tabs adding the same gift merge into one line with quantity 2.
  trim: GiftLine | undefined
}

export const giftTierId = (line: GiftLine): string | undefined =>
  line.properties?.[GIFT_PROPERTY] ?? undefined

export const isGiftLine = (line: GiftLine): boolean =>
  giftTierId(line) !== undefined

// A gift never counts toward its own threshold, or adding it could unlock
// the next tier.
export const qualifyingTotal = (
  cart: GiftCart,
  basedOn: 'total' | 'original'
): number => {
  const original = basedOn === 'original'
  const giftCents = cart.items
    .filter(isGiftLine)
    .reduce(
      (sum, line) =>
        sum + (original ? line.original_line_price : line.final_line_price),
      0
    )
  const total = original ? cart.original_total_price : cart.total_price
  return Math.max(0, total - giftCents)
}

// One action per cart update: the next cart comes back through the
// subscription and the rest are worked out from it.
export const giftActions = (
  cart: GiftCart,
  tiers: GiftTier[],
  skip: ReadonlySet<string>
): GiftActions => {
  const reachedIds = new Set(
    tiers.filter((tier) => tier.reached).map((tier) => tier.id)
  )
  const remove = cart.items.find((line) => {
    const id = giftTierId(line)
    return id !== undefined && !reachedIds.has(id)
  })
  const trim = cart.items.find((line) => isGiftLine(line) && line.quantity > 1)
  const inCart = new Set(cart.items.map(giftTierId))
  const add = tiers.find(
    (tier) => tier.reached && !inCart.has(tier.id) && !skip.has(tier.id)
  )
  if (remove) return { add: undefined, remove, trim: undefined }
  if (trim) return { add: undefined, remove: undefined, trim }
  return { add, remove: undefined, trim: undefined }
}
