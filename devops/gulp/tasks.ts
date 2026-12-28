import { series, watch, parallel } from 'gulp'
import path from 'path'
import { rm, readdir, writeFile } from 'fs/promises'
import { config } from '../buildConfig.js'
import { coreCompilation } from './core/core-compilation.js'
import { bundlePackages } from './core/bundlePackages.js'
import {
  sectionCompilation,
  compileSingleSection,
} from './sections/sectionCompilation.js'
import {
  snippetCompilation,
  compileSingleSnippet,
  resolveSnippetRelPath,
} from './snippets/snippetCompilation.js'
import {
  blockCompilation,
  compileSingleBlock,
  resolveBlockRelPath,
} from './blocks/blockCompilation.js'
import { enqueuePush, initPush } from './push/shopifyPush.js'
import {
  FRAGMENT_EXTENSION,
  findFragmentUsers,
} from '../utils/schemaFragments.js'
import {
  getSectionPushFiles,
  getSnippetPushFiles,
  getAllSectionPushFiles,
  getBlockPushFiles,
  getConfigPushFiles,
  getLayoutPushFiles,
  getLocalesPushFiles,
  getTemplatesPushFiles,
  CORE_PUSH_FILES,
} from './push/pushHelpers.js'

// A CLI flag, not an env var: `VAR=1 cmd` doesn't work in Windows cmd.exe
const shouldPush = process.argv.includes('--push')

type WatchEvent = 'change' | 'add' | 'unlink'
type FileHandler = (filePath: string) => Promise<void> | void

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error)

const push = (files: readonly string[]): void => {
  if (shouldPush) void enqueuePush([...files])
}

const normalize = (filePath: string): string =>
  filePath.split(path.sep).join('/')

const matchFolder =
  (pattern: RegExp) =>
  (filePath: string): string | null =>
    pattern.exec(normalize(filePath))?.[1] ?? null

