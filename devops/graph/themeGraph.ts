import fs from 'fs'
import path from 'path'
import { z } from 'zod'
import { config } from '../buildConfig.js'
import { paths } from '../paths.js'
import {
  expandSchemaFragments,
  fragmentSettingIds,
  listFragmentNames,
  loadFragment,
} from '../utils/schemaFragments.js'

export type DocParam = {
  name: string
  type: string
  optional: boolean
  description: string
}

type LiquidRefs = {
  renders: string[]
  staticBlocks: string[]
  customElements: string[]
  localeKeys: string[]
}

type SchemaInfo = {
  schemaName: string
  settings: string[]
  fragments: string[]
  acceptsBlocks: string[]
  presets: string[]
}

export type SectionNode = LiquidRefs &
  SchemaInfo & {
    type: string
    source: string
    script: string | null
    enabledOn: unknown
    disabledOn: unknown
    usedIn: string[]
    // Scripts that request the section by name (Section Rendering API)
    fetchedBy: string[]
  }

export type BlockNode = LiquidRefs &
  SchemaInfo & {
    type: string
    source: string
    description: string
    acceptedBy: string[]
    usedIn: string[]
  }

export type SnippetNode = LiquidRefs & {
  name: string
  source: string
  description: string
  params: DocParam[]
  renderedBy: string[]
}

export type ElementNode = { tag: string; source: string; usedBy: string[] }

export type FragmentNode = {
  name: string
  description: string
  params: Record<string, string | number | boolean | null>
  settings: string[]
  usedBy: string[]
}

export type TemplateNode = {
  file: string
  sections: string[]
  blocks: string[]
}

export type ThemeGraph = {
  generatedAt: string
  sections: SectionNode[]
  blocks: BlockNode[]
  snippets: SnippetNode[]
  elements: ElementNode[]
  fragments: FragmentNode[]
  templates: TemplateNode[]
  locales: {
    defaultFile: string | null
    defined: number
    usedInScripts: Record<string, string[]>
  }
}

const SCHEMA_REGEX = /\{%-?\s*schema\s*-?%\}([\s\S]*?)\{%-?\s*endschema\s*-?%\}/
const DOC_REGEX = /\{%-?\s*doc\s*-?%\}([\s\S]*?)\{%-?\s*enddoc\s*-?%\}/
const RENDER_REGEX = /\brender\s+'([^']+)'/g
const STATIC_SECTION_REGEX = /\{%-?\s*section\s+'([^']+)'/g
const STATIC_BLOCK_REGEX = /content_for\s+'block'\s*,\s*type:\s*'([^']+)'/g
const ELEMENT_TAG_REGEX = new RegExp(
  `<(${config.developmentPrefix}-[a-z0-9-]+)[\\s>/]`,
  'g'
)
const LIQUID_LOCALE_REGEX = /['"]([a-z0-9_]+(?:\.[a-z0-9_]+)+)['"]\s*\|\s*t\b/g
const SCRIPT_LOCALE_REGEX = /getLocaleString\(\s*['"]([a-z0-9_.]+)['"]/g
const ELEMENT_DEFINE_REGEX = new RegExp(
  `(?:customElements\\.define\\(|tagName:)\\s*'(${config.developmentPrefix}-[a-z0-9-]+)'`,
  'g'
)

const SchemaJsonSchema = z.looseObject({
  name: z.string().optional(),
  settings: z.array(z.looseObject({ id: z.string().optional() })).optional(),
  blocks: z.array(z.looseObject({ type: z.string() })).optional(),
  presets: z.array(z.looseObject({ name: z.string() })).optional(),
  enabled_on: z.unknown().optional(),
  disabled_on: z.unknown().optional(),
})

const ThemeJsonBlockSchema = z.looseObject({
  type: z.string(),
  blocks: z.record(z.string(), z.unknown()).optional(),
})

const ThemeJsonSchema = z.looseObject({
  sections: z.record(z.string(), ThemeJsonBlockSchema),
})

const rel = (file: string): string =>
  path.relative(paths.root, file).split(path.sep).join('/')

const unique = (items: string[]): string[] => [...new Set(items)].sort()

const matchAll = (content: string, regex: RegExp): string[] =>
  unique(
    [...content.matchAll(regex)].flatMap((match) =>
      match[1] === undefined ? [] : [match[1]]
    )
  )

const walk = (dir: string, predicate: (file: string) => boolean): string[] =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) return walk(full, predicate)
        return predicate(full) ? [full] : []
      })
    : []

