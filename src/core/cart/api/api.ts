import { z } from 'zod'
import {
  CartSchema,
  ShopifyErrorSchema,
  FieldErrorsSchema,
  CartApiError,
} from './types'
import type { Cart, CartFieldErrors } from './types'
import { getRootUrl } from '../../utils/routes'

const toJson = async <S extends z.ZodTypeAny>(
  res: Response,
  schema: S
): Promise<z.infer<S>> => {
  if (!res.ok) {
    let shopifyMessage = res.statusText
    let fieldErrors: CartFieldErrors = {}
    try {
      const body: unknown = await res.json()
      const parsed = ShopifyErrorSchema.safeParse(body)
      if (parsed.success) {
        const { description, message, errors } = parsed.data
        if (typeof description === 'string') shopifyMessage = description
        else if (typeof message === 'string') shopifyMessage = message
        fieldErrors = FieldErrorsSchema.safeParse(errors).data ?? {}
      }
    } catch {
      // Non-JSON error body: keep statusText.
    }
    throw new CartApiError(res.status, shopifyMessage, fieldErrors)
  }
  const data: unknown = await res.json()
  const result = schema.safeParse(data)
  if (!result.success) {
    throw new Error(`Cart API parse error: ${result.error.message}`)
  }
  return result.data
}

const post = (url: string, body?: unknown): Promise<Response> =>
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

type AddItem = {
  id: number
  quantity: number
  properties?: Record<string, string>
  selling_plan?: number
}

export type UpdateCartInput = {
  updates?: Record<string, number>
  note?: string
  attributes?: Record<string, string>
  // Comma-separated codes; "" removes all.
  discount?: string
}

export const cartApi = {
  get: (): Promise<Cart> =>
    fetch(`${getRootUrl()}cart.js`, {
      headers: { Accept: 'application/json' },
    }).then((res) => toJson(res, CartSchema)),

  add: (items: AddItem[]): Promise<Cart> =>
    post(`${getRootUrl()}cart/add.js`, { items }).then(async (res) => {
      // cart/add.js returns only the added items, so refetch to give callers
      // the full cart.
      await toJson(res, z.unknown())
      return cartApi.get()
    }),

  change: (id: string | number, quantity: number): Promise<Cart> =>
    post(`${getRootUrl()}cart/change.js`, { id, quantity }).then((res) =>
      toJson(res, CartSchema)
    ),

  update: (input: UpdateCartInput): Promise<Cart> =>
    post(`${getRootUrl()}cart/update.js`, input).then((res) =>
      toJson(res, CartSchema)
    ),

  clear: (): Promise<Cart> =>
    post(`${getRootUrl()}cart/clear.js`).then((res) => toJson(res, CartSchema)),
}
