import { afterEach, describe, expect, it, vi } from 'vitest'
import { sectionInit } from './section-initializer'

const renderSections = (className: string, ids: string[]): void => {
  document.body.innerHTML = ids
    .map(
      (id) =>
        `<div id="shopify-section-${id}" class="shopify-section">` +
        `<div id="${id}" class="${className}"></div></div>`
    )
    .join('')
}

const reloadSection = (id: string): void => {
  document
    .getElementById(`shopify-section-${id}`)
    ?.dispatchEvent(new Event('shopify:section:load', { bubbles: true }))
}

describe('sectionInit', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('initializes the other sections when one throws', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    renderSections('js-throwing-section', ['a', 'b', 'c'])
    const initialized: string[] = []

    sectionInit('js-throwing-section', {
      onInit: (_, id) => {
        if (id === 'a') throw new Error('broken settings')
        initialized.push(id)
        return undefined
      },
    })

    expect(initialized).toEqual(['b', 'c'])
    expect(error).toHaveBeenCalledOnce()
  })

  it('re-initializes after a throwing cleanup', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    renderSections('js-cleanup-section', ['a'])
    let inits = 0

    sectionInit('js-cleanup-section', {
      onInit: () => {
        inits += 1
        return () => {
          throw new Error('already removed')
        }
      },
    })
    reloadSection('a')

    expect(inits).toBe(2)
  })
})
