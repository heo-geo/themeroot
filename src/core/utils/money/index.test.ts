import { afterEach, describe, expect, it, vi } from 'vitest'

// formatMoney caches window.themeMoney on first use, so each case re-imports.
const loadFormatMoney = async (themeMoney: unknown) => {
  vi.resetModules()
  window.themeMoney = themeMoney
  const { formatMoney } = await import('./index')
  return formatMoney
}

const usd = {
  currency: 'USD',
  format: '${{amount}}',
  formatWithCurrency: '${{amount}} USD',
  showCurrencyCode: false,
  sample: '$1,234.56',
}

afterEach(() => {
  window.themeMoney = undefined
  vi.restoreAllMocks()
})

describe('formatMoney', () => {
  it('formats cents with the shop format', async () => {
    const formatMoney = await loadFormatMoney(usd)
    expect(formatMoney(123456)).toBe('$1,234.56')
    expect(formatMoney(5)).toBe('$0.05')
  })

  it('uses the currency format when asked or when the setting is on', async () => {
    expect((await loadFormatMoney(usd))(100, { withCurrency: true })).toBe(
      '$1.00 USD'
    )
    expect(
      (await loadFormatMoney({ ...usd, showCurrencyCode: true }))(100)
    ).toBe('$1.00 USD')
  })

  it('supports separator placeholders and HTML entities in the format', async () => {
    const formatMoney = await loadFormatMoney({
      ...usd,
      currency: 'EUR',
      format: '&euro;{{amount_with_comma_separator}}',
      sample: '€1.234,56',
    })
    expect(formatMoney(123456)).toBe('€1.234,56')
  })

  it('drops decimals for no-decimal placeholders', async () => {
    const formatMoney = await loadFormatMoney({
      ...usd,
      currency: 'JPY',
      format: '¥{{amount_no_decimals}}',
      sample: '¥1,235',
    })
    expect(formatMoney(123456)).toBe('¥1,235')
  })

  it('warns when JS formatting drifts from the Liquid sample', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const formatMoney = await loadFormatMoney({ ...usd, sample: '$1.234,56' })
    formatMoney(100)
    expect(warn).toHaveBeenCalledWith(
      '[money] JS formatting differs from Liquid',
      expect.objectContaining({ js: '$1,234.56', liquid: '$1.234,56' })
    )
  })

  it('falls back to a bare amount when window.themeMoney is invalid', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const formatMoney = await loadFormatMoney(undefined)
    expect(formatMoney(123456)).toBe('1,234.56')
    expect(warn).toHaveBeenCalled()
  })
})