// Shopify JSON files (templates, locales) may open with a /* … */ banner
const readShopifyJson = (file: string): unknown =>
  JSON.parse(fs.readFileSync(file, 'utf-8').replace(/^\s*\/\*[\s\S]*?\*\//, ''))

// {% doc %} @example lines are documentation, not references
const liquidRefs = (source: string): LiquidRefs => {
  const content = source.replace(DOC_REGEX, '')
  return {
    renders: matchAll(content, RENDER_REGEX),
    staticBlocks: matchAll(content, STATIC_BLOCK_REGEX),
    customElements: matchAll(content, ELEMENT_TAG_REGEX),
    localeKeys: matchAll(content, LIQUID_LOCALE_REGEX),
  }
}

const parseDoc = (
  content: string
): { description: string; params: DocParam[] } => {
  const body = DOC_REGEX.exec(content)?.[1] ?? ''
  const lines = body.split('\n').map((line) => line.trim())
  const firstTag = lines.findIndex((line) => line.startsWith('@'))
  const description = lines
    .slice(0, firstTag === -1 ? undefined : firstTag)
    .filter((line) => line !== '' && !line.startsWith('{%'))
    .join(' ')

  const params = lines.flatMap((line) => {
    const match =
      /^@param\s+\{([^}]+)\}\s+(\[)?([a-zA-Z0-9_]+)\]?\s*(?:-\s*(.*))?$/.exec(
        line
      )
    if (!match || match[1] === undefined || match[3] === undefined) return []
    return [
      {
        name: match[3],
        type: match[1],
        optional: match[2] === '[',
        description: match[4] ?? '',
      },
    ]
  })

  return { description, params }
}

const schemaInfo = (
  raw: string,
  expanded: string,
  fallbackName: string
): SchemaInfo & { enabledOn: unknown; disabledOn: unknown } => {
  const json = SCHEMA_REGEX.exec(expanded)?.[1]
  const parsed = json ? SchemaJsonSchema.parse(JSON.parse(json)) : {}
  return {
    schemaName: parsed.name ?? fallbackName,
    settings: (parsed.settings ?? []).flatMap((setting) =>
      setting.id === undefined ? [] : [setting.id]
    ),
    fragments: matchAll(raw, /"\$fragment"\s*:\s*"([^"]+)"/g),
    acceptsBlocks: unique((parsed.blocks ?? []).map((block) => block.type)),
    presets: (parsed.presets ?? []).map((preset) => preset.name),
    enabledOn: parsed.enabled_on,
    disabledOn: parsed.disabled_on,
  }
}

const collectSections = (): SectionNode[] =>
  fs
    .readdirSync(paths.src.sections, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
      const dir = path.join(paths.src.sections, entry.name)
      const file = path.join(dir, 'section.liquid')
      if (!fs.existsSync(file)) return []

      const raw = fs.readFileSync(file, 'utf-8')
      const expanded = expandSchemaFragments(raw, 'section', file)
      const script = ['index.ts', 'index.tsx']
        .map((name) => path.join(dir, name))
        .find((candidate) => fs.existsSync(candidate))
      const scriptContent = script ? fs.readFileSync(script, 'utf-8') : ''

      return [
        {
          type: `${config.sectionPrefix}-${entry.name}`,
          source: rel(file),
          script: script ? rel(script) : null,
          ...schemaInfo(raw, expanded, entry.name),
          ...liquidRefs(raw),
          customElements: unique([
            ...matchAll(raw, ELEMENT_TAG_REGEX),
            ...matchAll(scriptContent, ELEMENT_DEFINE_REGEX),
          ]),
          usedIn: [],
          fetchedBy: [],
        },
      ]
    })

