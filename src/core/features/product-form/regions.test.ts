import { describe, expect, it } from 'vitest'
import { regionUrl, swapRegions } from './regions'

const fragment = (html: string): HTMLElement => {
  const root = document.createElement('div')
  root.innerHTML = html
  return root
}

describe('regionUrl', () => {
  it('asks for the selected option values and selling plan', () => {
    const url = new URL(
      regionUrl('/products/tee', {
        optionValueIds: ['11', '22'],
        sellingPlanId: '9',
      })
    )
    expect(url.pathname).toBe('/products/tee')
    expect(url.searchParams.get('option_values')).toBe('11,22')
    expect(url.searchParams.get('selling_plan')).toBe('9')
  })

  it('leaves out empty parameters', () => {
    const url = new URL(regionUrl('/products/tee', { optionValueIds: [] }))
    expect(url.search).toBe('')
  })
})

describe('swapRegions', () => {
  it('replaces each region and leaves the rest of the form alone', () => {
    const form = fragment(
      '<p id="keep">x</p><div data-product-region="price">$10</div>'
    )
    swapRegions(form, fragment('<div data-product-region="price">$12</div>'))
    expect(
      form.querySelector('[data-product-region="price"]')?.textContent
    ).toBe('$12')
    expect(form.querySelector('#keep')).not.toBeNull()
  })

  it('keeps the quantity within the new quantity rule', () => {
    const quantity = (value: string, rule = '') =>
      `<div data-product-region="quantity"><input name="quantity" value="${value}" ${rule}></div>`
    const form = fragment(quantity('7'))
    swapRegions(form, fragment(quantity('2', 'min="2" max="6" step="2"')))
    expect(form.querySelector('input')?.value).toBe('6')
  })

  it('renames ids from a form rendered by another section', () => {
    const form = fragment('<div data-product-region="options"></div>')
    form.id = 'ProductForm-a-1'
    const next = fragment(
      '<div data-product-region="options"><input id="ProductForm-b-1-1-1" name="ProductForm-b-1-option-1"><label for="ProductForm-b-1-1-1"></label></div>'
    )
    next.id = 'ProductForm-b-1'
    swapRegions(form, next)
    expect(form.querySelector('input')?.id).toBe('ProductForm-a-1-1-1')
    expect(form.querySelector('input')?.name).toBe('ProductForm-a-1-option-1')
    expect(form.querySelector('label')?.htmlFor).toBe('ProductForm-a-1-1-1')
  })
})
