import { z } from 'zod'

// Mirrored by the `sample` in src/snippets/[layout]/head/snippet.liquid.
const SAMPLE_CENTS = 123456

const MoneyConfigSchema = z.looseObject({
  currency: z.string(),
  format: z.string(),
  formatWithCurrency: z.string(),
  showCurrencyCode: z.boolean(),
  sample: z.string(),
})

type MoneyConfig = z.infer<typeof MoneyConfigSchema>

type Separators = { thousands: string; decimal: string; precision: number }

const AMOUNT: Separators = { thousands: ',', decimal: '.', precision: 2 }

// Shopify's money format placeholders.
const PLACEHOLDERS: Record<string, Separators> = {
  amount: AMOUNT,
  amount_no_decimals: { thousands: ',', decimal: '.', precision: 0 },
  amount_with_comma_separator: { thousands: '.', decimal: ',', precision: 2 },
  amount_no_decimals_with_comma_separator: {
    thousands: '.',
    decimal: ',',
    precision: 0,
  },
  amount_with_space_separator: { thousands: ' ', decimal: ',', precision: 2 },
  amount_no_decimals_with_space_separator: {
    thousands: ' ',
    decimal: ',',
    precision: 0,
  },
  amount_with_apostrophe_separator: {
    thousands: "'",
    decimal: '.',
    precision: 2,
  },
  amount_with_period_and_space_separator: {
    thousands: ' ',
    decimal: '.',
    precision: 2,
  },
}

const FALLBACK_CONFIG: MoneyConfig = {
  currency: '',
  format: '{{amount}}',
  formatWithCurrency: '{{amount}}',
  showCurrencyCode: false,
  sample: '',
}

// Merchant formats may carry HTML or entities (`&euro;{{amount}}`), but
// callers render text.
const toText = (html: string): string =>
  new DOMParser().parseFromString(html, 'text/html').documentElement
    .textContent ?? ''

const formatAmount = (
  cents: number,
  { thousands, decimal, precision }: Separators
): string => {
  // Always hundredths, even for JPY/KRW: Shopify appends two digits to
  // currencies without subunits.
  const [whole = '0', fraction] = (cents / 100).toFixed(precision).split('.')
  const grouped = whole.replace(/\d(?=(\d{3})+(?!\d))/g, `$&${thousands}`)
  return fraction ? `${grouped}${decimal}${fraction}` : grouped
}

const render = (cents: number, format: string, currency: string): string =>
  format.replace(/{{\s*(\w+)\s*}}/g, (_, placeholder: string) =>
    placeholder === 'currency'
      ? currency
      : formatAmount(cents, PLACEHOLDERS[placeholder] ?? AMOUNT)
  )

let config: MoneyConfig | undefined

const loadConfig = (): MoneyConfig => {
  const result = MoneyConfigSchema.safeParse(window.themeMoney)
  if (!result.success) {
    console.warn('[money] window.themeMoney is missing or invalid', {
      issues: result.error.issues,
    })
    return FALLBACK_CONFIG
  }
  const loaded = {
    ...result.data,
    format: toText(result.data.format),
    formatWithCurrency: toText(result.data.formatWithCurrency),
    sample: toText(result.data.sample),
  }
  // Liquid's `| money` is the reference: flag any drift once.
  const rendered = render(SAMPLE_CENTS, loaded.format, loaded.currency)
  if (loaded.sample && rendered !== loaded.sample) {
    console.warn('[money] JS formatting differs from Liquid', {
      currency: loaded.currency,
      js: rendered,
      liquid: loaded.sample,
    })
  }
  return loaded
}

type FormatMoneyOptions = {
  // Defaults to Theme settings > Currency format > Show currency codes.
  withCurrency?: boolean
}

// `cents` is in the shopper's (presentment) currency, as Shopify's cart,
// product and search data provide it.
export const formatMoney = (
  cents: number,
  { withCurrency }: FormatMoneyOptions = {}
): string => {
  config ??= loadConfig()
  const useCode = withCurrency ?? config.showCurrencyCode
  return render(
    cents,
    useCode ? config.formatWithCurrency : config.format,
    config.currency
  )
}
