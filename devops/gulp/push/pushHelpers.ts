import fs from 'fs'
import path from 'path'
import { paths } from '../../paths.js'
import { config } from '../../buildConfig.js'
import { resolveSnippetRelPath } from '../snippets/snippetCompilation.js'
import { resolveBlockRelPath } from '../blocks/blockCompilation.js'

/**
 * Returns the theme-relative paths written by compileSingleSection for the
 * given section name. Includes the JS asset only when the section has a script
 * entry point (index.ts or index.tsx).
 */
export const getSectionPushFiles = (sectionName: string): string[] => {
  const sectionDir = path.join(paths.src.sections, sectionName)
  const prefix = `${config.sectionPrefix}-${sectionName}`
  const files: string[] = [`sections/${prefix}.liquid`]
  if (
    fs.existsSync(path.join(sectionDir, 'index.ts')) ||
    fs.existsSync(path.join(sectionDir, 'index.tsx'))
  ) {
    files.push(`assets/${prefix}-scripts.min.js`)
  }
  return files
}

/**
 * Returns the theme-relative paths written by compileSingleSnippet for the
 * given path relative to src/snippets (e.g. "icon-arrow" or "[icon]/arrow").
 * Includes the styles snippet only when style.scss exists.
 */
export const getSnippetPushFiles = (relPath: string): string[] => {
  const { name, folderPath } = resolveSnippetRelPath(relPath)
  const prefix = `${config.snippetPrefix}-${name}`
  const files: string[] = [`snippets/${prefix}.liquid`]
  if (fs.existsSync(path.join(folderPath, 'style.scss'))) {
    files.push(`snippets/${prefix}-styles.liquid`)
  }
  return files
}

/**
 * Returns theme-relative push paths for every section currently in src/sections/.
 * Used when a core file changes and all section bundles need to be re-pushed.
 */
export const getAllSectionPushFiles = (): string[] => {
  if (!fs.existsSync(paths.src.sections)) return []
  return fs
    .readdirSync(paths.src.sections, { withFileTypes: true })
    .filter((d: fs.Dirent) => d.isDirectory())
    .flatMap((d: fs.Dirent) => getSectionPushFiles(d.name))
}

/**
 * Files written by coreCompilation in watch mode (skipImportMap=true).
 * The import-map snippet is intentionally excluded — it is skipped during
 * watch-mode core compilation.
 */
/**
 * Returns the theme-relative path written by compileSingleBlock for the
 * given path relative to src/blocks (e.g. "layout/group"). Blocks have no
 * separate styles output (unlike snippets) — CSS is folded into the global
 * stylesheet via the SCSS aggregator, not pushed per-block.
 */
export const getBlockPushFiles = (relPath: string): string[] => {
  const { type } = resolveBlockRelPath(relPath)
  return [`blocks/_${config.blockPrefix}-${type}.liquid`]
}

export const getConfigPushFiles = (fileName: string): string[] => [
  `config/${fileName}`,
]

export const getLayoutPushFiles = (fileName: string): string[] => [
  `layout/${fileName}`,
]

export const getLocalesPushFiles = (fileName: string): string[] => [
  `locales/${fileName}`,
]

export const getTemplatesPushFiles = (fileName: string): string[] => [
  `templates/${fileName}`,
]

export const CORE_PUSH_FILES: readonly string[] = [
  `assets/${config.coreMainStylesName}.css`,
  `assets/${config.coreMainScriptsName}.min.js`,
  `snippets/${config.themeLocalesSnippetName}.liquid`,
]
