import { queryClient } from '../../query/client'
import { cartApi } from './api'
import type { UpdateCartInput } from './api'
import { cartKeys } from './queries'
import { lineIdentity } from './lines'
import { CartApiError } from './types'
import type { Cart } from './types'
import { emitCartMutation } from '../../utils/events/themeEvents'
import type {
  CartEventContext,
  CartMutation,
  CartMutationSource,
} from '../../utils/events/themeEvents'

export type CartMutationOptions = {
  source?: CartMutationSource
  context?: CartEventContext
  // A change the theme makes on its own (a spend-tier gift): no drawer opening.
  silent?: boolean
}

export type AddToCartOptions = CartMutationOptions & {
  sellingPlan?: number
}

const setCart = (cart: Cart): void => {
  queryClient.setQueryData(cartKeys.all, cart)
}

// Serial queue: concurrent cart mutations race. It lives on window because
// the global scripts and the section chunks each bundle their own copy of this
// module. It advances even on error so one failure can't jam later calls.
const enqueue = <T>(fn: () => Promise<T>): Promise<T> => {
  const next = (window.trCartQueue ?? Promise.resolve()).then(fn, fn)
  window.trCartQueue = next.catch(() => undefined)
  return next
}

type PreparedMutation = {
  mutations: CartMutation[]
  request: () => Promise<Cart>
}

// Announces each mutation before its request, so listeners (and the standard
// events connector) can show a pending state and await `result`.
const execute = (
  { mutations, request }: PreparedMutation,
  options: CartMutationOptions | undefined
): Promise<Cart> => {
  const result = request().then(
    (cart) => {
      setCart(cart)
      return cart
    },
    async (error: unknown) => {
      // A refused change can still apply in part (capped at the stock left).
      if (error instanceof CartApiError) {
        await cartApi
          .get()
          .then(setCart)
          .catch(() => undefined)
      }
      throw error
    }
  )
  for (const mutation of mutations) {
    emitCartMutation({
      ...mutation,
      source: options?.source ?? 'theme',
      silent: options?.silent ?? false,
      result,
    })
  }
  return result
}

const run = (
  mutations: CartMutation[],
  options: CartMutationOptions | undefined,
  request: () => Promise<Cart>
): Promise<Cart> => enqueue(() => execute({ mutations, request }, options))

// `prepare` runs in turn, so it sees the cart every earlier mutation left.
const runPrepared = (
  options: CartMutationOptions | undefined,
  prepare: () => Promise<PreparedMutation>
): Promise<Cart> =>
  enqueue(() => prepare().then((prepared) => execute(prepared, options)))

export const addToCart = (
  variantId: number,
  quantity = 1,
  properties?: Record<string, string>,
  options?: AddToCartOptions
): Promise<Cart> =>
  run(
    [
      {
        kind: 'lines',
        action: 'add',
        context: options?.context ?? 'product',
        lines: [{ variantId, quantity }],
      },
    ],
    options,
    () =>
      cartApi.add([
        {
          id: variantId,
          quantity,
          properties,
          selling_plan: options?.sellingPlan,
        },
      ])
  )

export const changeItemQuantity = (
  id: string | number,
  quantity: number,
  options?: CartMutationOptions
): Promise<Cart> =>
  run(
    [
      {
        kind: 'lines',
        action: quantity === 0 ? 'remove' : 'update',
        context: options?.context ?? 'cart',
        lines: [{ key: String(id), quantity }],
      },
    ],
    options,
    () => cartApi.change(id, quantity)
  )

export const removeItem = (
  id: string | number,
  options?: CartMutationOptions
): Promise<Cart> => changeItemQuantity(id, 0, options)

export const clearCart = (options?: CartMutationOptions): Promise<Cart> => {
  const items = queryClient.getQueryData<Cart>(cartKeys.all)?.items ?? []
  return run(
    [
      {
        kind: 'lines',
        action: 'remove',
        context: options?.context ?? 'cart',
        lines: items.map((item) => ({ key: item.key, quantity: 0 })),
      },
    ],
    options,
    () => cartApi.clear()
  )
}

const toMutations = (
  input: UpdateCartInput,
  context: CartEventContext
): CartMutation[] => [
  ...(input.updates === undefined
    ? []
    : [
        {
          kind: 'lines' as const,
          action: 'update' as const,
          context,
          lines: Object.entries(input.updates).map(([key, quantity]) => ({
            key,
            quantity,
          })),
        },
      ]),
  ...(input.note === undefined
    ? []
    : [{ kind: 'note' as const, context, note: input.note }]),
  ...(input.attributes === undefined
    ? []
    : [{ kind: 'attributes' as const, context, attributes: input.attributes }]),
  ...(input.discount === undefined
    ? []
    : [
        {
          kind: 'discount' as const,
          codes: input.discount.split(',').filter((code) => code !== ''),
        },
      ]),
]

export const updateCart = (
  input: UpdateCartInput,
  options?: CartMutationOptions
): Promise<Cart> =>
  run(toMutations(input, options?.context ?? 'cart'), options, () =>
    cartApi.update(input)
  )

// Sets the total quantity of every line with this lineIdentity(). The lines are
// looked up when the request runs: one queued behind another change would
// otherwise send a key Shopify has since replaced.
export const setLineQuantity = (
  identity: string,
  quantity: number,
  options?: CartMutationOptions
): Promise<Cart> =>
  runPrepared(options, async () => {
    const cart =
      queryClient.getQueryData<Cart>(cartKeys.all) ?? (await cartApi.get())
    const keys = cart.items
      .filter((item) => lineIdentity(item) === identity)
      .map((item) => item.key)
    const [first, ...rest] = keys
    if (first === undefined) {
      // Already gone (another tab, a gift rule): just show the current cart.
      return { mutations: [], request: () => cartApi.get() }
    }
    const lines = keys.map((key) => ({
      key,
      quantity: key === first ? quantity : 0,
    }))
    return {
      mutations: [
        {
          kind: 'lines',
          action: quantity === 0 ? 'remove' : 'update',
          context: options?.context ?? 'cart',
          lines,
        },
      ],
      // Shopify re-splits the lines by discount after the update if it needs to.
      request: () =>
        rest.length === 0
          ? cartApi.change(first, quantity)
          : cartApi.update({
              updates: Object.fromEntries(
                lines.map(({ key, quantity: q }) => [key, q])
              ),
            }),
    }
  })

// Queued like a mutation, so a slow read can't overwrite a newer cart.
export const syncCart = (): Promise<Cart> =>
  enqueue(() =>
    cartApi.get().then((cart) => {
      setCart(cart)
      return cart
    })
  )

export const invalidateCart = (): Promise<void> =>
  queryClient.invalidateQueries({ queryKey: cartKeys.all })
