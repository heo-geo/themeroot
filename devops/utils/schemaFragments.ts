import fs from 'fs'
import path from 'path'
import { z } from 'zod'
import { paths } from '../paths.js'

const ParamValueSchema = z.union([z.string(), z.number(), z.boolean()])

const FragmentSchema = z.strictObject({
  description: z.string(),
  params: z.record(z.string(), ParamValueSchema.nullable()).default({}),
  settings: z.array(z.record(z.string(), z.unknown())).min(1),
  css: z.array(z.string()).optional(),
})

const FragmentUseSchema = z.looseObject({
  $fragment: z.string(),
  css: z.literal(false).optional(),
})

const SchemaSchema = z.looseObject({
  settings: z.array(z.unknown()).optional(),
})

type Fragment = z.infer<typeof FragmentSchema>
type ParamValue = z.infer<typeof ParamValueSchema>
type Params = Record<string, ParamValue>

export type SchemaOwner = 'block' | 'section'

const SCHEMA_REGEX =
  /(\{%-?\s*schema\s*-?%\})([\s\S]*?)(\{%-?\s*endschema\s*-?%\})/
const CSS_TOKEN_REGEX = /<%\s*fragments\.css\s*%>/g
const PARAM_REGEX = /\$([a-z_][a-z0-9_]*)/g
const EXACT_PARAM_REGEX = /^\$([a-z_][a-z0-9_]*)$/

// Built-in params: `settings` is the owner's settings object; a fragment that
// declares a `breakpoint` param also gets `id_suffix` ('' | '_mobile') and
// `css_suffix` ('' | '-mob'), matching the project's id and CSS var naming.
const RESERVED_PARAMS = ['settings', 'id_suffix', 'css_suffix']
const BREAKPOINT_SUFFIXES: Record<string, { id: string; css: string }> = {
  desktop: { id: '', css: '' },
  mobile: { id: '_mobile', css: '-mob' },
}

export const FRAGMENT_EXTENSION = '.json'

export const listFragmentNames = (): string[] =>
  fs.existsSync(paths.src.schemaFragments)
    ? fs
        .readdirSync(paths.src.schemaFragments)
        .filter((file) => file.endsWith(FRAGMENT_EXTENSION))
        .map((file) => path.basename(file, FRAGMENT_EXTENSION))
        .sort()
    : []

export const loadFragment = (name: string): Fragment => {
  const file = path.join(paths.src.schemaFragments, name + FRAGMENT_EXTENSION)
  if (!fs.existsSync(file)) {
    const known = listFragmentNames().join(', ')
    throw new Error(`Unknown schema fragment "${name}" (known: ${known})`)
  }

  const parsed = FragmentSchema.safeParse(
    JSON.parse(fs.readFileSync(file, 'utf-8'))
  )
  if (!parsed.success) {
    throw new Error(
      `Invalid schema fragment "${name}": ${z.prettifyError(parsed.error)}`
    )
  }

  const reserved = Object.keys(parsed.data.params).filter((key) =>
    RESERVED_PARAMS.includes(key)
  )
  if (reserved.length > 0) {
    throw new Error(
      `Schema fragment "${name}" declares reserved param(s): ${reserved.join(', ')}`
    )
  }

  return parsed.data
}

// Lets a fragment expose `"visible_if": "$visible_if"` with a "" default:
// an empty value means the owner didn't ask for one.
const OPTIONAL_KEYS = ['visible_if', 'info']

const dropEmptyOptionalKeys = (setting: unknown): unknown =>
  setting !== null && typeof setting === 'object' && !Array.isArray(setting)
    ? Object.fromEntries(
        Object.entries(setting).filter(
          ([key, value]) => !(OPTIONAL_KEYS.includes(key) && value === '')
        )
      )
    : setting

/** Setting ids a fragment adds — one list per breakpoint it can render. */
export const fragmentSettingIds = (name: string): string[][] => {
  const fragment = loadFragment(name)
  const variants =
    'breakpoint' in fragment.params
      ? Object.values(BREAKPOINT_SUFFIXES).map((suffix) => suffix.id)
      : ['']
  return variants.map((suffix) =>
    fragment.settings.flatMap((setting) =>
      typeof setting.id === 'string'
        ? [setting.id.replace('$id_suffix', suffix)]
        : []
    )
  )
}

const usesFragment = (file: string, name: string): boolean =>
  new RegExp(`"\\$fragment"\\s*:\\s*"${name}"`).test(
    fs.readFileSync(file, 'utf-8')
  )

