import fs from 'fs'
import path from 'path'
import { execFileSync } from 'child_process'
import { pathToFileURL } from 'url'
import { z } from 'zod'
import { paths } from '../paths.js'
import { getConsoleLogColors } from '../utils/getConsoleLogColors.js'

// Usage: pnpm schema-diff [git-ref]   (default HEAD; run pnpm build first)
// Compares the compiled {% schema %} of every section and block with the
// same file at <git-ref>, and classifies each setting change by what it does
// to merchants' saved values. Use it whenever a refactor touches schemas.

type Level = 'data' | 'behavior' | 'cosmetic'
type Change = { level: Level; message: string }

const SettingSchema = z.looseObject({
  type: z.string(),
  id: z.string().optional(),
  label: z.unknown().optional(),
  content: z.unknown().optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  step: z.number().optional(),
  unit: z.string().optional(),
  default: z.unknown().optional(),
  options: z.array(z.looseObject({ value: z.unknown() })).optional(),
})
const SchemaSchema = z.looseObject({
  settings: z.array(SettingSchema).default([]),
  presets: z.unknown().optional(),
  blocks: z.unknown().optional(),
})
type Setting = z.infer<typeof SettingSchema>

const SCHEMA_REGEX = /\{%-?\s*schema\s*-?%\}([\s\S]*?)\{%-?\s*endschema\s*-?%\}/
const COMPILED_DIRS = ['sections', 'blocks']

const parseSchema = (liquid: string | null) => {
  const json = liquid ? SCHEMA_REGEX.exec(liquid)?.[1] : undefined
  return json ? SchemaSchema.parse(JSON.parse(json)) : null
}

const gitShow = (ref: string, file: string, root: string): string =>
  execFileSync('git', ['show', `${ref}:${file}`], {
    cwd: root,
    encoding: 'utf-8',
    stdio: 'pipe',
    maxBuffer: 32 * 1024 * 1024,
  })

const gitFiles = (ref: string, dir: string, root: string): string[] =>
  execFileSync('git', ['ls-tree', '--name-only', '-z', ref, `${dir}/`], {
    cwd: root,
    encoding: 'utf-8',
    stdio: 'pipe',
  })
    .split('\0')
    .filter(Boolean)

const same = (a: unknown, b: unknown): boolean =>
  JSON.stringify(a) === JSON.stringify(b)

const optionValues = (setting: Setting): unknown[] =>
  (setting.options ?? []).map((option) => option.value)

const compareSetting = (id: string, before: Setting, after: Setting) => {
  const changes: Change[] = []
  const data = (message: string) =>
    changes.push({ level: 'data', message: `${id}: ${message}` })
  const behavior = (message: string) =>
    changes.push({ level: 'behavior', message: `${id}: ${message}` })
  const cosmetic = (message: string) =>
    changes.push({ level: 'cosmetic', message: `${id}: ${message}` })

  if (before.type !== after.type) {
    data(`type ${before.type} → ${after.type}`)
    return changes
  }
  if ((after.min ?? -Infinity) > (before.min ?? -Infinity)) {
    data(`min raised ${before.min} → ${after.min}`)
  }
  if ((after.max ?? Infinity) < (before.max ?? Infinity)) {
    data(`max lowered ${before.max} → ${after.max}`)
  }
  if (before.step !== after.step) data(`step ${before.step} → ${after.step}`)
  const removed = optionValues(before).filter(
    (value) => !optionValues(after).some((other) => same(other, value))
  )
  if (removed.length > 0) data(`options removed: ${JSON.stringify(removed)}`)

  if (!same(before.default, after.default)) {
    behavior(
      `default ${JSON.stringify(before.default)} → ${JSON.stringify(after.default)}`
    )
  }
  if (before.unit !== after.unit)
    behavior(`unit ${before.unit} → ${after.unit}`)
  if (
    (after.min ?? 0) < (before.min ?? 0) ||
    (after.max ?? 0) > (before.max ?? 0)
  ) {
    behavior(
      `range widened ${before.min}–${before.max} → ${after.min}–${after.max}`
    )
  }
  if (!same(before.visible_if, after.visible_if)) {
    behavior(
      `visible_if ${JSON.stringify(before.visible_if)} → ${JSON.stringify(after.visible_if)}`
    )
  }
  if (!same(before.label, after.label)) {
    cosmetic(
      `label ${JSON.stringify(before.label)} → ${JSON.stringify(after.label)}`
    )
  }
  if (!same(before.info, after.info)) cosmetic('info text changed')
  const added = optionValues(after).filter(
    (value) => !optionValues(before).some((other) => same(other, value))
  )
  if (added.length > 0) cosmetic(`options added: ${JSON.stringify(added)}`)
  return changes
}

