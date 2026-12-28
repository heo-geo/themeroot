import fs from 'fs'
import path from 'path'
import * as esbuild from 'esbuild'
import { paths } from '../../paths.js'
import { getConsoleLogColors } from '../../utils/getConsoleLogColors.js'
import { PACKAGE_SUBPATHS } from '../../external-packages.js'
import { config } from '../../buildConfig.js'

const PACKAGE_ASSET_PREFIX = config.packageAssetPrefix

/**
 * Derives the output asset filename for a package specifier.
 */
const getFileName = (pkg: string, subPath?: string): string => {
  const safeName = pkg.replace(/[^a-zA-Z0-9]/g, '-')
  const safeSubPath = subPath?.replace(/[^a-zA-Z0-9]/g, '-')
  return safeSubPath
    ? `${PACKAGE_ASSET_PREFIX}-${safeName}-${safeSubPath}.esm.js`
    : `${PACKAGE_ASSET_PREFIX}-${safeName}.esm.js`
}

/**
 * Bundles a single package entry point (or subpath) from node_modules using
 * esbuild. All other known packages are marked as external so they resolve
 * via the import map rather than being double-bundled.
 */
const bundlePackage = async (
  specifier: string,
  externalPackages: string[],
  outputPath: string
): Promise<void> => {
  await esbuild.build({
    entryPoints: [specifier],
    bundle: true,
    minify: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2020',
    external: externalPackages.filter((p) => p !== specifier),
    outfile: outputPath,
    sourcemap: false,
    logLevel: 'silent',
  })
}

// Bundles each `dependencies` entry into assets/ and writes the manifest the
// import map is generated from.
export const bundlePackages = async (): Promise<void> => {
  console.log(
    getConsoleLogColors('info'),
    'Building self-hosted packages from node_modules...'
  )

  const packageJsonPath = path.join(process.cwd(), 'package.json')
  const raw: unknown = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'))
  const deps =
    typeof raw === 'object' && raw !== null && 'dependencies' in raw
      ? raw.dependencies
      : undefined
  const stringEntries =
    typeof deps === 'object' && deps !== null
      ? Object.entries(deps).filter(
          (entry): entry is [string, string] => typeof entry[1] === 'string'
        )
      : []
  const dependencies: Record<string, string> = Object.fromEntries(stringEntries)

  if (Object.keys(dependencies).length === 0) {
    console.warn(getConsoleLogColors('warn'), 'No dependencies found')
    return
  }

  // Collect all specifiers (package + subpaths) so we can mark each other as external
  const allSpecifiers: string[] = []
  for (const pkg of Object.keys(dependencies)) {
    allSpecifiers.push(pkg)
    for (const sub of PACKAGE_SUBPATHS[pkg] ?? []) {
      allSpecifiers.push(`${pkg}/${sub}`)
    }
  }

  const manifest: Record<string, string> = {}

  type SpecifierEntry = { specifier: string; subPath: string | undefined }

  for (const pkg of Object.keys(dependencies)) {
    const entries: SpecifierEntry[] = [
      { specifier: pkg, subPath: undefined },
      ...(PACKAGE_SUBPATHS[pkg] ?? []).map((sub): SpecifierEntry => ({
        specifier: `${pkg}/${sub}`,
        subPath: sub,
      })),
    ]

    for (const { specifier, subPath } of entries) {
      const fileName = getFileName(pkg, subPath)
      const outputPath = path.join(paths.assets, fileName)

      console.log(getConsoleLogColors('info'), `  Building: ${specifier}`)

      try {
        await bundlePackage(specifier, allSpecifiers, outputPath)
        manifest[specifier] = fileName
        console.log(getConsoleLogColors('success'), `  ✓ ${specifier}`)
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        console.error(
          getConsoleLogColors('error'),
          `  ✗ ${specifier}: ${message}`
        )
        throw err
      }
    }
  }

  fs.writeFileSync(
    path.join(paths.assets, config.packageManifestName),
    JSON.stringify(manifest, null, 2),
    'utf-8'
  )

  console.log(
    getConsoleLogColors('success'),
    `✓ Built ${Object.keys(manifest).length} packages`
  )
}

/**
 * Reads the package manifest for import map generation
 */
export const readPackageManifest = (): Record<string, string> | null => {
  const manifestPath = path.join(paths.assets, config.packageManifestName)
  if (!fs.existsSync(manifestPath)) return null
  return JSON.parse(fs.readFileSync(manifestPath, 'utf-8'))
}
