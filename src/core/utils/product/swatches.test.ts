import { afterEach, describe, expect, it, vi } from 'vitest'

// The catalog is read from the DOM once and cached, so each case re-imports.
const loadSwatches = async (catalog?: unknown) => {
  vi.resetModules()
  document.body.innerHTML =
    catalog === undefined
      ? ''
      : `<script class="js-theme-swatch-catalog" type="application/json">${JSON.stringify(catalog)}</script>`
  return import('./swatches')
}

const catalog = {
  option_titles: 'Color, Colour',
  entries: [
    { key: 'Midnight', color: '#101030', image: null, aliases: ['Night Sky'] },
  ],
}

afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('swatches', () => {
  it('normalizes keys across case, spacing and punctuation', async () => {
    const { normalizeSwatchKey } = await loadSwatches()
    expect(normalizeSwatchKey('  Navy Blue ')).toBe('navy-blue')
    expect(normalizeSwatchKey('Off/White!')).toBe('off-white')
  })

  it('resolves native → catalog key/alias → built-in color map → null', async () => {
    const { resolveSwatch } = await loadSwatches(catalog)
    const native = { color: '#abcdef', image: null }
    expect(resolveSwatch(native, 'Midnight')).toBe(native)
    expect(resolveSwatch(undefined, 'night sky')).toEqual({
      color: '#101030',
      image: null,
    })
    expect(resolveSwatch(undefined, 'Navy Blue')).toEqual({
      color: '#001f3f',
      image: null,
    })
    expect(resolveSwatch(undefined, 'Plaid')).toBeNull()
  })

  it('matches configured option titles from the catalog', async () => {
    const { isConfiguredSwatchOption } = await loadSwatches(catalog)
    expect(isConfiguredSwatchOption('colour')).toBe(true)
    expect(isConfiguredSwatchOption('Size')).toBe(false)
  })

  it('falls back to an empty catalog when the JSON is invalid', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { isConfiguredSwatchOption, resolveSwatch } = await loadSwatches({
      entries: 'nope',
    })
    expect(isConfiguredSwatchOption('Color')).toBe(true)
    expect(resolveSwatch(undefined, 'Midnight')).toBeNull()
  })
})
