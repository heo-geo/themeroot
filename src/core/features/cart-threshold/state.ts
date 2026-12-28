export type ThresholdTier<T = unknown> = {
  amountCents: number
  data: T
}

export type ThresholdState<T = unknown> = {
  tiers: ThresholdTier<T>[]
  next: ThresholdTier<T> | undefined
  lastReached: ThresholdTier<T> | undefined
  remainingCents: number
  percent: number
  positions: number[]
}

const clampPercent = (value: number): number =>
  Math.min(100, Math.max(0, value))

// Tiers are sorted by amount, so the order merchants add them in the editor
// doesn't matter.
export const thresholdState = <T>(
  totalCents: number,
  tiers: ThresholdTier<T>[]
): ThresholdState<T> => {
  const sorted = tiers
    .filter((tier) => tier.amountCents > 0)
    .sort((a, b) => a.amountCents - b.amountCents)
  const max = sorted[sorted.length - 1]?.amountCents ?? 0
  const next = sorted.find((tier) => totalCents < tier.amountCents)
  const reached = sorted.filter((tier) => totalCents >= tier.amountCents)
  const lastReached = reached[reached.length - 1]

  return {
    tiers: sorted,
    next,
    lastReached,
    remainingCents: next ? next.amountCents - totalCents : 0,
    percent: max > 0 ? clampPercent((totalCents / max) * 100) : 0,
    positions: sorted.map((tier) =>
      max > 0 ? clampPercent((tier.amountCents / max) * 100) : 0
    ),
  }
}

// Thresholds are entered in the store currency; the cart is in the shopper's.
export const toPresentmentCents = (
  amount: number,
  rate: string | number | undefined
): number => {
  const parsed = Number(rate)
  const factor = Number.isFinite(parsed) && parsed > 0 ? parsed : 1
  // Trim float noise (20000 * 1.1 = 22000.000000000004) before rounding up.
  const cents = Math.round(amount * 100) * factor
  return Math.ceil(Math.round(cents * 1e6) / 1e6)
}

const escapeHtml = (text: string): string =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

export const fillMessage = (
  html: string,
  values: { remaining: string; threshold: string }
): string =>
  html
    .replace(/\[remaining\]/g, escapeHtml(values.remaining))
    .replace(/\[threshold\]/g, escapeHtml(values.threshold))