const compareFile = (
  file: string,
  ref: string,
  root: string,
  existed: boolean
): Change[] => {
  const full = path.join(root, file)
  const before = parseSchema(existed ? gitShow(ref, file, root) : null)
  const after = parseSchema(
    fs.existsSync(full) ? fs.readFileSync(full, 'utf-8') : null
  )
  if (!before && !after) return []
  if (!before) return [{ level: 'cosmetic', message: 'new file' }]
  if (!after) {
    return [{ level: 'data', message: 'file removed — saved instances break' }]
  }

  const byId = (settings: Setting[]) =>
    new Map(
      settings.flatMap((s) => (s.id === undefined ? [] : [[s.id, s] as const]))
    )
  const beforeIds = byId(before.settings)
  const afterIds = byId(after.settings)
  const changes: Change[] = []

  for (const [id, setting] of beforeIds) {
    const next = afterIds.get(id)
    if (!next) {
      changes.push({
        level: 'data',
        message: `${id}: removed — saved values are dropped`,
      })
    } else {
      changes.push(...compareSetting(id, setting, next))
    }
  }
  for (const id of afterIds.keys()) {
    if (!beforeIds.has(id)) {
      changes.push({ level: 'cosmetic', message: `${id}: added` })
    }
  }

  const order = (settings: Setting[]) =>
    settings.map((s) => s.id ?? `# ${String(s.content)}`)
  if (!same(order(before.settings), order(after.settings))) {
    changes.push({
      level: 'cosmetic',
      message: 'settings order or headers changed',
    })
  }
  if (!same(before.presets, after.presets)) {
    changes.push({ level: 'behavior', message: 'presets changed' })
  }
  if (!same(before.blocks, after.blocks)) {
    changes.push({ level: 'behavior', message: 'accepted blocks changed' })
  }
  return changes
}

export const findSchemaChanges = (
  ref: string,
  root = paths.root
): { file: string; changes: Change[] }[] => {
  const baseline = new Set(
    COMPILED_DIRS.flatMap((dir) => gitFiles(ref, dir, root))
  )
  const files = [
    ...new Set([
      ...baseline,
      ...COMPILED_DIRS.flatMap((dir) =>
        fs.existsSync(path.join(root, dir))
          ? fs.readdirSync(path.join(root, dir)).map((name) => `${dir}/${name}`)
          : []
      ),
    ]),
  ]
    .filter((file) => file.endsWith('.liquid'))
    .sort()

  return files
    .map((file) => ({
      file,
      changes: compareFile(file, ref, root, baseline.has(file)),
    }))
    .filter(({ changes }) => changes.length > 0)
}

const main = (): void => {
  const ref = process.argv[2] ?? 'HEAD'
  const results = findSchemaChanges(ref)
  const colors = { data: 'error', behavior: 'warn', cosmetic: 'info' } as const
  const marks = { data: '✗', behavior: '⚠', cosmetic: '·' }
  let dataChanges = 0
  let changedFiles = 0

  for (const { file, changes } of results) {
    changedFiles += 1
    dataChanges += changes.filter((c) => c.level === 'data').length
    console.log(`\n${file}`)
    for (const { level, message } of changes) {
      console.log(
        getConsoleLogColors(colors[level]),
        `  ${marks[level]} ${message}`
      )
    }
  }

  console.log(
    getConsoleLogColors(dataChanges > 0 ? 'error' : 'success'),
    `\n${changedFiles} schema(s) changed vs ${ref}; ${dataChanges} change(s) can invalidate saved merchant data` +
      (dataChanges > 0
        ? ' (✗). ⚠ = visible behavior change, · = cosmetic.'
        : '.')
  )
  process.exitCode = dataChanges > 0 ? 1 : 0
}

const entryPath = process.argv[1]

if (entryPath && import.meta.url === pathToFileURL(entryPath).href) {
  try {
    main()
  } catch (err) {
    console.error('Schema comparison failed:', err)
    process.exitCode = 1
  }
}
