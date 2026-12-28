import fs from 'fs'
import path from 'path'
import { spawnSync } from 'child_process'
import { fileURLToPath } from 'url'
import { z } from 'zod'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'

// devops/paths.ts resolves everything from process.cwd(), and MCP clients
// don't all start servers in the repo root — anchor it before importing.
const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../..'
)
process.chdir(ROOT)

const { buildThemeGraph } = await import('../graph/themeGraph.js')
const { runDoctor } = await import('../checks/doctor.js')
const { collectViolations } = await import('../checks/conventions.js')
const { expandSchemaFragments } = await import('../utils/schemaFragments.js')

// eslint-disable-next-line no-control-regex
const ANSI_COLOR = /\x1b\[[0-9;]*m/g
const stripAnsi = (text: string): string => text.replace(ANSI_COLOR, '')

const json = (value: unknown) => ({
  content: [{ type: 'text' as const, text: JSON.stringify(value, null, 2) }],
})

const server = new McpServer({ name: 'themeroot', version: '1.0.0' })

server.registerTool(
  'theme_overview',
  {
    description:
      'List every section, block, snippet, custom element, schema fragment and template in this Shopify theme by id (compact). Start here to learn what exists before adding or changing anything; use theme_lookup for details.',
  },
  () => {
    const graph = buildThemeGraph()
    return json({
      sections: graph.sections.map((s) => `${s.type} — ${s.schemaName}`),
      blocks: graph.blocks.map((b) => `${b.type} — ${b.schemaName}`),
      snippets: graph.snippets.map((s) => s.name),
      customElements: graph.elements.map((e) => e.tag),
      schemaFragments: graph.fragments.map((f) => f.name),
      templates: graph.templates.map((t) => t.file),
      next: 'theme_lookup <id> for settings, params and relations',
    })
  }
)

server.registerTool(
  'theme_lookup',
  {
    description:
      'Return full graph nodes whose id or source path contains the query: settings, fragments, accepted blocks, rendered snippets, custom elements, locale keys, and who renders/accepts/uses the node. Use before editing to see the impact of a change.',
    inputSchema: {
      query: z
        .string()
        .min(2)
        .describe('e.g. "content-heading", "tr-slider", "product-form"'),
    },
  },
  ({ query }) => {
    const graph = buildThemeGraph()
    const needle = query.toLowerCase()
    const matches = [
      ...graph.sections.map((node) => ({
        kind: 'section',
        id: node.type,
        node,
      })),
      ...graph.blocks.map((node) => ({ kind: 'block', id: node.type, node })),
      ...graph.snippets.map((node) => ({
        kind: 'snippet',
        id: node.name,
        node,
      })),
      ...graph.elements.map((node) => ({
        kind: 'element',
        id: node.tag,
        node,
      })),
      ...graph.fragments.map((node) => ({
        kind: 'fragment',
        id: node.name,
        node,
      })),
      ...graph.templates.map((node) => ({
        kind: 'template',
        id: node.file,
        node,
      })),
    ].filter(
      ({ id, node }) =>
        id.toLowerCase().includes(needle) ||
        ('source' in node && node.source.toLowerCase().includes(needle))
    )
    return json(matches.length > 0 ? matches : `No node matches "${query}"`)
  }
)

server.registerTool(
  'theme_doctor',
  {
    description:
      'Check the theme graph for dangling section/block/snippet references, missing locale keys, undefined or unused custom elements and unreachable blocks — and optionally the local toolchain and store config.',
    inputSchema: {
      includeEnvironment: z
        .boolean()
        .default(false)
        .describe(
          'Also check node/pnpm/Shopify CLI versions, .env and store config'
        ),
    },
  },
  ({ includeEnvironment }) =>
    json(
      runDoctor({ skipEnv: !includeEnvironment }).filter(
        (finding) => finding.status !== 'ok'
      )
    )
)

server.registerTool(
  'check_conventions',
  {
    description:
      'Run the project convention checks (the enforced rows of docs/intelligence/anti-patterns.md, {% doc %} contracts, Builder block registration, locale parity, Claude/Codex parity). Returns file:line violations; errors fail pnpm test.',
  },
  () => json(collectViolations())
)

server.registerTool(
  'schema_fragments',
  {
    description:
      'List the reusable schema setting groups in src/schema-fragments/ with their params (null = required), the setting ids they add and who uses them. Include one in a schema with { "$fragment": "<name>", ...params } and emit its CSS with <% fragments.css %>.',
  },
  () => json(buildThemeGraph().fragments)
)

server.registerTool(
  'expanded_schema',
  {
    description:
      'Show the {% schema %} of a block.liquid or section.liquid after schema fragments are expanded — what Shopify will actually receive.',
    inputSchema: {
      file: z
        .string()
        .describe(
          'Repo-relative path, e.g. src/blocks/content/heading/block.liquid'
        ),
    },
  },
  ({ file }) => {
    const full = path.resolve(ROOT, file)
    const owner = full.endsWith('block.liquid') ? 'block' : 'section'
    if (!full.startsWith(ROOT + path.sep) || !fs.existsSync(full)) {
      return json(`Not found: ${file}`)
    }
    const expanded = expandSchemaFragments(
      fs.readFileSync(full, 'utf-8'),
      owner,
      full
    )
    const schema = /\{%-?\s*schema\s*-?%\}([\s\S]*?)\{%-?\s*endschema/.exec(
      expanded
    )?.[1]
    return json(schema ? JSON.parse(schema) : 'No {% schema %} in this file')
  }
)

server.registerTool(
  'scaffold',
  {
    description:
      'Create a section, block, snippet or custom element with the canonical files (same as `pnpm new`). Registers new blocks in the Builder and new elements in customElementsLoader(). Never hand-create these files.',
    inputSchema: {
      kind: z.enum(['section', 'block', 'snippet', 'element']),
      name: z
        .string()
        .describe(
          'kebab-case; blocks are "<category>/<name>", grouped snippets "[group]/<name>"'
        ),
      script: z
        .enum(['none', 'js', 'react'])
        .default('none')
        .describe('Sections only: add index.ts (js) or a React island (react)'),
    },
  },
  ({ kind, name, script }) => {
    const flags = kind === 'section' && script !== 'none' ? [`--${script}`] : []
    const result = spawnSync(
      process.execPath,
      [
        path.join(ROOT, 'devops/dist/scripts/scaffold.js'),
        kind,
        name,
        ...flags,
      ],
      { cwd: ROOT, encoding: 'utf-8' }
    )
    return {
      content: [
        {
          type: 'text' as const,
          text: stripAnsi(`${result.stdout}${result.stderr}`).trim(),
        },
      ],
      isError: result.status !== 0,
    }
  }
)

server.registerTool(
  'schema_diff',
  {
    description:
      "Compare the compiled section/block schemas with a git ref (default HEAD) and classify each setting change: ✗ invalidates merchants' saved settings (removed id, type change, narrowed range, step change, removed option), ⚠ visible behavior change, · cosmetic. Run after any schema edit, once the build has run.",
    inputSchema: {
      ref: z.string().default('HEAD').describe('Git ref to compare with'),
    },
  },
  ({ ref }) => {
    const result = spawnSync(
      process.execPath,
      [path.join(ROOT, 'devops/dist/scripts/schemaDiff.js'), ref],
      { cwd: ROOT, encoding: 'utf-8' }
    )
    const text = stripAnsi(`${result.stdout}${result.stderr}`)
    return {
      content: [{ type: 'text' as const, text: text.trim() }],
      isError: result.status !== 0,
    }
  }
)

server.registerTool(
  'verify_pages',
  {
    description:
      'Open storefront pages of the development theme (as pushed by `pnpm dev`) in headless Chromium at mobile, tablet and desktop widths. Reports uncaught exceptions, theme-asset console errors and 404s, horizontal scrolling, and axe WCAG 2.1 AA violations, and saves full-page screenshots (paths in the result — open them to look at the page). Takes about 15 s per page.',
    inputSchema: {
      paths: z
        .array(z.string().startsWith('/'))
        .default([])
        .describe(
          'Storefront paths, e.g. ["/", "/products/x"]; empty = home, Style Guide, a collection, a product, cart'
        ),
    },
  },
  ({ paths: pagePaths }) => {
    const result = spawnSync(
      process.execPath,
      [
        path.join(ROOT, 'devops/dist/scripts/verify.js'),
        ...pagePaths,
        '--json',
      ],
      { cwd: ROOT, encoding: 'utf-8', maxBuffer: 32 * 1024 * 1024 }
    )
    const output = result.stdout.trim()
    return {
      content: [
        {
          type: 'text' as const,
          text: output.startsWith('[') ? output : `${output}${result.stderr}`,
        },
      ],
      isError: result.status !== 0 && !output.startsWith('['),
    }
  }
)

await server.connect(new StdioServerTransport())
