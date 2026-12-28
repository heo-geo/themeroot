import fs from 'fs'
import path from 'path'
import { pathToFileURL } from 'url'
import { paths } from '../paths.js'
import { getConsoleLogColors } from '../utils/getConsoleLogColors.js'

const SOURCE = 'https://cdn.shopify.com/storefront/standard-events.d.ts'
const SPECIFIER = '@shopify/standard-events'
export const VENDORED_TYPES = path.join(
  paths.root,
  'src/core/shopify-standard/connector/standard-events.d.ts'
)

// The CDN file is a module; wrapping it in `declare module` lets the bare
// specifier resolve without an npm package. Nested declarations are already
// ambient, so their `declare` keyword has to go.
export const wrapDeclarations = (source: string): string => {
  const version = /^\/\/ version: (\S+)/m.exec(source)?.[1] ?? 'unknown'
  const body = source
    .replace(/^\/\/ version: .*\n/m, '')
    .replace(/^export \{\};?\s*$/gm, '')
    .replace(/^(export )?declare /gm, '$1')
    .trimEnd()
    .split('\n')
    .map((line) => (line === '' ? line : `  ${line}`))
    .join('\n')

  return `// Vendored from ${SOURCE} (version: ${version}).
// Refresh with \`pnpm standard-events:types\`; do not edit by hand.
declare module '${SPECIFIER}' {
${body}
}
`
}

const vendorStandardEvents = async (): Promise<void> => {
  const response = await fetch(SOURCE)
  if (!response.ok) {
    throw new Error(
      `Fetching ${SOURCE} failed: ${response.status} ${response.statusText}`
    )
  }
  fs.writeFileSync(VENDORED_TYPES, wrapDeclarations(await response.text()))
  console.log(
    getConsoleLogColors('success'),
    `✓ ${path.relative(paths.root, VENDORED_TYPES).split(path.sep).join('/')} updated from ${SOURCE}`
  )
}

const entryPath = process.argv[1]

if (entryPath && import.meta.url === pathToFileURL(entryPath).href) {
  vendorStandardEvents().catch((error: unknown) => {
    console.error(
      getConsoleLogColors('error'),
      'standard-events:types failed:',
      error
    )
    process.exitCode = 1
  })
}