const sectionNameOf = matchFolder(/src\/sections\/([^/]+)\//)
// "[icon]/arrow" for grouped snippets, "pagination" for flat ones
const snippetRelPathOf = matchFolder(
  /src\/snippets\/(\[[^/]+\]\/[^/]+|[^/]+)\//
)
const blockRelPathOf = matchFolder(/src\/blocks\/([^/]+\/[^/]+)\//)

const onEvents = (
  globs: string | string[],
  handlers: Partial<Record<WatchEvent, FileHandler>>
): void => {
  const watcher = watch(globs)
  for (const [event, handler] of Object.entries(handlers)) {
    watcher.on(event, (...args: unknown[]) => {
      const [filePath] = args
      if (typeof filePath !== 'string') return
      Promise.resolve()
        .then(() => handler(filePath))
        .catch((error: unknown) =>
          console.error(`[watch] ${event} ${filePath}:`, messageOf(error))
        )
    })
  }
}

// Recompiles one source folder on change/add, pushes its outputs and removes
// them when the folder's files are deleted.
const watchSourceFolders = (options: {
  globs: string[]
  kind: string
  folderOf: (filePath: string) => string | null
  compile: (folder: string) => Promise<void>
  pushFiles: (folder: string) => string[]
  outputs: (folder: string) => string[]
}): void => {
  const recompile = async (filePath: string) => {
    const folder = options.folderOf(filePath)
    if (!folder) return
    console.log(
      `\n[watch] ${options.kind} file changed: ${path.basename(filePath)} in "${folder}"`
    )
    try {
      await options.compile(folder)
      push(options.pushFiles(folder))
    } catch (error) {
      console.error(
        `[watch] Failed to compile ${options.kind.toLowerCase()} "${folder}":`,
        messageOf(error)
      )
    }
  }

  onEvents(options.globs, {
    change: recompile,
    add: recompile,
    unlink: async (filePath) => {
      const folder = options.folderOf(filePath)
      if (!folder) return
      console.log(
        `\n[watch] File deleted: ${path.basename(filePath)} in "${folder}"`
      )
      await Promise.allSettled(
        options.outputs(folder).map((file) => rm(file, { force: true }))
      )
      console.log(`[watch] Cleaned up orphaned outputs for "${folder}"`)
    },
  })
}

// Theme folders Shopify reads as-is: push on change, ask for a full push on delete.
const watchThemeFiles = (
  glob: string,
  label: string,
  pushFiles: (fileName: string) => string[]
): void => {
  const pushChange = (filePath: string) => {
    const fileName = path.basename(filePath)
    console.log(`\n[watch] ${label} changed: ${fileName}`)
    push(pushFiles(fileName))
  }
  onEvents(glob, {
    change: pushChange,
    add: pushChange,
    unlink: (filePath) =>
      console.log(
        `\n[watch] ${label} deleted: ${path.basename(filePath)}` +
          ' — run a full theme push to sync the deletion with Shopify'
      ),
  })
}

// Also clears stale .js.map files: production never writes them, so a map
// left over from a dev build would otherwise ship after a prod build.
const cleanChunks = async (): Promise<void> => {
  const files = await readdir('assets')
  await Promise.all(
    files
      .filter(
        (f) =>
          (f.startsWith(`${config.chunkPrefix}-`) && f.endsWith('.js')) ||
          f.endsWith('.js.map')
      )
      .map((f) => rm(path.join('assets', f), { force: true }))
  )
}

const resetChunkPreloads = (): Promise<void> =>
  writeFile(
    path.join('snippets', `${config.chunkPreloadsSnippetName}.liquid`),
    '{% comment %}Dev mode — no chunks generated.{% endcomment %}\n',
    'utf-8'
  )

// Gulp passes a `done` callback as the first argument; these wrappers keep it
// away from the compilers' option objects.
const coreBuild = (): Promise<void> => coreCompilation()
const coreDev = (): Promise<void> => coreCompilation({ isDev: true })
const coreWatch = (): Promise<void> =>
  coreCompilation({ skipImportMap: true, isDev: true })
const sectionsBuild = (): Promise<void> => sectionCompilation()
const sectionsWatch = (): Promise<void> => sectionCompilation({ watch: true })

const watchFiles = (): void => {
  // Sections bundle core directly, so both recompile
  watch('src/core/**/*.*', async () => {
    try {
      await coreWatch()
      await sectionsWatch()
      push([...CORE_PUSH_FILES, ...getAllSectionPushFiles()])
    } catch (error) {
      console.error('[watch] Failed to compile core:', messageOf(error))
    }
  })

  watch('src/scss/**/*.*', async () => {
    try {
      await coreWatch()
      push(CORE_PUSH_FILES)
    } catch (error) {
      console.error('[watch] Failed to compile global SCSS:', messageOf(error))
    }
  })

  // style.ts is generated by each compile; watching it would chain recompiles
  watchSourceFolders({
    globs: ['src/sections/**/*.*', '!src/sections/**/style.ts'],
    kind: 'Section',
    folderOf: sectionNameOf,
    compile: compileSingleSection,
    pushFiles: getSectionPushFiles,
    outputs: (name) => {
      const base = `${config.sectionPrefix}-${name}`
      return [`sections/${base}.liquid`, `assets/${base}-scripts.min.js`]
    },
  })

  watchSourceFolders({
    globs: ['src/snippets/**/*.*', '!src/snippets/**/style.ts'],
    kind: 'Snippet',
    folderOf: snippetRelPathOf,
    compile: compileSingleSnippet,
    pushFiles: getSnippetPushFiles,
    outputs: (relPath) => {
      const base = `${config.snippetPrefix}-${resolveSnippetRelPath(relPath).name}`
      return [`snippets/${base}.liquid`, `snippets/${base}-styles.liquid`]
    },
  })

  watchSourceFolders({
    globs: ['src/blocks/**/*.*', '!src/blocks/**/style.ts'],
    kind: 'Block',
    folderOf: blockRelPathOf,
    compile: compileSingleBlock,
    pushFiles: getBlockPushFiles,
    outputs: (relPath) => [
      `blocks/_${config.blockPrefix}-${resolveBlockRelPath(relPath).type}.liquid`,
    ],
  })

  // A fragment is inlined into every schema that uses it
  onEvents('src/schema-fragments/*.json', {
    change: async (filePath) => {
      const name = path.basename(filePath, FRAGMENT_EXTENSION)
      const { blocks, sections } = findFragmentUsers(name)
      console.log(
        `\n[watch] Schema fragment "${name}" changed — recompiling` +
          ` ${blocks.length} block(s) and ${sections.length} section(s)`
      )
      try {
        for (const relPath of blocks) await compileSingleBlock(relPath)
        for (const section of sections) await compileSingleSection(section)
        push([
          ...blocks.flatMap(getBlockPushFiles),
          ...sections.flatMap(getSectionPushFiles),
        ])
      } catch (error) {
        console.error(
          `[watch] Failed to apply schema fragment "${name}":`,
          messageOf(error)
        )
      }
    },
  })

  watchThemeFiles('config/**/*.*', 'Config file', getConfigPushFiles)
  watchThemeFiles('layout/**/*.liquid', 'Layout file', getLayoutPushFiles)
  watchThemeFiles('locales/**/*.json', 'Locale file', getLocalesPushFiles)
  watchThemeFiles(
    'templates/**/*.{json,liquid}',
    'Template file',
    getTemplatesPushFiles
  )
  watchThemeFiles('sections/*.json', 'Section-group file', (fileName) => [
    `sections/${fileName}`,
  ])
}

// blockCompilation regenerates src/scss/components/blocks/_index.scss, which
// the global stylesheet imports — it must finish before core compiles.
export const watching = series(
  parallel(cleanChunks, resetChunkPreloads),
  blockCompilation,
  parallel(coreDev, sectionsWatch, snippetCompilation),
  async () => {
    if (shouldPush) await initPush()
  },
  watchFiles
)

export const packagesBundle = series(bundlePackages, coreBuild)

export const build = series(
  cleanChunks,
  bundlePackages,
  blockCompilation,
  parallel(coreBuild, sectionsBuild, snippetCompilation)
)
