import fs from 'fs'
import os from 'os'
import path from 'path'
import { spawnSync } from 'child_process'
import { pathToFileURL } from 'url'
import { z } from 'zod'
import { paths } from '../paths.js'
import { getConsoleLogColors } from '../utils/getConsoleLogColors.js'
import {
  METAFIELDS,
  METAOBJECTS,
  NAMESPACE,
  REQUIRED_SCOPES,
  type MetafieldOwnerType,
} from '../customData/definitions.js'
import {
  metafieldSteps,
  metaobjectSteps,
  validateMetafield,
  validateMetaobject,
  type Result,
} from '../customData/validate.js'

// Usage: pnpm check:custom-data [--store <domain>]
// Read-only: compares the store's metafield and metaobject definitions with
// devops/customData/definitions.ts and prints the admin steps for anything
// missing. Definitions are created by hand — the Shopify CLI login cannot
// create metaobject definitions, nor read merchant-made ones, so a
// metaobject it cannot see is a checklist to confirm in the admin, not a
// failure. Needs a `shopify store auth` with REQUIRED_SCOPES; the store
// defaults to shopify.theme.toml.

class StoreError extends Error {
  constructor(
    message: string,
    public readonly context?: Record<string, unknown>
  ) {
    super(message)
    this.name = 'StoreError'
  }
}

const ErrorOutputSchema = z.looseObject({
  error: z.looseObject({
    message: z.string(),
    nextSteps: z.array(z.string()).optional(),
    details: z
      .looseObject({
        errors: z.array(z.looseObject({ message: z.string() })).optional(),
      })
      .optional(),
  }),
})
const ResultOutputSchema = z.looseObject({
  data: z.record(z.string(), z.unknown()).nullable(),
})

const authCommand = (store: string): string =>
  `shopify store auth --store ${store} --scopes ${REQUIRED_SCOPES.join(',')}`

const storeFromToml = (): string | null => {
  const file = path.join(paths.root, 'shopify.theme.toml')
  if (!fs.existsSync(file)) return null
  const store = /^\s*store\s*=\s*"([^"]+)"/m.exec(
    fs.readFileSync(file, 'utf-8')
  )?.[1]
  if (!store) return null
  return store.includes('.') ? store : `${store}.myshopify.com`
}

const resolveStore = (argv: string[]): string => {
  const index = argv.indexOf('--store')
  const value = index >= 0 ? argv[index + 1] : undefined
  if (index >= 0 && (!value || value.startsWith('--'))) {
    throw new StoreError('--store needs a domain: --store <shop>.myshopify.com')
  }
  const store = value ?? storeFromToml()
  if (!store) {
    throw new StoreError(
      'No store: pass --store <shop>.myshopify.com or set it in shopify.theme.toml'
    )
  }
  return store
}

// cmd.exe splits unquoted arguments on spaces (a temp dir under a user name
// with a space).
const cliArg = (value: string): string =>
  process.platform === 'win32' ? `"${value}"` : value

const parseJson = (text: string): unknown[] => {
  try {
    return [JSON.parse(text)]
  } catch {
    return []
  }
}

// The result is pretty-printed JSON on stdout; errors and progress events
// are one JSON object per line on stderr.
const parseCliOutput = (stdout: string, stderr: string): unknown[] => [
  ...parseJson(stdout),
  ...`${stdout}\n${stderr}`.split('\n').flatMap(parseJson),
]

