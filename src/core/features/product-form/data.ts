import { z } from 'zod'
import { VariantSchema } from '../../schemas/product'
import type { Variant } from '../../schemas/product'

const ProductFormDataSchema = z.looseObject({
  id: z.number(),
  title: z.string(),
  handle: z.string(),
})

export type ProductFormData = z.infer<typeof ProductFormDataSchema>

const parseJson = (root: Element, selector: string): unknown => {
  const text = root.querySelector(selector)?.textContent
  if (!text) return undefined
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

export const readProductFormData = (root: Element): ProductFormData | null =>
  ProductFormDataSchema.safeParse(parseJson(root, '[data-product-form-data]'))
    .data ?? null

// Rendered by Liquid for the current option values, so it covers products
// with more variants than `product.variants` (250) returns.
export const readSelectedVariant = (root: Element): Variant | null =>
  VariantSchema.safeParse(parseJson(root, '[data-selected-variant]')).data ??
  null
