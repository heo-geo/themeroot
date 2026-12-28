import type { CartItem } from './types'

type LineFields = Pick<
  CartItem,
  'variant_id' | 'properties' | 'selling_plan_allocation'
>

// Unlike `key`, survives Shopify re-keying a line when its discounts change,
// and is shared by the lines it splits a product into when a discount covers
// only part of the quantity.
export const lineIdentity = (line: LineFields): string => {
  const plan = line.selling_plan_allocation?.selling_plan.id ?? ''
  const properties = Object.entries(line.properties ?? {})
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, value]) => `${name}=${value ?? ''}`)
    .join('|')
  return `${line.variant_id}:${plan}:${properties}`
}
