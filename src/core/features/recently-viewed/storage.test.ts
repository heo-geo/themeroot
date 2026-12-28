import { describe, expect, it } from 'vitest'
import { MAX_VIEWED, readRecentlyViewed, recordProduct } from './storage'

const memoryStore = () => {
  const data = new Map<string, string>()
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value)
    },
  }
}

const product = (id: number) => ({ id, handle: `product-${id}` })

describe('recently viewed storage', () => {
  it('keeps the newest product first without duplicates', () => {
    const store = memoryStore()
    recordProduct(product(1), store)
    recordProduct(product(2), store)
    recordProduct(product(1), store)
    expect(readRecentlyViewed([], store).map((p) => p.id)).toEqual([1, 2])
  })

  it(`keeps at most ${MAX_VIEWED} products`, () => {
    const store = memoryStore()
    for (let id = 1; id <= MAX_VIEWED + 3; id++)
      recordProduct(product(id), store)
    const viewed = readRecentlyViewed([], store)
    expect(viewed).toHaveLength(MAX_VIEWED)
    expect(viewed[0]?.id).toBe(MAX_VIEWED + 3)
  })

  it('leaves out excluded products', () => {
    const store = memoryStore()
    recordProduct(product(1), store)
    recordProduct(product(2), store)
    expect(readRecentlyViewed([2], store).map((p) => p.id)).toEqual([1])
  })

  it('survives missing, broken or throwing storage', () => {
    expect(readRecentlyViewed([], null)).toEqual([])
    const broken = memoryStore()
    broken.setItem('tr:recently-viewed', '{not json')
    expect(readRecentlyViewed([], broken)).toEqual([])
    const throwing = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }
    expect(() => recordProduct(product(1), throwing)).not.toThrow()
  })
})
