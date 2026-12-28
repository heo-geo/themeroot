import { z } from 'zod'

// A line without an image still gets an object, with null fields.
const FeaturedImageSchema = z
  .looseObject({
    url: z.string().nullable(),
    aspect_ratio: z.number().nullable(),
    alt: z.string().nullable(),
    height: z.number().nullable().optional(),
    width: z.number().nullable().optional(),
  })
  .nullable()

const SellingPlanOptionSchema = z.looseObject({
  name: z.string(),
  position: z.number(),
  value: z.string(),
})

const SellingPlanSchema = z.looseObject({
  id: z.number(),
  name: z.string(),
  description: z.string().nullable(),
  options: z.array(SellingPlanOptionSchema),
  recurring_deliveries: z.boolean(),
})

const SellingPlanAllocationSchema = z.looseObject({
  price: z.number(),
  compare_at_price: z.number(),
  per_delivery_price: z.number(),
  selling_plan: SellingPlanSchema,
})

const OptionWithValueSchema = z.looseObject({
  name: z.string(),
  value: z.string(),
})

const CartItemDiscountSchema = z.looseObject({
  amount: z.number(),
  title: z.string(),
})

export type CartItemDiscount = z.infer<typeof CartItemDiscountSchema>

export const CartItemSchema = z.looseObject({
  id: z.number(),
  key: z.string(),
  title: z.string(),
  quantity: z.number(),
  variant_id: z.number(),
  product_id: z.number(),
  handle: z.string(),
  url: z.string(),
  image: z.string().nullable(),

  price: z.number(),
  original_price: z.number(),
  discounted_price: z.number(),
  line_price: z.number(),
  original_line_price: z.number(),
  total_discount: z.number(),
  final_price: z.number(),
  final_line_price: z.number(),

  properties: z.record(z.string(), z.string().nullable()).nullable(),

  discounts: z.array(CartItemDiscountSchema),

  sku: z.string().nullable(),
  grams: z.number(),
  vendor: z.string(),
  taxable: z.boolean(),
  gift_card: z.boolean(),
  requires_shipping: z.boolean(),
  product_has_only_default_variant: z.boolean(),
  product_title: z.string(),
  product_description: z.string().nullable(),
  product_type: z.string(),
  variant_title: z.string().nullable(),
  variant_options: z.array(z.string()),
  options_with_values: z.array(OptionWithValueSchema),

  featured_image: FeaturedImageSchema,

  selling_plan_allocation: SellingPlanAllocationSchema.optional().nullable(),
  unit_price: z.number().optional(),
  unit_price_measurement: z
    .looseObject({ reference_value: z.number(), reference_unit: z.string() })
    .nullable()
    .optional(),
  remote: z.boolean().optional(),
  quantity_rule: z
    .looseObject({ min: z.number(), max: z.number().nullable() })
    .optional(),
})

export type CartItem = z.infer<typeof CartItemSchema>
