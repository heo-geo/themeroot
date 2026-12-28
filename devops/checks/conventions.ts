import fs from 'fs'
import path from 'path'
import { z } from 'zod'
import { pathToFileURL } from 'url'
import { config } from '../buildConfig.js'
import { paths } from '../paths.js'
import { getConsoleLogColors } from '../utils/getConsoleLogColors.js'
import { findUtilityClassReferences } from './utilityClasses.js'
import {
  fragmentSettingIds,
  listFragmentNames,
} from '../utils/schemaFragments.js'
import {
  METAFIELDS,
  METAOBJECTS,
  NAMESPACE,
} from '../customData/definitions.js'
import { findCustomDataReferences } from '../customData/references.js'
import { camelBemNames, flatBemBlock, scssRules } from './scssRules.js'
import {
  compiledSchemaReader,
  fileProblems,
  parseThemeJson,
} from './templateSettings.js'

// Mechanical checks for rules in docs/intelligence/anti-patterns.md. A line
// (or the line above it) containing `check-allow: <rule>` opts out of that
// rule there — always follow it with the reason.

type Severity = 'error' | 'warning'
export type Violation = {
  rule: string
  severity: Severity
  file: string
  line: number
  message: string
}

const SRC = path.join(paths.root, 'src')
const BUILDER = path.join(SRC, 'sections/builder/section.liquid')
const GENERATED = [path.join(paths.scss.blocksDir, '_index.scss')]
const NOT_REGISTERED_MARKER = 'Intentionally not registered'
const SCHEMA_REGEX = /\{%-?\s*schema\s*-?%\}([\s\S]*?)\{%-?\s*endschema\s*-?%\}/
const DOC_REGEX = /\{%-?\s*doc\s*-?%\}([\s\S]*?)\{%-?\s*enddoc\s*-?%\}/

const walk = (dir: string, extension: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return walk(full, extension)
    return entry.name.endsWith(extension) && !GENERATED.includes(full)
      ? [full]
      : []
  })

const rel = (file: string): string =>
  path.relative(paths.root, file).split(path.sep).join('/')

const lineOf = (content: string, index: number): number =>
  content.slice(0, index).split('\n').length

const isAllowed = (lines: string[], line: number, rule: string): boolean =>
  [lines[line - 1], lines[line - 2]].some((text) =>
    text?.includes(`check-allow: ${rule}`)
  )

type PatternRule = {
  rule: string
  extension: string
  pattern: RegExp
  message: string
}

