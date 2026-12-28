import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Cart } from './types'

const api = vi.hoisted(() => ({
  add: vi.fn<() => Promise<Cart>>(),
  change: vi.fn<() => Promise<Cart>>(),
  get: vi.fn<() => Promise<Cart>>(),
  update: vi.fn<(input: unknown) => Promise<Cart>>(),
}))

vi.mock('./api', () => ({ cartApi: api }))

const deferred = (): {
  promise: Promise<Cart>
  resolve: (cart: Cart) => void
} => {
  let resolve: (cart: Cart) => void = () => undefined
  const promise = new Promise<Cart>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

const emptyCart = (itemCount: number): Cart =>
  // Only the queue order is under test, not the cart shape.
  JSON.parse(JSON.stringify({ item_count: itemCount, items: [] }))

// Each bundle evaluates its own copy of the module.
const loadBundleCopy = async (): Promise<typeof import('./mutations')> => {
  vi.resetModules()
  return import('./mutations')
}

describe('cart mutation queue', () => {
  beforeEach(() => {
    window.trCartQueue = undefined
    vi.clearAllMocks()
  })

  it('serializes mutations across bundle copies', async () => {
    const globalBundle = await loadBundleCopy()
    const sectionChunk = await loadBundleCopy()
    expect(globalBundle).not.toBe(sectionChunk)

    const add = deferred()
    api.add.mockReturnValue(add.promise)
    api.change.mockResolvedValue(emptyCart(2))

    const added = globalBundle.addToCart(1)
    const changed = sectionChunk.changeItemQuantity('key', 2)
    await Promise.resolve()

    expect(api.add).toHaveBeenCalledTimes(1)
    expect(api.change).not.toHaveBeenCalled()

    add.resolve(emptyCart(1))
    await added
    await changed
    expect(api.change).toHaveBeenCalledTimes(1)
  })

  it('keeps going after a failed mutation', async () => {
    const bundle = await loadBundleCopy()
    api.add.mockRejectedValue(new Error('422'))
    api.change.mockResolvedValue(emptyCart(0))

    await expect(bundle.addToCart(1)).rejects.toThrow('422')
    await expect(bundle.changeItemQuantity('key', 0)).resolves.toEqual(
      emptyCart(0)
    )
  })

  it('re-reads the cart when Shopify refuses a change', async () => {
    const bundle = await loadBundleCopy()
    // Same module copy as the bundle, so instanceof matches.
    const { CartApiError } = await import('./types')
    const refused = new CartApiError(
      422,
      'The maximum quantity of this item is already in your cart.'
    )
    api.change.mockRejectedValue(refused)
    api.get.mockResolvedValue(emptyCart(3))

    await expect(bundle.changeItemQuantity('key', 4)).rejects.toBe(refused)
    expect(api.get).toHaveBeenCalledTimes(1)
  })

  it('queues a resync behind pending mutations', async () => {
    const globalBundle = await loadBundleCopy()
    const connector = await loadBundleCopy()

    const add = deferred()
    api.add.mockReturnValue(add.promise)
    api.get.mockResolvedValue(emptyCart(1))

    const added = globalBundle.addToCart(1)
    const synced = connector.syncCart()
    await Promise.resolve()
    expect(api.get).not.toHaveBeenCalled()

    add.resolve(emptyCart(1))
    await added
    await synced
    expect(api.get).toHaveBeenCalledTimes(1)
  })
})

const cartWith = (
  items: Array<{ key: string; variant_id: number; quantity: number }>
): Cart =>
  JSON.parse(
    JSON.stringify({
      item_count: items.reduce((sum, item) => sum + item.quantity, 0),
      items: items.map((item) => ({ properties: {}, ...item })),
    })
  )

describe('setLineQuantity', () => {
  beforeEach(() => {
    window.trCartQueue = undefined
    vi.clearAllMocks()
  })

  it('sets the total across the lines Shopify split a product into', async () => {
    const bundle = await loadBundleCopy()
    const { queryClient } = await import('../../query/client')
    const { cartKeys } = await import('./queries')
    const { lineIdentity } = await import('./lines')
    const split = cartWith([
      { key: 'a', variant_id: 1, quantity: 4 },
      { key: 'b', variant_id: 1, quantity: 1 },
    ])
    queryClient.setQueryData(cartKeys.all, split)
    api.update.mockResolvedValue(emptyCart(6))

    const [first] = split.items
    if (!first) throw new Error('fixture')
    await bundle.setLineQuantity(lineIdentity(first), 6)
    expect(api.update).toHaveBeenCalledWith({ updates: { a: 6, b: 0 } })
    expect(api.change).not.toHaveBeenCalled()
  })

  it('finds a line by what it is once a queued change re-keyed it', async () => {
    const bundle = await loadBundleCopy()
    const { queryClient } = await import('../../query/client')
    const { cartKeys } = await import('./queries')
    const { lineIdentity } = await import('./lines')
    const before = cartWith([{ key: 'old', variant_id: 1, quantity: 1 }])
    const after = cartWith([{ key: 'new', variant_id: 1, quantity: 2 }])
    queryClient.setQueryData(cartKeys.all, before)

    const add = deferred()
    api.add.mockReturnValue(add.promise)
    api.get.mockResolvedValue(after)
    api.change.mockResolvedValue(after)

    const [line] = before.items
    if (!line) throw new Error('fixture')
    const added = bundle.addToCart(2)
    const changed = bundle.setLineQuantity(lineIdentity(line), 3)
    add.resolve(after)
    await added
    await changed
    expect(api.change).toHaveBeenCalledWith('new', 3)
  })
})
