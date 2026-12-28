import { z } from 'zod'

export const PredictiveSearchDataSchema = z.looseObject({
  sectionId: z.string(),
  searchUrl: z.string(),
  terms: z.string().default(''),
  productLimit: z.number().int().min(1).max(10),
  popularSearches: z.string().default(''),
  viewAllStyle: z
    .enum(['primary', 'secondary', 'text', 'special'])
    .default('text'),
})

export type PredictiveSearchData = z.infer<typeof PredictiveSearchDataSchema>
