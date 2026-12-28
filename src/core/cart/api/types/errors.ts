import { z } from 'zod'

export const ShopifyErrorSchema = z.object({
  status: z.union([z.number(), z.string()]).optional(),
  message: z.unknown().optional(),
  description: z.unknown().optional(),
  errors: z.unknown().optional(),
})

// Per-field errors, e.g. gift card recipients: { email: ['is invalid'] }.
export const FieldErrorsSchema = z.record(z.string(), z.array(z.string()))

export type CartFieldErrors = z.infer<typeof FieldErrorsSchema>

export class CartApiError extends Error {
  readonly status: number
  readonly shopifyMessage: string
  readonly fieldErrors: CartFieldErrors

  constructor(
    status: number,
    shopifyMessage: string,
    fieldErrors: CartFieldErrors = {}
  ) {
    super(`Cart API ${status}: ${shopifyMessage}`)
    this.name = 'CartApiError'
    this.status = status
    this.shopifyMessage = shopifyMessage
    this.fieldErrors = fieldErrors
  }
}
