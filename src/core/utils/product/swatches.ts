import { z } from 'zod'
import { themeConfig } from '../../themeConfig'

const COLOR_MAP: Record<string, string> = {
  aqua: '#00ffff',
  beige: '#f5f5dc',
  black: '#000000',
  blush: '#de5d83',
  blue: '#0000ff',
  brown: '#a52a2a',
  burgundy: '#800020',
  camel: '#c19a6b',
  champagne: '#f7e7ce',
  charcoal: '#36454f',
  cobalt: '#0047ab',
  coral: '#ff7f50',
  cream: '#fffdd0',
  cyan: '#00ffff',
  emerald: '#50c878',
  forest: '#228b22',
  'forest-green': '#228b22',
  fuchsia: '#ff00ff',
  gold: '#ffd700',
  gray: '#808080',
  green: '#008000',
  grey: '#808080',
  indigo: '#4b0082',
  ivory: '#fffff0',
  khaki: '#c3b091',
  lavender: '#e6e6fa',
  lilac: '#c8a2c8',
  lime: '#00ff00',
  magenta: '#ff00ff',
  maroon: '#800000',
  mint: '#98ff98',
  mustard: '#ffdb58',
  navy: '#001f3f',
  'navy-blue': '#001f3f',
  nude: '#e3bc9a',
  'off-white': '#faf9f6',
  olive: '#808000',
  orange: '#ffa500',
  pink: '#ffc0cb',
  purple: '#800080',
  red: '#ff0000',
  rose: '#ff007f',
  'royal-blue': '#4169e1',
  rust: '#b7410e',
  sand: '#c2b280',
  silver: '#c0c0c0',
  sky: '#87ceeb',
  'sky-blue': '#87ceeb',
  slate: '#708090',
  tan: '#d2b48c',
  taupe: '#483c32',
  teal: '#008080',
  turquoise: '#40e0d0',
  violet: '#ee82ee',
  white: '#ffffff',
  yellow: '#ffff00',
}

const SwatchSchema = z.looseObject({
  color: z.string().nullable(),
  image: z.string().nullable(),
})

const ThemeSwatchEntrySchema = SwatchSchema.extend({
  key: z.string(),
  aliases: z.array(z.string()).default([]),
})

const ThemeSwatchCatalogSchema = z.looseObject({
  option_titles: z.string().default('Color'),
  entries: z.array(ThemeSwatchEntrySchema).default([]),
})

export type Swatch = z.infer<typeof SwatchSchema>
type ThemeSwatchCatalog = z.infer<typeof ThemeSwatchCatalogSchema>

const EMPTY_CATALOG: ThemeSwatchCatalog = {
  option_titles: 'Color',
  entries: [],
}

type SwatchIndex = {
  optionTitles: Set<string>
  swatches: Map<string, Swatch>
}

let cachedIndex: SwatchIndex | undefined

export const normalizeSwatchKey = (value: string): string =>
  value
    .trim()
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')

const buildIndex = (catalog: ThemeSwatchCatalog): SwatchIndex => {
  const swatches = new Map<string, Swatch>()
  catalog.entries.forEach(({ key, aliases, color, image }) => {
    if (!color && !image) return
    const names = [key, ...aliases].map(normalizeSwatchKey)
    names.forEach((name) => {
      if (name && !swatches.has(name)) swatches.set(name, { color, image })
    })
  })
  return {
    optionTitles: new Set(
      catalog.option_titles.split(',').map(normalizeSwatchKey)
    ),
    swatches,
  }
}

const readCatalog = (): ThemeSwatchCatalog => {
  const element = document.querySelector('.js-theme-swatch-catalog')
  if (!element?.textContent) {
    return EMPTY_CATALOG
  }

  try {
    const raw: unknown = JSON.parse(element.textContent)
    const result = ThemeSwatchCatalogSchema.safeParse(raw)
    if (result.success) {
      return result.data
    }

    console.error(
      `${themeConfig.themeName} Invalid theme swatch catalog`,
      result.error
    )
  } catch (error) {
    console.error(
      `${themeConfig.themeName} Unable to parse theme swatch catalog`,
      error
    )
  }
  return EMPTY_CATALOG
}

// Parsed on the first swatch lookup, not at load: most pages never ask
const getSwatchIndex = (): SwatchIndex => {
  cachedIndex ??= buildIndex(readCatalog())
  return cachedIndex
}

export const isConfiguredSwatchOption = (optionName: string): boolean =>
  getSwatchIndex().optionTitles.has(normalizeSwatchKey(optionName))

const getCustomSwatch = (value: string): Swatch | null =>
  getSwatchIndex().swatches.get(normalizeSwatchKey(value)) ?? null

const getFallbackSwatch = (value: string): Swatch | null => {
  const color = COLOR_MAP[normalizeSwatchKey(value)]
  return color ? { color, image: null } : null
}

export const resolveSwatch = (
  nativeSwatch: Swatch | undefined,
  value: string
): Swatch | null => {
  if (nativeSwatch?.image || nativeSwatch?.color) {
    return nativeSwatch
  }
  return getCustomSwatch(value) ?? getFallbackSwatch(value)
}
