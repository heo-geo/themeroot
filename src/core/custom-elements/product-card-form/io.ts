import { z } from 'zod'
import { ProductDataSchema } from '../../schemas/product'

export const ProductCardDataSchema = ProductDataSchema.extend({
  card_action_style: z.enum(['icon', 'button']).default('icon'),
  // Theme settings > Product cards > Enable quick shop
  show_action: z.boolean().default(true),
})

export type ProductCardData = z.infer<typeof ProductCardDataSchema>