const runQuery = (
  store: string,
  query: string,
  variables: Record<string, unknown>
): Record<string, unknown> => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tr-custom-data-'))
  const queryFile = path.join(dir, 'query.graphql')
  const variableFile = path.join(dir, 'variables.json')
  fs.writeFileSync(queryFile, query)
  fs.writeFileSync(variableFile, JSON.stringify(variables))

  try {
    const result = spawnSync(
      'shopify',
      [
        'store',
        'execute',
        '--store',
        store,
        '--query-file',
        cliArg(queryFile),
        '--variable-file',
        cliArg(variableFile),
        '--json',
        '--no-input',
      ],
      { encoding: 'utf-8', shell: process.platform === 'win32' }
    )

    for (const output of parseCliOutput(result.stdout, result.stderr)) {
      const failed = ErrorOutputSchema.safeParse(output)
      if (failed.success) {
        const { message, nextSteps, details } = failed.data.error
        const apiErrors = details?.errors?.map((error) => error.message) ?? []
        throw new StoreError(
          apiErrors.length > 0
            ? `${message}\n  ${apiErrors.join('\n  ')}`
            : `${message} ${nextSteps?.join(' ') ?? ''}\n` +
                `Authenticate once with:\n  ${authCommand(store)}`,
          { variables }
        )
      }
      const parsed = ResultOutputSchema.safeParse(output)
      if (parsed.success && parsed.data.data) return parsed.data.data
    }

    throw new StoreError(
      `shopify store execute failed (exit ${result.status ?? 'unknown'}): ` +
        `${result.stderr.trim() || result.stdout.trim()}\n` +
        `Authenticate once with:\n  ${authCommand(store)}`,
      { variables }
    )
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

const MetaobjectDefinitionSchema = z.object({
  metaobjectDefinitionByType: z
    .object({
      displayNameKey: z.string().nullable(),
      access: z.object({ storefront: z.string() }),
      fieldDefinitions: z.array(
        z.object({
          key: z.string(),
          required: z.boolean(),
          type: z.object({ name: z.string() }),
        })
      ),
    })
    .nullable(),
})

const MetafieldDefinitionSchema = z.object({
  metafieldDefinitions: z.object({
    nodes: z.array(
      z.object({
        type: z.object({ name: z.string() }),
        access: z.object({ storefront: z.string() }),
      })
    ),
  }),
})

type Entry = {
  label: string
  result: Result
  steps: string[]
  // The CLI login cannot read admin-created definitions of this kind.
  hiddenFromCli?: boolean
}

const OWNER_LABELS: Record<MetafieldOwnerType, string> = {
  PRODUCT: 'product',
  PRODUCTVARIANT: 'variant',
  ARTICLE: 'article',
}

const checkMetaobjects = (store: string): Entry[] =>
  METAOBJECTS.map((spec) => {
    const found = MetaobjectDefinitionSchema.parse(
      runQuery(
        store,
        `query MetaobjectDefinition($type: String!) {
          metaobjectDefinitionByType(type: $type) {
            displayNameKey
            access { storefront }
            fieldDefinitions { key required type { name } }
          }
        }`,
        { type: spec.type }
      )
    ).metaobjectDefinitionByType

    return {
      label: `metaobject ${spec.type}`,
      result: validateMetaobject(
        spec,
        found
          ? {
              displayNameKey: found.displayNameKey,
              storefrontAccess: found.access.storefront,
              fields: found.fieldDefinitions.map(({ key, required, type }) => ({
                key,
                required,
                type: type.name,
              })),
            }
          : null
      ),
      steps: metaobjectSteps(spec),
      hiddenFromCli: true,
    }
  })

const checkMetafields = (store: string): Entry[] =>
  METAFIELDS.map((spec) => {
    const found =
      MetafieldDefinitionSchema.parse(
        runQuery(
          store,
          `query MetafieldDefinition($ownerType: MetafieldOwnerType!, $namespace: String!, $key: String!) {
            metafieldDefinitions(first: 1, ownerType: $ownerType, namespace: $namespace, key: $key) {
              nodes { type { name } access { storefront } }
            }
          }`,
          { ownerType: spec.ownerType, namespace: NAMESPACE, key: spec.key }
        )
      ).metafieldDefinitions.nodes[0] ?? null

    return {
      label: `${OWNER_LABELS[spec.ownerType]} metafield ${NAMESPACE}.${spec.key}`,
      result: validateMetafield(
        spec,
        found
          ? { type: found.type.name, storefrontAccess: found.access.storefront }
          : null
      ),
      steps: metafieldSteps(spec, NAMESPACE),
    }
  })

const isUnverified = ({ result, hiddenFromCli }: Entry): boolean =>
  result.status === 'missing' && hiddenFromCli === true

const printEntry = (entry: Entry): void => {
  const { label, result, steps } = entry
  if (result.status === 'ok') {
    console.log(getConsoleLogColors('success'), `✓ ${label}`)
    return
  }
  if (isUnverified(entry)) {
    console.log(
      getConsoleLogColors('info'),
      `? ${label} is not visible to the Shopify CLI login; ` +
        'confirm in the admin that it exists like this:'
    )
    for (const step of steps) console.log(`    ${step}`)
    return
  }
  if (result.status === 'missing') {
    console.log(getConsoleLogColors('warn'), `⚠ ${label} is missing`)
    for (const step of steps) console.log(`    ${step}`)
    return
  }
  console.log(getConsoleLogColors('error'), `✗ ${label}`)
  for (const problem of result.problems) console.log(`    ${problem}`)
}

export const checkCustomData = (argv: string[]): boolean => {
  const store = resolveStore(argv)
  console.log(getConsoleLogColors('info'), `Custom data on ${store}`)

  const entries = [...checkMetaobjects(store), ...checkMetafields(store)]
  entries.forEach(printEntry)

  const failing = entries.filter(
    (entry) => entry.result.status !== 'ok' && !isUnverified(entry)
  )
  if (failing.length === 0) {
    console.log(
      getConsoleLogColors('success'),
      entries.some(isUnverified)
        ? '✓ every definition the CLI login can read matches'
        : '✓ every definition matches'
    )
  }
  return failing.length === 0
}

const entryPath = process.argv[1]

if (entryPath && import.meta.url === pathToFileURL(entryPath).href) {
  try {
    process.exitCode = checkCustomData(process.argv.slice(2)) ? 0 : 1
  } catch (error) {
    if (!(error instanceof StoreError)) throw error
    console.error(getConsoleLogColors('error'), error.message)
    process.exitCode = 1
  }
}
