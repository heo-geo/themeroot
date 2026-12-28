import { z } from 'zod'

export type ViewedProduct = { id: number; handle: string }

const KEY = 'tr:recently-viewed'
export const MAX_VIEWED = 12

const ViewedSchema = z.array(
  z.looseObject({ id: z.number(), handle: z.string() })
)

type Store = Pick<Storage, 'getItem' | 'setItem'>

// localStorage can be missing or throw (private mode, blocked site data).
const defaultStore = (): Store | null => {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export const readRecentlyViewed = (
  excludeIds: number[] = [],
  store: Store | null = defaultStore()
): ViewedProduct[] => {
  try {
    const parsed = ViewedSchema.safeParse(
      JSON.parse(store?.getItem(KEY) ?? '[]')
    )
    if (!parsed.success) return []
    return parsed.data
      .map(({ id, handle }) => ({ id, handle }))
      .filter(({ id }) => !excludeIds.includes(id))
  } catch {
    return []
  }
}

export const recordProduct = (
  product: ViewedProduct,
  store: Store | null = defaultStore()
): void => {
  const others = readRecentlyViewed([product.id], store)
  try {
    store?.setItem(
      KEY,
      JSON.stringify([product, ...others].slice(0, MAX_VIEWED))
    )
  } catch {
    // Quota or blocked storage: recently viewed simply stays as it was.
  }
}