const PATTERN_RULES: PatternRule[] = [
  {
    rule: 'manual-block-loop',
    extension: '.liquid',
    pattern: /for\s+block\s+in\s+section\.blocks/g,
    message:
      "render theme blocks with {% content_for 'blocks' %} — a manual loop drops nested block content",
  },
  {
    rule: 'enabled-and-disabled-on',
    extension: '.liquid',
    pattern:
      /"enabled_on"[\s\S]*?"disabled_on"|"disabled_on"[\s\S]*?"enabled_on"/g,
    message:
      'a schema takes enabled_on or disabled_on, not both — Shopify rejects the file on push',
  },
  {
    rule: 'hardcoded-paginate',
    extension: '.liquid',
    pattern: /paginate\s+[\w.]+\s+by\s+\d+/g,
    message: 'page size should come from a setting, not a number literal',
  },
  {
    rule: 'display-contents',
    extension: '.scss',
    pattern: /display\s*:\s*contents/g,
    message:
      'display: contents is avoided project-wide (inconsistent a11y-tree and focus behavior)',
  },
  {
    rule: 'desktop-first-media',
    extension: '.scss',
    pattern: /@media[^{]*max-width/g,
    message:
      'styles are mobile-first — use the min-width mq mixins (mq.media-tablet, mq.media-laptop, …)',
  },
]

const checkPatterns = (): Violation[] =>
  PATTERN_RULES.flatMap(({ rule, extension, pattern, message }) =>
    walk(SRC, extension).flatMap((file) => {
      const content = fs.readFileSync(file, 'utf-8')
      const lines = content.split('\n')
      return [...content.matchAll(pattern)]
        .map((match) => lineOf(content, match.index ?? 0))
        .filter((line) => !isAllowed(lines, line, rule))
        .map((line) => ({
          rule,
          severity: 'error' as const,
          file: rel(file),
          line,
          message,
        }))
    })
  )

// docs/code-style.md: the block rule counts as the first level; @media and
// @include blocks don't.
const MAX_SCSS_DEPTH = 3

const checkScssStructure = (): Violation[] =>
  walk(SRC, '.scss').flatMap((file) => {
    const content = fs.readFileSync(file, 'utf-8')
    const lines = content.split('\n')
    return scssRules(content).flatMap((rule) => {
      const line = lineOf(content, rule.index)
      const block = flatBemBlock(rule)
      const flat: Violation[] =
        block && !isAllowed(lines, line, 'flat-bem')
          ? [
              {
                rule: 'flat-bem',
                severity: 'error',
                file: rel(file),
                line,
                message: `nest it in .${block} as &__… / &--… instead of a top-level rule`,
              },
            ]
          : []
      const camel: Violation[] = isAllowed(lines, line, 'bem-case')
        ? []
        : camelBemNames(rule).map((name) => ({
            rule: 'bem-case',
            severity: 'error',
            file: rel(file),
            line,
            message: `${name}: element and modifier names are kebab-case`,
          }))
      const deep: Violation[] =
        rule.depth > MAX_SCSS_DEPTH && !isAllowed(lines, line, 'scss-depth')
          ? [
              {
                rule: 'scss-depth',
                severity: 'error',
                file: rel(file),
                line,
                message: `${rule.depth} rules deep (max ${MAX_SCSS_DEPTH}) — join it to its parent's selector (&--x:hover, &__x img) or make the element its own block`,
              },
            ]
          : []
      return [...flat, ...camel, ...deep]
    })
  })

const contractFiles = (): string[] => [
  ...walk(paths.src.blocks, 'block.liquid'),
  ...walk(paths.src.snippets, 'snippet.liquid'),
]

const checkDocHeaders = (): Violation[] =>
  contractFiles().flatMap((file) => {
    const content = fs.readFileSync(file, 'utf-8')
    const doc = DOC_REGEX.exec(content)
    if (!doc || content.slice(0, doc.index).trim() !== '') {
      return [
        {
          rule: 'doc-header',
          severity: 'error' as const,
          file: rel(file),
          line: 1,
          message:
            'start the file with a {% doc %} contract (description, @param lines, @example)',
        },
      ]
    }

    const nested = /\{%-?\s*(end)?doc\s*-?%\}/.exec(doc[1] ?? '')
    if (!nested) return []
    return [
      {
        rule: 'doc-literal-tag',
        severity: 'error' as const,
        file: rel(file),
        line: lineOf(content, doc.index + nested.index),
        message:
          'a literal doc/enddoc tag inside {% doc %} is parsed as a real tag — reword it',
      },
    ]
  })

const blockType = (file: string): string => {
  const [category, name] = path
    .relative(paths.src.blocks, path.dirname(file))
    .split(path.sep)
  return `_${config.blockPrefix}-${category}-${name}`
}

const checkBuilderRegistration = (): Violation[] => {
  const builder = fs.readFileSync(BUILDER, 'utf-8')
  return walk(paths.src.blocks, 'block.liquid')
    .filter((file) => {
      const type = blockType(file)
      const content = fs.readFileSync(file, 'utf-8')
      return (
        !builder.includes(`"${type}"`) &&
        !content.includes(NOT_REGISTERED_MARKER)
      )
    })
    .map((file) => ({
      rule: 'builder-registration',
      severity: 'error' as const,
      file: rel(file),
      line: 1,
      message: `register ${blockType(file)} in ${rel(BUILDER)}'s "blocks", or add "${NOT_REGISTERED_MARKER} — <reason>" to its {% doc %}`,
    }))
}

const flattenKeys = (value: unknown, prefix = ''): string[] =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? Object.entries(value).flatMap(([key, child]) =>
        flattenKeys(child, prefix ? `${prefix}.${key}` : key)
      )
    : [prefix]

const checkLocaleParity = (): Violation[] => {
  const files = fs.readdirSync(paths.locales)
  const pairs = files
    .filter((file) => file.includes('.default.'))
    .flatMap((base) => {
      const suffix = base.endsWith('.schema.json') ? '.schema.json' : '.json'
      return files
        .filter(
          (other) =>
            other !== base &&
            !other.includes('.default.') &&
            other.endsWith(suffix) &&
            (suffix === '.schema.json' || !other.endsWith('.schema.json'))
        )
        .map((other) => [base, other] as const)
    })

  // Shopify locale files open with a /* … */ banner, which JSON.parse rejects
  const keysOf = (file: string): Set<string> =>
    new Set(
      flattenKeys(
        JSON.parse(
          fs
            .readFileSync(path.join(paths.locales, file), 'utf-8')
            .replace(/^\s*\/\*[\s\S]*?\*\//, '')
        )
      )
    )

  return pairs.flatMap(([base, other]) => {
    const baseKeys = keysOf(base)
    const otherKeys = keysOf(other)
    const missing = [...baseKeys].filter((key) => !otherKeys.has(key))
    const extra = [...otherKeys].filter((key) => !baseKeys.has(key))
    return [
      ...missing.map((key) => ({
        key,
        file: other,
        note: `missing (in ${base})`,
      })),
      ...extra.map((key) => ({ key, file: other, note: `not in ${base}` })),
    ].map(({ key, file, note }) => ({
      rule: 'locale-parity',
      severity: 'error' as const,
      file: `locales/${file}`,
      line: 1,
      message: `"${key}" ${note}`,
    }))
  })
}

const settingIds = (settings: unknown[]): string[] =>
  settings.flatMap((setting) =>
    setting !== null &&
    typeof setting === 'object' &&
    'id' in setting &&
    typeof setting.id === 'string'
      ? [setting.id]
      : []
  )

// Smaller fragments (a top/bottom pair) match too many unrelated schemas.
const MIN_CANDIDATE_SETTINGS = 4

const checkFragmentCandidates = (): Violation[] => {
  const fragments = listFragmentNames()
    .flatMap((name) => fragmentSettingIds(name).map((ids) => ({ name, ids })))
    .filter(({ ids }) => ids.length >= MIN_CANDIDATE_SETTINGS)

  return [
    ...walk(paths.src.blocks, 'block.liquid'),
    ...walk(paths.src.sections, 'section.liquid'),
  ].flatMap((file) => {
    const content = fs.readFileSync(file, 'utf-8')
    const schema = SCHEMA_REGEX.exec(content)
    if (!schema?.[1]) return []

    const parsed: unknown = JSON.parse(schema[1])
    const settings =
      parsed !== null &&
      typeof parsed === 'object' &&
      'settings' in parsed &&
      Array.isArray(parsed.settings)
        ? parsed.settings
        : []
    const inline = new Set(settingIds(settings))
    const lines = content.split('\n')
    const line = lineOf(content, schema.index)

    return fragments
      .filter(({ ids }) => ids.every((id) => inline.has(id)))
      .filter(({ name }) => !isAllowed(lines, line, `fragment-${name}`))
      .map(({ name }) => ({
        rule: 'fragment-candidate',
        severity: 'warning' as const,
        file: rel(file),
        line,
        message: `declares every setting of the "${name}" schema fragment inline — use { "$fragment": "${name}", … } (see src/schema-fragments/${name}.json)`,
      }))
  })
}

// Shopify rejects a range with fewer than 3 or more than 101 values on push;
// theme-check doesn't. Checked on compiled output so fragment ranges count.
const MIN_RANGE_STEPS = 3
const MAX_RANGE_STEPS = 101

const RangeSettingSchema = z.looseObject({
  type: z.literal('range'),
  id: z.string(),
  min: z.number(),
  max: z.number(),
  step: z.number().default(1),
})

const checkRangeSteps = (): Violation[] =>
  [paths.sections, paths.blocks]
    .filter((dir) => fs.existsSync(dir))
    .flatMap((dir) => walk(dir, '.liquid'))
    .flatMap((file) => {
      const content = fs.readFileSync(file, 'utf-8')
      const schema = SCHEMA_REGEX.exec(content)
      if (!schema?.[1]) return []
      const parsed: unknown = JSON.parse(schema[1])
      const settings =
        parsed !== null &&
        typeof parsed === 'object' &&
        'settings' in parsed &&
        Array.isArray(parsed.settings)
          ? parsed.settings
          : []
      return settings.flatMap((setting: unknown) => {
        const range = RangeSettingSchema.safeParse(setting)
        if (!range.success) return []
        const { id, min, max, step } = range.data
        const steps = Math.floor((max - min) / step) + 1
        if (steps >= MIN_RANGE_STEPS && steps <= MAX_RANGE_STEPS) return []
        return [
          {
            rule: 'range-steps',
            severity: 'error' as const,
            file: rel(file),
            line: lineOf(content, content.indexOf(`"id": "${id}"`)),
            message: `range "${id}" has ${steps} values; Shopify needs ${MIN_RANGE_STEPS}–${MAX_RANGE_STEPS} (use a select or checkbox for fewer)`,
          },
        ]
      })
    })

const readRoot = (file: string): string =>
  fs.readFileSync(path.join(paths.root, file), 'utf-8')

const listNames = (dir: string, map: (entry: fs.Dirent) => string | null) =>
  fs.existsSync(path.join(paths.root, dir))
    ? fs
        .readdirSync(path.join(paths.root, dir), { withFileTypes: true })
        .flatMap((entry) => {
          const name = map(entry)
          return name === null ? [] : [name]
        })
        .sort()
    : []

// Server names differ only by separator (chrome-devtools vs chrome_devtools)
const serverKey = (name: string): string => name.replace(/_/g, '-')

const claudeServers = (): Map<string, string[]> => {
  const parsed: unknown = JSON.parse(readRoot('.mcp.json'))
  const servers =
    parsed !== null &&
    typeof parsed === 'object' &&
    'mcpServers' in parsed &&
    parsed.mcpServers !== null &&
    typeof parsed.mcpServers === 'object'
      ? Object.entries(parsed.mcpServers)
      : []
  return new Map(
    servers.map(([name, server]) => [
      serverKey(name),
      server !== null &&
      typeof server === 'object' &&
      'args' in server &&
      Array.isArray(server.args)
        ? server.args.map(String)
        : [],
    ])
  )
}

const codexServers = (): Map<string, string[]> => {
  const toml = readRoot('.codex/config.toml')
  const sections = toml.split(/^\[/m).slice(1)
  return new Map(
    sections.flatMap((section) => {
      const name = /^mcp_servers\.([^\]]+)\]/.exec(section)?.[1]
      if (name === undefined) return []
      const args = /^args\s*=\s*\[([\s\S]*?)\]/m.exec(section)?.[1] ?? ''
      return [
        [
          serverKey(name),
          [...args.matchAll(/"([^"]*)"/g)].map((m) => m[1] ?? ''),
        ] as const,
      ]
    })
  )
}

// Codex reads AGENTS.override.md in place of AGENTS.md (the theme-root file
// Shopify serves to Sidekick); CLAUDE.md imports it so the two can't drift.
const SHARED_INSTRUCTIONS = 'AGENTS.override.md'

const checkAiParity = (): Violation[] => {
  const violation = (file: string, message: string): Violation => ({
    rule: 'ai-parity',
    severity: 'error',
    file,
    line: 1,
    message,
  })
  const diff = (a: string[], b: string[]) => a.filter((x) => !b.includes(x))

  const importsShared = readRoot('CLAUDE.md')
    .split('\n')
    .some((line) => line.trim() === `@${SHARED_INSTRUCTIONS}`)
  const commands = listNames('.claude/commands', (e) =>
    e.isFile() && e.name.endsWith('.md') ? e.name.slice(0, -3) : null
  )
  const skills = listNames('.agents/skills', (e) =>
    e.isDirectory() ? e.name : null
  )
  const claude = claudeServers()
  const codex = codexServers()

  return [
    ...(importsShared
      ? []
      : [
          violation(
            'CLAUDE.md',
            `must import the shared instructions with a line "@${SHARED_INSTRUCTIONS}"`
          ),
        ]),
    ...diff(commands, skills).map((name) =>
      violation(
        `.claude/commands/${name}.md`,
        `no Codex skill .agents/skills/${name}/SKILL.md`
      )
    ),
    ...diff(skills, commands).map((name) =>
      violation(
        `.agents/skills/${name}/SKILL.md`,
        `no Claude command .claude/commands/${name}.md`
      )
    ),
    ...skills
      .filter(
        (name) =>
          !fs.existsSync(
            path.join(paths.root, `.agents/skills/${name}/SKILL.md`)
          ) ||
          !fs.existsSync(
            path.join(paths.root, `.agents/skills/${name}/agents/openai.yaml`)
          )
      )
      .map((name) =>
        violation(
          `.agents/skills/${name}`,
          'needs SKILL.md and agents/openai.yaml'
        )
      ),
    ...[...new Set([...claude.keys(), ...codex.keys()])].flatMap((name) => {
      const a = claude.get(name)
      const b = codex.get(name)
      if (!a)
        return [
          violation(
            '.mcp.json',
            `missing MCP server "${name}" (in .codex/config.toml)`
          ),
        ]
      if (!b)
        return [
          violation(
            '.codex/config.toml',
            `missing MCP server "${name}" (in .mcp.json)`
          ),
        ]
      return a.join(' ') === b.join(' ')
        ? []
        : [
            violation(
              '.codex/config.toml',
              `MCP server "${name}" args differ: .mcp.json [${a.join(' ')}] vs [${b.join(' ')}]`
            ),
          ]
    }),
  ]
}

// Shopify's limit for theme-root agent context files.
const SIDEKICK_FILE_MAX_BYTES = 50 * 1024
const SIDEKICK_FILES = ['AGENTS.md', 'DESIGN.md']
// Sidekick edits the compiled theme only; these point it at a toolchain it
// doesn't have.
const SIDEKICK_DEV_ONLY =
  /\bpnpm\b|\bgulp\b|\bsrc\/|\.scss\b|CLAUDE\.md|AGENTS\.override\.md/

const checkSidekickContext = (): Violation[] =>
  SIDEKICK_FILES.flatMap((file) => {
    const absolute = path.join(paths.root, file)
    if (!fs.existsSync(absolute)) return []
    const violation = (line: number, message: string): Violation => ({
      rule: 'sidekick-context',
      severity: 'error',
      file,
      line,
      message,
    })
    const size = fs.statSync(absolute).size
    const lines = fs.readFileSync(absolute, 'utf-8').split('\n')
    return [
      ...(size > SIDEKICK_FILE_MAX_BYTES
        ? [violation(1, `${size} bytes — Shopify accepts at most 50 KB`)]
        : []),
      ...lines.flatMap((text, i) => {
        const match = SIDEKICK_DEV_ONLY.exec(text)
        return match && !isAllowed(lines, i + 1, 'sidekick-context')
          ? [
              violation(
                i + 1,
                `"${match[0]}" is dev-only — Sidekick sees only the compiled theme`
              ),
            ]
          : []
      }),
    ]
  })

const checkUtilityClasses = (): Violation[] =>
  ['.liquid', '.tsx', '.ts'].flatMap((extension) =>
    walk(SRC, extension)
      .filter((file) => path.basename(file) !== 'style.ts')
      .flatMap((file) => {
        const content = fs.readFileSync(file, 'utf-8')
        const lines = content.split('\n')
        return findUtilityClassReferences(content).flatMap(
          ({ name, index }) => {
            const line = lineOf(content, index)
            return isAllowed(lines, line, 'utility-class')
              ? []
              : [
                  {
                    rule: 'utility-class',
                    severity: 'error' as const,
                    file: rel(file),
                    line,
                    message: `${name}: use a shared object or component-scoped style`,
                  },
                ]
          }
        )
      })
  )

// Metafields and metaobjects the theme reads must be declared in
// devops/customData/definitions.ts, the list `pnpm check:custom-data` checks.
const CUSTOM_DATA_FILES = (): string[] => [
  ...walk(SRC, '.liquid'),
  ...walk(path.join(paths.root, 'layout'), '.liquid'),
  ...walk(path.join(paths.root, 'templates'), '.json'),
  ...walk(paths.sections, '.json'),
  path.join(paths.root, 'config/settings_schema.json'),
]

const customDataProblem = (
  reference: ReturnType<typeof findCustomDataReferences>[number]
): string | null => {
  if (reference.kind === 'metaobject') {
    const { type } = reference
    return type.startsWith('shopify--') ||
      METAOBJECTS.some((spec) => spec.type === type)
      ? null
      : `metaobject "${type}" is not in devops/customData/definitions.ts`
  }
  const { namespace, key } = reference
  if (namespace === 'custom') {
    return `custom.${key}: theme data uses the ${NAMESPACE} namespace — declare it in devops/customData/definitions.ts`
  }
  return namespace === NAMESPACE && !METAFIELDS.some((spec) => spec.key === key)
    ? `${NAMESPACE}.${key} is not in devops/customData/definitions.ts`
    : null
}

const checkCustomData = (): Violation[] =>
  CUSTOM_DATA_FILES()
    .filter((file) => fs.existsSync(file))
    .flatMap((file) => {
      const content = fs.readFileSync(file, 'utf-8')
      const lines = content.split('\n')
      return findCustomDataReferences(content).flatMap((reference) => {
        const message = customDataProblem(reference)
        const line = lineOf(content, reference.index)
        return message && !isAllowed(lines, line, 'custom-data')
          ? [
              {
                rule: 'custom-data',
                severity: 'error' as const,
                file: rel(file),
                line,
                message,
              },
            ]
          : []
      })
    })

// Template and section group settings Shopify would reject on push.
const checkTemplateSettings = (): Violation[] => {
  const schemaOf = compiledSchemaReader(paths.root)
  return ['templates', 'sections'].flatMap((dir) => {
    const full = path.join(paths.root, dir)
    if (!fs.existsSync(full)) return []
    return fs
      .readdirSync(full)
      .filter((name) => name.endsWith('.json'))
      .flatMap((name) => {
        const file = path.join(full, name)
        return fileProblems(
          `${dir}/${name}`,
          parseThemeJson(fs.readFileSync(file, 'utf-8')),
          schemaOf
        ).map(
          (message): Violation => ({
            rule: 'template-settings',
            severity: 'error',
            file: rel(file),
            line: 1,
            message,
          })
        )
      })
  })
}

export const collectViolations = (): Violation[] => [
  ...checkPatterns(),
  ...checkScssStructure(),
  ...checkUtilityClasses(),
  ...checkDocHeaders(),
  ...checkBuilderRegistration(),
  ...checkLocaleParity(),
  ...checkFragmentCandidates(),
  ...checkRangeSteps(),
  ...checkTemplateSettings(),
  ...checkAiParity(),
  ...checkSidekickContext(),
  ...checkCustomData(),
]

export const checkConventions = (): boolean => {
  const violations = collectViolations()
  const errors = violations.filter(({ severity }) => severity === 'error')

  for (const { rule, severity, file, line, message } of violations) {
    const color = severity === 'error' ? 'error' : 'warn'
    const mark = severity === 'error' ? '✗' : '⚠'
    console.log(
      getConsoleLogColors(color),
      `${mark} ${file}:${line} [${rule}] ${message}`
    )
  }

  if (violations.length === 0) {
    console.log(getConsoleLogColors('success'), '✓ conventions: no violations')
  } else if (errors.length > 0) {
    console.log(
      getConsoleLogColors('error'),
      `\n${errors.length} error(s). Rules: docs/intelligence/anti-patterns.md; ` +
        'a deliberate exception takes a `check-allow: <rule> — <reason>` comment on or above the line.'
    )
  }

  return errors.length === 0
}

const entryPath = process.argv[1]

if (entryPath && import.meta.url === pathToFileURL(entryPath).href) {
  process.exitCode = checkConventions() ? 0 : 1
}
