import { z } from 'zod'

const FeaturedImageSchema = z.looseObject({
  url: z.string().nullable().optional(),
  alt: z.string().nullable().optional(),
})

export const SuggestQuerySchema = z.looseObject({
  text: z.string(),
  styled_text: z.string().optional(),
  url: z.string(),
})

export const SuggestProductSchema = z.looseObject({
  id: z.number(),
  title: z.string(),
  url: z.string(),
  // Decimal string in the presentment currency, e.g. "24.00".
  price: z.string(),
  available: z.boolean().optional(),
  image: z.string().nullable().optional(),
  featured_image: FeaturedImageSchema.nullable().optional(),
})

// Collections, articles and pages: only the title and link are used.
export const SuggestLinkSchema = z.looseObject({
  title: z.string(),
  url: z.string(),
})

export const PredictiveSearchSchema = z.looseObject({
  resources: z.looseObject({
    results: z.looseObject({
      queries: z.array(SuggestQuerySchema).default([]),
      products: z.array(SuggestProductSchema).default([]),
      collections: z.array(SuggestLinkSchema).default([]),
      articles: z.array(SuggestLinkSchema).default([]),
      pages: z.array(SuggestLinkSchema).default([]),
    }),
  }),
})

export const SearchErrorSchema = z.looseObject({
  status: z.union([z.string(), z.number()]).optional(),
  description: z.string(),
})

export type SuggestQuery = z.infer<typeof SuggestQuerySchema>
export type SuggestProduct = z.infer<typeof SuggestProductSchema>
export type SuggestLink = z.infer<typeof SuggestLinkSchema>
export type PredictiveSearchResults = {
  queries: SuggestQuery[]
  products: SuggestProduct[]
  collections: SuggestLink[]
  articles: SuggestLink[]
  pages: SuggestLink[]
}

export class SearchApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'SearchApiError'
    this.status = status
  }
}
