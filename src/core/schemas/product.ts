import { z } from 'zod'

export const VariantSchema = z.looseObject({
  id: z.number(),
  title: z.string(),
  price: z.number(),
  compare_at_price: z.number().nullable(),
  available: z.boolean(),
  option1: z.string().nullable(),
  option2: z.string().nullable(),
  option3: z.string().nullable(),
  options: z.array(z.string()),
  featured_image: z
    .looseObject({
      src: z.string(),
      width: z.number().optional(),
      height: z.number().optional(),
    })
    .nullable(),
  featured_media: z.looseObject({ id: z.number() }).nullable().optional(),
  unit_price: z.number().optional(),
  unit_price_measurement: z
    .looseObject({ reference_value: z.number(), reference_unit: z.string() })
    .nullable()
    .optional(),
  sku: z.string().nullable().optional(),
  selling_plan_allocations: z
    .array(z.looseObject({ selling_plan_id: z.number() }))
    .default([]),
})

const OptionSchema = z.looseObject({
  name: z.string(),
  position: z.number(),
  values: z.array(z.string()),
})

const SwatchSchema = z.looseObject({
  color: z.string().nullable(),
  image: z.string().nullable(),
})

export const ProductDataSchema = z.looseObject({
  id: z.number(),
  title: z.string(),
  handle: z.string(),
  variants: z.array(VariantSchema),
  options: z.array(z.string()),
  options_with_values: z.array(OptionSchema),
  has_only_default_variant: z.boolean().default(false),
  selected_or_first_available_variant: VariantSchema.nullable(),
  show_price: z.boolean().default(true),
  option_swatches: z
    .record(z.string(), z.record(z.string(), SwatchSchema))
    .default({}),
})

export type ProductData = z.infer<typeof ProductDataSchema>
export type Variant = z.infer<typeof VariantSchema>
export type ProductOption = z.infer<typeof OptionSchema>
