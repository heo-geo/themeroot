const REGION = 'data-product-region'
const QUANTITY_INPUT = 'input[name="quantity"]'

export type RegionParams = {
  optionValueIds: string[]
  sellingPlanId?: string
}

// Shopify resolves the variant from `option_values`, which scales to 2,048
// variants where a client lookup over `product.variants` stops at 250.
export const regionUrl = (
  productUrl: string,
  { optionValueIds, sellingPlanId }: RegionParams
): string => {
  const url = new URL(productUrl, window.location.origin)
  if (optionValueIds.length > 0) {
    url.searchParams.set('option_values', optionValueIds.join(','))
  }
  if (sellingPlanId) url.searchParams.set('selling_plan', sellingPlanId)
  return url.toString()
}

const clampQuantity = (input: HTMLInputElement, value: number): string => {
  const min = Number(input.min) || 1
  const max = Number(input.max) || Infinity
  const step = Number(input.step) || 1
  const stepped = min + Math.round((value - min) / step) * step
  return String(Math.min(Math.max(stepped, min), max))
}

const ID_ATTRIBUTES = [
  'id',
  'for',
  'name',
  'aria-controls',
  'aria-describedby',
  'aria-labelledby',
]

// A form re-rendered from another section (a featured product renders through
// the quick-shop section) carries that form's id in its ids and names.
const remapIds = (root: Element, from: string, to: string): void => {
  if (from === to) return
  for (const element of [root, ...root.querySelectorAll('*')]) {
    for (const attribute of ID_ATTRIBUTES) {
      const value = element.getAttribute(attribute)
      if (value?.includes(from)) {
        element.setAttribute(attribute, value.split(from).join(to))
      }
    }
  }
}

// Replaces every region of the live form with its re-rendered copy. The
// shopper's quantity survives, clamped to the new variant's quantity rule.
export const swapRegions = (form: Element, next: Element): void => {
  form.querySelectorAll(`[${REGION}]`).forEach((region) => {
    const name = region.getAttribute(REGION)
    const replacement = next.querySelector(`[${REGION}="${name}"]`)
    if (!replacement) return
    const quantity = region.querySelector<HTMLInputElement>(QUANTITY_INPUT)
    const imported = document.importNode(replacement, true)
    remapIds(imported, next.id, form.id)
    const nextQuantity =
      imported.querySelector<HTMLInputElement>(QUANTITY_INPUT)
    if (quantity && nextQuantity) {
      nextQuantity.value = clampQuantity(nextQuantity, Number(quantity.value))
    }
    region.replaceWith(imported)
  })
}
