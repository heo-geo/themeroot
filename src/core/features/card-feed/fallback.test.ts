import { describe, expect, it, vi } from 'vitest'
import { withRelatedFallback } from './fallback'

const card = (): HTMLElement => document.createElement('li')

describe('withRelatedFallback', () => {
  it('retries an empty complementary answer as related', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([card(), card()])
    const cards = await withRelatedFallback(fetcher)(7, 4, 'complementary')
    expect(cards).toHaveLength(2)
    expect(fetcher).toHaveBeenLastCalledWith(7, 4, 'related')
  })

  it('keeps a non-empty answer and never retries related', async () => {
    const fetcher = vi.fn().mockResolvedValue([])
    await withRelatedFallback(fetcher)(7, 4, 'related')
    expect(fetcher).toHaveBeenCalledTimes(1)

    const found = vi.fn().mockResolvedValue([card()])
    expect(
      await withRelatedFallback(found)(7, 4, 'complementary')
    ).toHaveLength(1)
    expect(found).toHaveBeenCalledTimes(1)
  })
})
