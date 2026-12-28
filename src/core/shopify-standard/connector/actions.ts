import {
  addToCart,
  changeItemQuantity,
  fetchCart,
  updateCart,
} from '../../cart/api'
import type { Cart, CartMutationOptions } from '../../cart/api'
import { themeConfig } from '../../themeConfig'
import type {
  ShopifyActions,
  ShopifyCart,
  ShopifyCartAttributeInput,
  ShopifyCartResult,
  ShopifyCartUserError,
  ShopifyUpdateCartOptions,
  ShopifyUpdateCartPayload,
} from './shopify-actions'
import {
  classifyCartFailure,
  idFromGid,
  toAttributeUpdate,
  toStandardCart,
} from './payloads'

let configured = false
let inFlight = 0

// Shopify announces updateCart calls itself; inbound ignores cart events while
// one runs through the theme.
export const isActionInFlight = (): boolean => inFlight > 0

const isCartLineGid = (id: string): boolean =>
  id.startsWith('gid://shopify/CartLine/')

const withoutQuery = (id: string): string => id.split('?')[0] ?? id

// AJAX line keys pass through. CartLine GIDs (from getCart) map to AJAX keys
// by position: both APIs list lines newest first.
const resolveLineKeys = async (
  actions: ShopifyActions,
  ids: string[]
): Promise<Map<string, string>> => {
  const keys = new Map(
    ids.filter((id) => !isCartLineGid(id)).map((id) => [id, id])
  )
  if (!ids.some(isCartLineGid)) return keys

  const [{ cart: summary }, cart] = await Promise.all([
    actions.getCart(),
    fetchCart(),
  ])
  summary?.lines.nodes.forEach((line, index) => {
    const key = cart.items[index]?.key
    if (key === undefined) return
    keys.set(line.id, key)
    keys.set(withoutQuery(line.id), key)
  })
  return keys
}

const toActionCart = (cart: Cart): ShopifyCart => {
  const { lines, ...summary } = toStandardCart(cart)
  return { ...summary, lines: { nodes: lines } }
}

const toProperties = (
  attributes: ShopifyCartAttributeInput[] | undefined
): Record<string, string> | undefined =>
  attributes && Object.fromEntries(attributes.map((a) => [a.key, a.value]))

const handleUpdateCart = async (
  actions: ShopifyActions,
  payload: ShopifyUpdateCartPayload,
  options?: ShopifyUpdateCartOptions
): Promise<ShopifyCartResult> => {
  const signal = options?.signal
  const mutation: CartMutationOptions = { source: 'standard-action' }
  const userErrors: ShopifyCartUserError[] = []
  let cart: Cart | undefined

  // A declined change becomes a userError and the rest of the payload still
  // applies; anything else rejects the action.
  const attempt = async (request: () => Promise<Cart>): Promise<void> => {
    signal?.throwIfAborted()
    try {
      cart = await request()
    } catch (error) {
      const failure = classifyCartFailure(error)
      if (failure.kind !== 'refused') throw error
      userErrors.push({ message: failure.message })
    }
  }

  const lines = payload.lines ?? []
  const keys = await resolveLineKeys(
    actions,
    lines.flatMap((line) => (line.id === undefined ? [] : [line.id]))
  )

  for (const line of lines) {
    if (line.id === undefined) {
      const variantId =
        line.merchandiseId === undefined ? null : idFromGid(line.merchandiseId)
      if (variantId === null) {
        userErrors.push({
          code: 'INVALID',
          field: ['lines', 'merchandiseId'],
          message: 'A new line needs a merchandiseId.',
        })
        continue
      }
      await attempt(() =>
        addToCart(
          variantId,
          line.quantity,
          toProperties(line.attributes),
          mutation
        )
      )
      continue
    }
    const key = keys.get(line.id) ?? keys.get(withoutQuery(line.id))
    if (key === undefined) {
      userErrors.push({
        code: 'INVALID_MERCHANDISE_LINE',
        field: ['lines', 'id'],
        message: `Cart line ${line.id} is not in the cart.`,
      })
      continue
    }
    await attempt(() => changeItemQuantity(key, line.quantity, mutation))
  }

  const { note, discountCodes, attributes } = payload
  if (note !== undefined) {
    await attempt(() => updateCart({ note }, mutation))
  }
  if (discountCodes !== undefined) {
    await attempt(() =>
      updateCart({ discount: discountCodes.join(',') }, mutation)
    )
  }
  if (attributes !== undefined) {
    const current = (cart ?? (await fetchCart())).attributes
    await attempt(() =>
      updateCart(
        { attributes: toAttributeUpdate(attributes, current) },
        mutation
      )
    )
  }

  return {
    cart: toActionCart(cart ?? (await fetchCart())),
    ...(userErrors.length > 0 ? { userErrors } : {}),
  }
}

// Returns false while Shopify's actions runtime hasn't loaded yet, so the
// caller can retry.
export const configureActions = (): boolean => {
  if (configured) return true
  const actions = window.Shopify?.actions
  if (!actions) return false
  configured = true

  const openCartTaken = !actions.openCart.configure({
    handler: async () => {
      document.dispatchEvent(
        new CustomEvent(themeConfig.overlayEvents.cartOpen)
      )
    },
  })
  const updateCartTaken = !actions.updateCart.configure({
    handler: async (_defaultHandler, payload, options) => {
      inFlight += 1
      try {
        return await handleUpdateCart(actions, payload, options)
      } finally {
        inFlight -= 1
      }
    },
  })

  if (openCartTaken || updateCartTaken) {
    console.warn(
      themeConfig.themeName,
      'Shopify.actions was configured before the theme; its cart drawer will not handle those actions.'
    )
  }
  return true
}