const collectBlocks = (): BlockNode[] =>
  walk(paths.src.blocks, (file) => file.endsWith('block.liquid')).map(
    (file) => {
      const [category, name] = path
        .relative(paths.src.blocks, path.dirname(file))
        .split(path.sep)
      const raw = fs.readFileSync(file, 'utf-8')
      const expanded = expandSchemaFragments(raw, 'block', file)
      const schema = schemaInfo(raw, expanded, `${category}/${name}`)

      return {
        type: `_${config.blockPrefix}-${category}-${name}`,
        source: rel(file),
        description: parseDoc(raw).description,
        schemaName: schema.schemaName,
        settings: schema.settings,
        fragments: schema.fragments,
        acceptsBlocks: schema.acceptsBlocks,
        presets: schema.presets,
        ...liquidRefs(raw),
        acceptedBy: [],
        usedIn: [],
      }
    }
  )

const snippetName = (file: string): string =>
  `${config.snippetPrefix}-${path
    .relative(paths.src.snippets, path.dirname(file))
    .split(path.sep)
    .map((segment) => segment.replace(/^\[(.*)\]$/, '$1'))
    .join('-')}`

const collectSnippets = (): SnippetNode[] =>
  walk(paths.src.snippets, (file) => file.endsWith('snippet.liquid')).map(
    (file) => {
      const raw = fs.readFileSync(file, 'utf-8')
      return {
        name: snippetName(file),
        source: rel(file),
        ...parseDoc(raw),
        ...liquidRefs(raw),
        renderedBy: [],
      }
    }
  )

const scriptFiles = (): string[] =>
  walk(path.join(paths.root, 'src'), (file) => /\.tsx?$/.test(file))

const collectElements = (
  liquidFiles: string[],
  scripts: string[]
): ElementNode[] => {
  const contents = new Map(
    [...liquidFiles, ...scripts].map((file) => [
      file,
      fs.readFileSync(file, 'utf-8'),
    ])
  )

  return scripts.flatMap((file) =>
    matchAll(contents.get(file) ?? '', ELEMENT_DEFINE_REGEX).map((tag) => ({
      tag,
      source: rel(file),
      usedBy: [...contents.entries()]
        .filter(
          ([other, content]) =>
            other !== file && new RegExp(`<${tag}[\\s>/]`).test(content)
        )
        .map(([other]) => rel(other))
        .sort(),
    }))
  )
}

const collectFragments = (
  sections: SectionNode[],
  blocks: BlockNode[]
): FragmentNode[] =>
  listFragmentNames().map((name) => {
    const fragment = loadFragment(name)
    return {
      name,
      description: fragment.description,
      params: fragment.params,
      settings: unique(fragmentSettingIds(name).flat()),
      usedBy: [
        ...sections
          .filter((s) => s.fragments.includes(name))
          .map((s) => s.type),
        ...blocks.filter((b) => b.fragments.includes(name)).map((b) => b.type),
      ],
    }
  })

const nestedBlockTypes = (blocks: Record<string, unknown> | undefined) =>
  Object.values(blocks ?? {}).flatMap((value): string[] => {
    const block = ThemeJsonBlockSchema.safeParse(value)
    return block.success
      ? [block.data.type, ...nestedBlockTypes(block.data.blocks)]
      : []
  })

const collectTemplates = (): TemplateNode[] =>
  [
    ...walk(path.join(paths.root, 'templates'), (f) => f.endsWith('.json')),
    ...walk(paths.sections, (f) => f.endsWith('.json')),
  ].flatMap((file) => {
    const parsed = ThemeJsonSchema.safeParse(readShopifyJson(file))
    if (!parsed.success) return []
    const sections = Object.values(parsed.data.sections)
    return [
      {
        file: rel(file),
        sections: unique(sections.map((section) => section.type)),
        blocks: unique(
          sections.flatMap((section) => nestedBlockTypes(section.blocks))
        ),
      },
    ]
  })

