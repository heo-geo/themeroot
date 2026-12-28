import { describe, expect, it } from 'vitest'
import type { PredictiveSearchResults } from '../../../core/search/api'
import { shouldShowPopular } from './popular'

const empty: PredictiveSearchResults = {
  queries: [],
  products: [],
  collections: [],
  articles: [],
  pages: [],
}

const link = { title: 'Snowboards', url: '/collections/snowboards' }

describe('shouldShowPopular', () => {
  it('shows before a term is typed', () => {
    expect(
      shouldShowPopular({ popularCount: 3, hasTerm: false, results: undefined })
    ).toBe(true)
  })

  it('never shows without popular searches', () => {
    expect(
      shouldShowPopular({ popularCount: 0, hasTerm: false, results: undefined })
    ).toBe(false)
  })

  it('waits while a term is still loading', () => {
    expect(
      shouldShowPopular({ popularCount: 3, hasTerm: true, results: undefined })
    ).toBe(false)
  })

  it('hides when the term has suggestions', () => {
    const results = {
      ...empty,
      queries: [{ text: 'snowboard', url: '/search?q=snowboard' }],
    }
    expect(shouldShowPopular({ popularCount: 3, hasTerm: true, results })).toBe(
      false
    )
  })

  it('hides when the term has collection, journal or page links', () => {
    for (const key of ['collections', 'articles', 'pages'] as const) {
      const results = { ...empty, [key]: [link] }
      expect(
        shouldShowPopular({ popularCount: 3, hasTerm: true, results })
      ).toBe(false)
    }
  })

  it('shows when the term only found products', () => {
    const results = {
      ...empty,
      products: [
        {
          id: 1,
          title: 'Gift Card',
          url: '/products/gift-card',
          price: '10.00',
        },
      ],
    }
    expect(shouldShowPopular({ popularCount: 3, hasTerm: true, results })).toBe(
      true
    )
  })
})
