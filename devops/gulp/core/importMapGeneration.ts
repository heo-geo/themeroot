import fs from 'fs'
import path from 'path'
import { paths } from '../../paths.js'
import { getConsoleLogColors } from '../../utils/getConsoleLogColors.js'
import { CDN_IMPORTS } from '../../external-packages.js'
import { readPackageManifest } from './bundlePackages.js'
import { config } from '../../buildConfig.js'

const generateImportMap = (): Record<string, string> | null => {
  const manifest = readPackageManifest()

  if (!manifest) {
    return null
  }

  const imports: Record<string, string> = {}
  for (const [specifier, fileName] of Object.entries(manifest)) {
    imports[specifier] = `{{ '${fileName}' | asset_url }}`
  }
  return { ...imports, ...CDN_IMPORTS }
}

const generateSnippetContent = (imports: Record<string, string>): string => {
  const entries = Object.entries(imports)
    .map(([specifier, assetUrl]) => `    "${specifier}": "${assetUrl}"`)
    .join(',\n')

  return `{% comment %}
  AUTO-GENERATED FILE - DO NOT EDIT
  Generated from package.json dependencies (self-hosted in assets) and
  CDN_IMPORTS in devops/external-packages.ts
{% endcomment %}

<script type="importmap">
{
  "imports": {
${entries}
  }
}
</script>
`
}

export const importMapGeneration = async (): Promise<void> => {
  try {
    const imports = generateImportMap()
    if (!imports) {
      console.warn(
        getConsoleLogColors('warn'),
        'Package manifest not found — skipping import map generation. Run "pnpm run build:packages" to generate it.'
      )
      return
    }
    const snippetContent = generateSnippetContent(imports)
    const outputPath = path.join(
      paths.snippets,
      `${config.importMapSnippetName}.liquid`
    )
    fs.writeFileSync(outputPath, snippetContent, 'utf-8')
    console.log(
      getConsoleLogColors('success'),
      '✓ import-map snippet generated (self-hosted)'
    )
  } catch (err) {
    console.error(getConsoleLogColors('error'), 'Import map generation failed')
    throw err
  }
}
