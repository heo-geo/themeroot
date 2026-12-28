import { onCartMutation, subscribeToCart } from '../../cart/api'
import type { Cart } from '../../cart/api'
import { addToCart, setLineQuantity } from '../../cart/api/mutations'
import { lineIdentity } from '../../cart/api/lines'
import { themeConfig } from '../../themeConfig'
import { formatMoney } from '../../utils/money'
import {
  GIFT_PROPERTY,
  giftActions,
  giftTierId,
  qualifyingTotal,
  type GiftTier,
} from '../../features/cart-threshold/gift'
import {
  fillMessage,
  thresholdState,
  toPresentmentCents,
  type ThresholdTier,
} from '../../features/cart-threshold/state'

type TierData = {
  element: HTMLElement
  id: string
  giftVariant: number
  before: string
  goal: string
  after: string
}

const DECLINED_KEY = 'tr-cart-gift-declined'

// Gifts the shopper removed stay out until their tier is lost, per cart.
const readDeclined = (token: string): Set<string> => {
  try {
    const raw = window.sessionStorage.getItem(DECLINED_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : null
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'token' in parsed &&
      'ids' in parsed &&
      parsed.token === token &&
      Array.isArray(parsed.ids)
    ) {
      return new Set(
        parsed.ids.filter((id): id is string => typeof id === 'string')
      )
    }
  } catch {
    // Storage blocked: gifts the shopper removed may come back.
  }
  return new Set()
}

const writeDeclined = (token: string, ids: Set<string>): void => {
  try {
    window.sessionStorage.setItem(
      DECLINED_KEY,
      JSON.stringify({ token, ids: [...ids] })
    )
  } catch {
    // Storage blocked: nothing to remember.
  }
}

const templateHtml = (tier: HTMLElement, name: string): string => {
  const template = tier.querySelector(`template[data-tier-${name}]`)
  return template instanceof HTMLTemplateElement ? template.innerHTML : ''
}

// Fills the spend bar and messages from the live cart. Tiers are read on
// connect: the Theme Editor re-renders the section on every block change.
class CartThreshold extends HTMLElement {
  private unsubscribe: (() => void) | null = null
  private offMutation: (() => void) | null = null
  private cart: Cart | null = null
  private giftBusy = false
  // Gift adds that failed (sold out, deleted): not retried on every update.
  private failedGifts = new Set<string>()

  connectedCallback(): void {
    this.unsubscribe = subscribeToCart((cart) => {
      if (!cart) return
      this.cart = cart
      this.render(cart)
    })
    this.offMutation = onCartMutation((mutation) => {
      if (mutation.kind !== 'lines' || mutation.silent) return
      if (mutation.action === 'add') return
      this.noteDeclined(mutation.lines)
    })
  }

  disconnectedCallback(): void {
    this.unsubscribe?.()
    this.unsubscribe = null
    this.offMutation?.()
    this.offMutation = null
  }

  private readTiers(): ThresholdTier<TierData>[] {
    const rate = window.Shopify?.currency?.rate
    return [...this.querySelectorAll<HTMLElement>('[data-threshold-tier]')].map(
      (element) => ({
        amountCents: toPresentmentCents(Number(element.dataset.amount), rate),
        data: {
          element,
          id: element.dataset.tierId ?? '',
          giftVariant: Number(element.dataset.giftVariant) || 0,
          before: templateHtml(element, 'before'),
          goal: templateHtml(element, 'goal'),
          after: templateHtml(element, 'after'),
        },
      })
    )
  }

  private render(cart: Cart): void {
    const total = qualifyingTotal(
      cart,
      this.dataset.basedOn === 'original' ? 'original' : 'total'
    )
    const state = thresholdState(total, this.readTiers())
    this.syncGifts(
      cart,
      state.tiers
        .filter((tier) => tier.data.id && tier.data.giftVariant)
        .map((tier) => ({
          id: tier.data.id,
          variantId: tier.data.giftVariant,
          reached: total >= tier.amountCents,
        }))
    )
    const showWhenEmpty = this.dataset.showWhenEmpty === 'true'

    this.hidden =
      state.tiers.length === 0 || (cart.item_count === 0 && !showWhenEmpty)
    if (this.hidden) return

    this.style.setProperty('--threshold-progress', `${state.percent}%`)
    state.tiers.forEach((tier, index) => {
      const { element } = tier.data
      const position = state.positions[index] ?? 0
      element.style.setProperty('--tier-position', `${position}%`)
      element.dataset.align = position > 85 ? 'end' : 'center'
      element.toggleAttribute('data-reached', total >= tier.amountCents)
    })

    const { next, lastReached } = state
    const values = {
      remaining: formatMoney(state.remainingCents),
      threshold: formatMoney(
        next?.amountCents ?? lastReached?.amountCents ?? 0
      ),
    }
    const message = next ? next.data.before : (lastReached?.data.after ?? '')
    const note = next
      ? lastReached
        ? lastReached.data.after
        : next.data.goal
      : ''

    this.setLine('[data-threshold-message]', fillMessage(message, values))
    this.setLine('[data-threshold-note]', fillMessage(note, values))
  }

  private syncGifts(cart: Cart, tiers: GiftTier[]): void {
    const declined = readDeclined(cart.token)
    const reached = new Set(
      tiers.filter((tier) => tier.reached).map((tier) => tier.id)
    )
    const kept = new Set([...declined].filter((id) => reached.has(id)))
    if (kept.size !== declined.size) writeDeclined(cart.token, kept)
    if (this.giftBusy) return

    const skip = new Set([...kept, ...this.failedGifts])
    const { add, remove, trim } = giftActions(cart, tiers, skip)
    const options = { context: 'cart' as const, silent: true }
    let request: Promise<Cart> | null = null
    if (remove) request = setLineQuantity(lineIdentity(remove), 0, options)
    else if (trim) request = setLineQuantity(lineIdentity(trim), 1, options)
    else if (add) {
      const tierId = add.id
      request = addToCart(
        add.variantId,
        1,
        { [GIFT_PROPERTY]: tierId },
        options
      ).catch((error: unknown) => {
        this.failedGifts.add(tierId)
        throw error
      })
    }
    if (!request) return

    this.giftBusy = true
    // Re-check from the newest cart: one action per pass, so a second gift
    // or a change made meanwhile is handled next.
    void request
      .catch((error: unknown) => {
        console.error(`${themeConfig.themeName} Cart gift:`, error)
        return null
      })
      .then((next) => {
        this.giftBusy = false
        const latest = next ?? this.cart
        if (latest && this.isConnected) this.render(latest)
      })
  }

  private noteDeclined(lines: Array<{ key: string; quantity: number }>): void {
    const cart = this.cart
    if (!cart) return
    const removed = lines
      .filter((line) => line.quantity === 0)
      .map((line) => cart.items.find((item) => item.key === line.key))
      .map((item) => (item ? giftTierId(item) : undefined))
      .filter((id): id is string => id !== undefined)
    if (removed.length === 0) return
    const declined = readDeclined(cart.token)
    removed.forEach((id) => declined.add(id))
    writeDeclined(cart.token, declined)
  }

  private setLine(selector: string, html: string): void {
    const line = this.querySelector<HTMLElement>(selector)
    if (!line) return
    // Only touch the live region when the text changes, so screen readers
    // aren't re-announced the same message on every cart refetch.
    if (line.innerHTML !== html) line.innerHTML = html
    line.hidden = html.trim() === ''
  }
}

export const registerCartThreshold = (): void => {
  if (customElements.get('tr-cart-threshold')) return
  customElements.define('tr-cart-threshold', CartThreshold)
}
