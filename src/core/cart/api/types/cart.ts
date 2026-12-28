import { z } from 'zod'
import { CartItemSchema } from './cart-item'

const FlatDiscountApplicationSchema = z.looseObject({
  type: z.string().optional(),
  key: z.string().optional(),
  title: z.string().optional(),
  code: z.string().optional(),
  value: z.string().optional(),
  value_type: z.enum(['fixed_amount', 'percentage']).optional(),
  allocation_method: z.enum(['across', 'each', 'one']).optional(),
  target_selection: z.enum(['all', 'entitled', 'explicit']).optional(),
  target_type: z.enum(['line_item', 'shipping_line']).optional(),
  description: z.string().nullable().optional(),
})

// /cart/update.js returns { amount, discount_application } instead of the flat
// shape.
const DiscountApplicationSchema = z.union([
  z
    .object({ discount_application: FlatDiscountApplicationSchema })
    .transform(({ discount_application }) => discount_application),
  FlatDiscountApplicationSchema,
])

export type DiscountApplication = z.infer<typeof FlatDiscountApplicationSchema>

export const CartSchema = z.object({
  token: z.string(),
  note: z.string().nullable(),
  attributes: z.record(z.string(), z.string()),
  original_total_price: z.number(),
  total_price: z.number(),
  total_discount: z.number(),
  total_weight: z.number(),
  item_count: z.number(),
  items: z.array(CartItemSchema),
  requires_shipping: z.boolean(),
  currency: z.string(),
  items_subtotal_price: z.number(),
  cart_level_discount_applications: z.array(DiscountApplicationSchema),
  discount_codes: z
    .array(
      z.looseObject({ code: z.string(), applicable: z.boolean().optional() })
    )
    .optional(),
  sections: z.record(z.string(), z.unknown()).optional(),
})

export type Cart = z.infer<typeof CartSchema>