const listChildDirs = (dir: string): string[] =>
  fs.existsSync(dir)
    ? fs
        .readdirSync(dir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
    : []

/** Blocks ("category/name") and sections ("name") whose schema uses a fragment. */
export const findFragmentUsers = (
  name: string
): { blocks: string[]; sections: string[] } => {
  const blocks = listChildDirs(paths.src.blocks)
    .flatMap((category) =>
      listChildDirs(path.join(paths.src.blocks, category)).map(
        (block) => `${category}/${block}`
      )
    )
    .filter((relPath) => {
      const file = path.join(paths.src.blocks, relPath, 'block.liquid')
      return fs.existsSync(file) && usesFragment(file, name)
    })

  const sections = listChildDirs(paths.src.sections).filter((section) => {
    const file = path.join(paths.src.sections, section, 'section.liquid')
    return fs.existsSync(file) && usesFragment(file, name)
  })

  return { blocks, sections }
}

const substituteString = (
  value: string,
  params: Params,
  context: string
): ParamValue => {
  const lookup = (key: string): ParamValue => {
    const param = params[key]
    if (param === undefined) {
      throw new Error(`${context}: unknown param "$${key}"`)
    }
    return param
  }

  // A value that is exactly "$param" keeps the param's type (number, boolean).
  const exact = EXACT_PARAM_REGEX.exec(value)
  if (exact?.[1] !== undefined) return lookup(exact[1])

  return value.replace(PARAM_REGEX, (_match, key: string) =>
    String(lookup(key))
  )
}

const substitute = (
  value: unknown,
  params: Params,
  context: string
): unknown => {
  if (typeof value === 'string') return substituteString(value, params, context)
  if (Array.isArray(value)) {
    return value.map((item) => substitute(item, params, context))
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        substitute(item, params, context),
      ])
    )
  }
  return value
}

const resolveParams = (
  fragmentName: string,
  fragment: Fragment,
  use: Record<string, unknown>,
  owner: SchemaOwner
): Params => {
  const context = `Schema fragment "${fragmentName}"`
  const given = Object.entries(use).filter(
    ([key]) => key !== '$fragment' && key !== 'css'
  )

  const unknown = given
    .map(([key]) => key)
    .filter((key) => !(key in fragment.params))
  if (unknown.length > 0) {
    const accepted = Object.keys(fragment.params).join(', ') || 'none'
    throw new Error(
      `${context}: unknown param(s) ${unknown.join(', ')} (accepts: ${accepted})`
    )
  }

  const resolved: Params = { settings: `${owner}.settings` }
  for (const [key, fallback] of Object.entries(fragment.params)) {
    const value = use[key] ?? fallback
    const parsed = ParamValueSchema.safeParse(value)
    if (!parsed.success) {
      throw new Error(`${context}: param "${key}" is required`)
    }
    resolved[key] = parsed.data
  }

  if ('breakpoint' in fragment.params) {
    const suffixes = BREAKPOINT_SUFFIXES[String(resolved.breakpoint)]
    if (!suffixes) {
      throw new Error(
        `${context}: breakpoint must be "desktop" or "mobile", got "${String(resolved.breakpoint)}"`
      )
    }
    resolved.id_suffix = suffixes.id
    resolved.css_suffix = suffixes.css
  }
  return resolved
}

type Expansion = { settings: unknown[]; css: string[] }

const expandUse = (
  use: z.infer<typeof FragmentUseSchema>,
  owner: SchemaOwner
): Expansion => {
  const fragment = loadFragment(use.$fragment)
  const params = resolveParams(use.$fragment, fragment, use, owner)
  const context = `Schema fragment "${use.$fragment}"`

  const settings = fragment.settings.map((setting) =>
    dropEmptyOptionalKeys(substitute(setting, params, context))
  )
  const css =
    use.css === false
      ? []
      : (fragment.css ?? []).map((line) =>
          String(substituteString(line, params, context))
        )
  return { settings, css }
}

const assertUniqueIds = (settings: unknown[]): void => {
  const ids = settings.flatMap((setting) => {
    const parsed = z.looseObject({ id: z.string() }).safeParse(setting)
    return parsed.success ? [parsed.data.id] : []
  })
  const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index)
  if (duplicates.length > 0) {
    throw new Error(`duplicate setting id(s): ${duplicates.join(', ')}`)
  }
}

/**
 * Expands `{ "$fragment": "<name>", ...params }` entries in a schema's
 * top-level `settings` with the settings from src/schema-fragments/<name>.json,
 * and replaces `<% fragments.css %>` with the fragments' CSS custom properties.
 * Files without either marker are returned unchanged.
 */
export const expandSchemaFragments = (
  liquid: string,
  owner: SchemaOwner,
  file: string
): string => {
  const usesCss = new RegExp(CSS_TOKEN_REGEX.source).test(liquid)
  if (!liquid.includes('"$fragment"') && !usesCss) return liquid

  const relFile = path.relative(paths.root, file)
  const match = SCHEMA_REGEX.exec(liquid)
  if (!match || match[2] === undefined) {
    throw new Error(`${relFile}: <% fragments.css %> used without a schema`)
  }

  try {
    const schema = SchemaSchema.parse(JSON.parse(match[2]))
    const expansions = (schema.settings ?? []).map((setting) => {
      const use = FragmentUseSchema.safeParse(setting)
      return use.success
        ? expandUse(use.data, owner)
        : { settings: [setting], css: [] }
    })

    const settings = expansions.flatMap((expansion) => expansion.settings)
    assertUniqueIds(settings)
    const css = expansions.flatMap((expansion) => expansion.css).join(' ')

    const schemaJson = JSON.stringify({ ...schema, settings }, null, 2)
    const expanded =
      liquid.slice(0, match.index) +
      `${match[1]}\n${schemaJson}\n${match[3]}` +
      liquid.slice(match.index + match[0].length)

    return expanded.replace(CSS_TOKEN_REGEX, css)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    throw new Error(`${relFile}: ${message}`)
  }
}
