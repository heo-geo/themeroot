import fs from 'fs'
import path from 'path'
import { paths } from '../../paths.js'
import { config } from '../../buildConfig.js'
import { getConsoleLogColors } from '../../utils/getConsoleLogColors.js'

// Recursively flattens { "a": { "b": "val" } } → { "a.b": "val" }
const flattenLocale = (node: unknown, prefix = ''): Record<string, string> => {
  if (typeof node !== 'object' || node === null || Array.isArray(node))
    return {}
  const result: Record<string, string> = {}
  for (const [key, value] of Object.entries(node)) {
    const fullKey = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'string') {
      result[fullKey] = value
    } else {
      Object.assign(result, flattenLocale(value, fullKey))
    }
  }
  return result
}

// The theme's default locale (`<lang>.default.json`, not the schema file):
// every key exists there, whichever language is the default.
const findDefaultLocale = (): string | undefined =>
  fs.existsSync(paths.locales)
    ? fs
        .readdirSync(paths.locales)
        .find((file) => file.endsWith('.default.json'))
    : undefined

export const localeSnippetGeneration = (): void => {
  const localeFile = findDefaultLocale()

  if (!localeFile) {
    console.warn(
      getConsoleLogColors('warn'),
      'No *.default.json locale found — skipping locale snippet'
    )
    return
  }

  const localePath = path.join(paths.locales, localeFile)
  const src = fs
    .readFileSync(localePath, 'utf-8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
  const parsed: unknown = JSON.parse(src)
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    console.warn(
      getConsoleLogColors('warn'),
      `${localeFile} has unexpected format — skipping locale snippet`
    )
    return
  }
  const flat = flattenLocale(parsed)

  const entries = Object.keys(flat)
    .map(
      (key) =>
        `  ${JSON.stringify(key)}: {{ ${JSON.stringify(key)} | t | json }}`
    )
    .join(',\n')

  const content = [
    `{% comment %}DO NOT EDIT — AUTO-GENERATED from locales/${localeFile} on every build.{% endcomment %}`,
    `<script>`,
    `  window.themeLocales = {`,
    entries,
    `  }`,
    `</script>`,
    ``,
  ].join('\n')

  const outputPath = path.join(
    paths.snippets,
    `${config.themeLocalesSnippetName}.liquid`
  )
  fs.writeFileSync(outputPath, content, 'utf-8')
  console.log(
    getConsoleLogColors('success'),
    '✓ theme locales snippet generated'
  )
}