const countLocaleKeys = (value: unknown): number =>
  value !== null && typeof value === 'object'
    ? Object.values(value).reduce<number>(
        (sum, child) => sum + countLocaleKeys(child),
        0
      )
    : 1

export const buildThemeGraph = (): ThemeGraph => {
  const sections = collectSections()
  const blocks = collectBlocks()
  const snippets = collectSnippets()
  const scripts = scriptFiles()
  const liquidFiles = walk(path.join(paths.root, 'src'), (file) =>
    file.endsWith('.liquid')
  )
  const elements = collectElements(liquidFiles, scripts)
  const templates = collectTemplates()

  // Layouts and Liquid templates render snippets and static sections too
  const entryFiles = [
    ...walk(path.join(paths.root, 'layout'), (f) => f.endsWith('.liquid')),
    ...walk(path.join(paths.root, 'templates'), (f) => f.endsWith('.liquid')),
  ].map((file) => {
    const content = fs.readFileSync(file, 'utf-8')
    return {
      id: rel(file),
      refs: liquidRefs(content),
      sections: matchAll(content, STATIC_SECTION_REGEX),
    }
  })

  const owners = [
    ...sections.map((s) => ({ id: s.type, refs: s })),
    ...blocks.map((b) => ({ id: b.type, refs: b })),
    ...snippets.map((s) => ({ id: s.name, refs: s })),
    ...entryFiles,
  ]
  for (const snippet of snippets) {
    snippet.renderedBy = owners
      .filter(({ refs }) => refs.renders.includes(snippet.name))
      .map(({ id }) => id)
  }
  for (const block of blocks) {
    block.acceptedBy = [...sections, ...blocks]
      .filter(
        (owner) =>
          owner.acceptsBlocks.includes(block.type) ||
          owner.staticBlocks.includes(block.type)
      )
      .map((owner) => owner.type)
    block.usedIn = templates
      .filter((template) => template.blocks.includes(block.type))
      .map((template) => template.file)
  }
  const scriptContents = scripts.map((file) => ({
    file: rel(file),
    content: fs.readFileSync(file, 'utf-8'),
  }))
  for (const section of sections) {
    section.fetchedBy = scriptContents
      .filter(({ content }) =>
        new RegExp(`['"\`]${section.type}['"\`]`).test(content)
      )
      .map(({ file }) => file)
    section.usedIn = [
      ...templates
        .filter((template) => template.sections.includes(section.type))
        .map((template) => template.file),
      ...entryFiles
        .filter((entry) => entry.sections.includes(section.type))
        .map((entry) => entry.id),
    ]
  }

  const defaultFile =
    fs
      .readdirSync(paths.locales)
      .find((file) => file.endsWith('.default.json')) ?? null
  const usedInScripts: Record<string, string[]> = {}
  for (const file of scripts) {
    for (const key of matchAll(
      fs.readFileSync(file, 'utf-8'),
      SCRIPT_LOCALE_REGEX
    )) {
      usedInScripts[key] = [...(usedInScripts[key] ?? []), rel(file)]
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    sections,
    blocks,
    snippets,
    elements,
    fragments: collectFragments(sections, blocks),
    templates,
    locales: {
      defaultFile,
      defined: defaultFile
        ? countLocaleKeys(
            readShopifyJson(path.join(paths.locales, defaultFile))
          )
        : 0,
      usedInScripts,
    },
  }
}

export const readLocaleKeys = (file: string): Set<string> => {
  const flatten = (value: unknown, prefix: string): string[] =>
    value !== null && typeof value === 'object' && !Array.isArray(value)
      ? Object.entries(value).flatMap(([key, child]) =>
          flatten(child, prefix ? `${prefix}.${key}` : key)
        )
      : [prefix]
  return new Set(flatten(readShopifyJson(path.join(paths.locales, file)), ''))
}
