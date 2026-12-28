import { z } from 'zod'

const LocaleReplacementsSchema = z.record(z.string(), z.string())

const ThemeLocalesSchema = z.record(z.string(), z.string())

export type LocaleReplacements = z.infer<typeof LocaleReplacementsSchema>
export type ThemeLocales = z.infer<typeof ThemeLocalesSchema>

export type GetLocaleStringOptions = {
  replacements?: LocaleReplacements
  fallback?: string
}

export type GetLocaleStringFn = (
  key: string,
  options?: GetLocaleStringOptions
) => string

declare global {
  interface Window {
    themeLocales?: ThemeLocales
  }
}

let cachedLocales: ThemeLocales | null = null
const decodedCache = new Map<string, string>()
let textAreaElement: HTMLTextAreaElement | null = null

const getValidatedLocales = (): ThemeLocales | null => {
  if (cachedLocales !== null) {
    return cachedLocales
  }
  const result = ThemeLocalesSchema.safeParse(window.themeLocales)
  if (result.success) {
    cachedLocales = result.data
  }
  return cachedLocales
}

const getTextArea = (): HTMLTextAreaElement => {
  if (!textAreaElement) {
    textAreaElement = document.createElement('textarea')
  }
  return textAreaElement
}

const decodeValue = (value: string): string => {
  const cached = decodedCache.get(value)
  if (cached !== undefined) {
    return cached
  }
  const textArea = getTextArea()
  try {
    textArea.innerHTML = decodeURIComponent(value)
  } catch {
    textArea.innerHTML = value
  }
  const decoded = textArea.value
  decodedCache.set(value, decoded)
  return decoded
}

const isValidReplacements = (
  replacements: unknown
): replacements is LocaleReplacements => {
  return LocaleReplacementsSchema.safeParse(replacements).success
}

export const getLocaleString: GetLocaleStringFn = (key, options) => {
  const { replacements, fallback } = options ?? {}

  if (typeof key !== 'string' || key.trim() === '') {
    console.warn('getLocaleString: key must be a non-empty string')
    return fallback ?? ''
  }

  try {
    const locale = getValidatedLocales()
    if (!locale) {
      console.warn('getLocaleString: themeLocales is not available or invalid')
      return fallback ?? ''
    }

    const value = locale[key]
    if (typeof value !== 'string') {
      console.warn(`getLocaleString: no valid string found for key "${key}"`)
      return fallback ?? ''
    }

    let decodedValue = decodeValue(value)

    if (replacements !== undefined) {
      if (!isValidReplacements(replacements)) {
        console.warn(
          'getLocaleString: replacements must be a valid Record<string, string>'
        )
        return decodedValue
      }

      for (const [placeholder, replacement] of Object.entries(replacements)) {
        const regex = new RegExp(
          `{{\\s*${placeholder.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`)}\\s*}}`,
          'g'
        )
        decodedValue = decodedValue.replace(regex, () => replacement)
      }
    }

    return decodedValue
  } catch (err) {
    console.error(`Error retrieving locale string for key "${key}"`, err)
    return fallback ?? ''
  }
}
