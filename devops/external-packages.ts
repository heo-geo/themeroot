import fs from 'fs'
import path from 'path'

// Runtime packages a bundle imports by subpath ("swiper/modules"); each one
// gets its own self-hosted asset and import-map entry.
export const PACKAGE_SUBPATHS: Record<string, string[]> = {
  '@tanstack/query-core': [],
  'swiper': ['modules'],
}

/**
 * Modules served from a CDN instead of self-hosted assets: mapped in the
 * import map and kept external by the bundlers. `@shopify/standard-events` is only
 * published on Shopify's CDN; its types are vendored by
 * `pnpm standard-events:types`.
 */
export const CDN_IMPORTS: Record<string, string> = {
  '@shopify/standard-events':
    'https://cdn.shopify.com/storefront/standard-events.js',
}

// Every runtime package specifier, subpaths included, that bundles keep external.
export const getExternalSpecifiers = (packageNames: string[]): string[] => {
  const externals: string[] = [...packageNames]

  for (const pkg of packageNames) {
    const subPaths = PACKAGE_SUBPATHS[pkg]
    if (subPaths) {
      for (const subPath of subPaths) {
        externals.push(`${pkg}/${subPath}`)
      }
    }
  }

  return externals
}

// React imports resolve to Preact's compat layer in core and section bundles.
export const PREACT_ALIASES = {
  'react': 'preact/compat',
  'react-dom': 'preact/compat',
  'react-dom/client': 'preact/compat/client',
  'react/jsx-runtime': 'preact/jsx-runtime',
  'react/jsx-dev-runtime': 'preact/jsx-runtime',
} as const

// Cached: package.json is read once per process.
let _externalDepsCache: string[] | null = null

export const getExternalDependencies = (): string[] => {
  if (_externalDepsCache) return _externalDepsCache
  const packageJsonPath = path.join(process.cwd(), 'package.json')
  const raw: unknown = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'))
  const deps =
    typeof raw === 'object' && raw !== null && 'dependencies' in raw
      ? raw.dependencies
      : undefined
  _externalDepsCache = [
    ...getExternalSpecifiers(
      typeof deps === 'object' && deps !== null ? Object.keys(deps) : []
    ),
    ...Object.keys(CDN_IMPORTS),
  ]
  return _externalDepsCache
}
