# Themeroot — development guide for coding agents

A Shopify Online Store 2.0 theme starter: the base for building client themes.
Source lives in `src/`; Gulp compiles it into the theme folders Shopify
expects. Every theme file carries the development prefix `tr`
(`pnpm rename-prefix <prefix>` rewrites it). The theme ships a block library
(home, `library` and `faq` pages in the Paper look) as its content.

Codex reads this file in place of `AGENTS.md`; Claude Code imports it from
`CLAUDE.md`. Workflow commands exist for both tools: `/name` in Claude, `$name`
in Codex (`update-intelligence`, `chrome-preview`, `get-design-context`,
`enforce-cs`, `a11y-check`, `doc-section`).

## Ground rules

- Ignore `examples/` completely — don't read, search or use it — unless the
  user explicitly asks you to work with it. It is an optional, gitignored
  folder for local reference themes, so a fresh clone doesn't have it.
- **Edit `src/`, never compiled output.** `sections/*.liquid`, `blocks/`,
  `snippets/` and `assets/` are rebuilt from `src/`. Edited in place:
  `layout/`, `templates/`, `config/`, `locales/` and the section groups
  `sections/*.json`.
- **Scaffold, don't hand-create**: `pnpm new …` (or the `scaffold` MCP tool).
- **Check Shopify facts with the Shopify Dev MCP** (`shopify-dev-mcp`) before
  relying on memory for Liquid, schemas, APIs or platform behavior; it is
  reference and validation only, never store access.
- The theme-root `AGENTS.md` and `DESIGN.md` are Sidekick's, not development
  instructions (see [Sidekick files](#sidekick-files-agentsmd--designmd)).

## Repository map

| You edit | It becomes | Notes |
|---|---|---|
| `src/sections/<name>/` — `section.liquid`, `style.scss`, `index.ts(x)`, `app/` | `sections/tr-section-<name>.liquid`, `assets/tr-section-<name>-scripts.min.js` | Scoped styles inlined; script loaded lazily by `src/core/index.ts` |
| `src/blocks/<category>/<name>/` — `block.liquid`, `style.scss` | `blocks/_tr-block-<category>-<name>.liquid` | Register in the Builder (`pnpm new block` does) |
| `src/snippets/<name>/` or `src/snippets/[group]/<name>/` | `snippets/tr-snippet-<name>.liquid` (+ `-styles`) | `{% doc %}` contract is checked against every `render` |
| `src/core/` — `custom-elements/`, `features/`, `cart/`, `utils/`, `shopify-standard/connector/` | `assets/tr-global-scripts.min.js` + hashed `tr-chunk-*` | Shared runtime; custom elements register in `custom-elements/index.ts` |
| `src/scss/` — `abstracts/` (token aliases), `mixins/`, `objects/`, `components/` | global stylesheet | Objects: `o-stack`, `o-row`, `o-cluster`, `o-list-reset` |
| `src/schema-fragments/*.json` | expanded into schemas at build | `{ "$fragment": "padding", "var": "x" }` |
| `config/settings_schema.json` → `src/snippets/[layout]/inline-styles/` | `:root` Design Tokens | The only place tokens are emitted |
| `devops/` (TypeScript) | `devops/dist/` (committed) | Build, checks, scaffold, graph, MCP server |
| `README.md`, `docs/**/*.md` | the docs website (`site/`, GitHub Pages) | `site/` has its own dependencies; `pnpm --dir site build` fails on broken links |

## Find before you build

- **What exists and who uses it**: the `themeroot` MCP tools — `theme_overview`
  (every section, block, snippet, element, fragment, template), `theme_lookup
  <id>` (settings, `{% doc %}` params, who renders/accepts/uses it). CLI:
  `pnpm graph <name>`. Run it before changing an existing node.
- **What the project has learned**: [docs/project-intelligence.md](docs/project-intelligence.md)
  — the index to decisions, anti-patterns, known issues and the pattern files.
  Read [anti-patterns](docs/intelligence/anti-patterns.md) before writing code;
  search [decisions](docs/intelligence/decisions.md) before changing an
  approach, and record any deviation there.
- **How to build it**: [docs/feature-guide.md](docs/feature-guide.md), the
  topic files in [docs/patterns/](docs/patterns/), [docs/a11y/](docs/a11y/README.md)
  for any interactive UI (ARIA, keyboard, focus, WCAG 2.1 AA) and
  [docs/design.md](docs/design.md) for where design values live;
  [docs/architecture.md](docs/architecture.md) for how the build and the
  section loader work.

## Golden path: a new feature

1. Pick the type: section / block / snippet / core feature / custom element
   ([feature-guide.md](docs/feature-guide.md#step-1-decide-the-feature-type)).
2. Scaffold: `pnpm new section <name> [--js|--react]`,
   `pnpm new block <category>/<name>`, `pnpm new snippet <name>|[group]/<name>`
   or `pnpm new element <name>`.
3. Settings from `src/schema-fragments/`; emit their CSS with
   `<% fragments.css %>`. Per-breakpoint fragments take `"breakpoint": "mobile"`.
   Hand-write only what no fragment covers.
4. Script: `sectionInit('js-<name>-section', { onInit })` returning a cleanup;
   listeners through `makeEventNamespace()`, `ns.destroy()` in the cleanup.
   React: `app/io.ts` (Zod) + `app/app.tsx`, `createReactLoader(...)` at module
   top level before `sectionInit`.
5. Strings: add the key to `locales/en.default.json` and `locales/es.json`;
   read them in TS with `getLocaleString()`.
6. Pure logic gets a colocated `*.test.ts` (Vitest, happy-dom).
7. See it: with `pnpm dev` running, `pnpm verify [/path …]` (or the
   `verify_pages` MCP tool) checks pages at 375/768/1440 px — exceptions,
   404s, horizontal scroll, axe — and writes screenshots to `.verify/`. Open
   them. For interactive checks, run `chrome-preview` and use the
   `chrome-devtools` MCP.
8. `pnpm build && pnpm test`, then run `update-intelligence` to record what was
   learned.

## Rules the build enforces

- **TypeScript**: arrow functions, named exports, `type` over `interface`, no
  type assertions, no floating promises, structured errors with context.
  Prettier: no semicolons, single quotes, 2 spaces, 80 columns
  ([code-style.md](docs/code-style.md)).
- **SCSS**: nested kebab-case BEM, at most 3 levels, mobile-first `mq`
  mixins; shared structure from the `o-*` objects, presentation in the
  component's scoped `style.scss`. There are no atomic utility classes.
- **Comments**: only the non-obvious *why*, one line.
- **`pnpm check:conventions`** (the `check_conventions` MCP tool) enforces the
  marked rows of the anti-patterns doc and prints `file:line [rule]`. A
  deliberate exception is `check-allow: <rule> — <reason>` on or above the line;
  never without the reason.
- **`pnpm check:tokens`** fails on a Design Token nothing consumes and warns on
  `var(--color-*|--button-*|--font-*|--theme-*)` that isn't emitted.
- **`pnpm schema-diff [ref]`** after any change to an existing schema: every ✗
  would reset merchants' saved settings and needs a migration decision.
- **Custom data**: metafields in `<prefix>_theme` and metaobjects such as
  `tr_color_pattern` are declared in `devops/customData/definitions.ts` before
  Liquid reads them; never `metafields.custom.*`.
- **Cross-platform** (macOS and Windows): `package.json` scripts take CLI
  flags, not `VAR=value`, use `\"…\"` not single quotes and no POSIX-only
  commands; Node spawns CLIs with `shell: process.platform === 'win32'`,
  compares module URLs with `pathToFileURL()` and normalizes `path.sep` to `/`;
  LF line endings; setup docs cover macOS, Linux and Windows (PowerShell).

## Before you commit

1. Stop `pnpm dev` (its unminified bundles must not be committed; the
   pre-commit hook rejects them), then `pnpm build`.
2. `pnpm schema-diff <target-branch>` and `pnpm test`.
3. Review and stage the generated output, then `pnpm check:build`. CI repeats
   all of this against the PR base.

`config/settings_data.json`, `templates/*.json`, `sections/*.json` and
`DESIGN.md` also change through `pnpm sync` and the Theme Editor — check a diff
is yours before reverting or committing it. `pnpm dev` pushes every local file
and deletes remote-only ones, so run `pnpm sync` first. Tool versions come from
mise; more setup gotchas are in [known-issues.md](docs/intelligence/known-issues.md#development-workflow).
Use `pnpm theme-doctor`, not `pnpm doctor` (that is pnpm's own command).

## MCP servers

| Server | Use it for |
|---|---|
| `themeroot` (local, offline) | `theme_overview`, `theme_lookup`, `theme_doctor`, `check_conventions`, `schema_fragments`, `expanded_schema`, `scaffold`, `schema_diff`, `verify_pages`. Missing? `pnpm build:devops`, then restart the agent |
| `shopify-dev-mcp` | Current Shopify docs, API schemas, Liquid and theme validation (then still run `pnpm theme-check`) |
| `chrome-devtools` | Driving a real Chrome. Run `chrome-preview` first: it opens a dedicated debugging profile on the theme preview. Never attach your everyday profile — the debugging port has no auth |
| Figma (`plugin:figma`) | `get-design-context <figma-url>` maps a frame to Design Tokens and/or implements it |

## Sidekick files (AGENTS.md / DESIGN.md)

Shopify ships the theme-root `AGENTS.md` and `DESIGN.md` with the theme;
Sidekick reads them before it edits the compiled theme. Sidekick has no `src/`,
build or terminal, so neither file may mention them (`sidekick-context`, which
also enforces the 50 KB limit).

- `AGENTS.md` makes Standard Events the only public interface (`Shopify.actions`,
  `shopify:*`, `<s-view-event>`, never `tr-*` internals). Update it in the same
  change when the connector, a public block's `{% doc %}`, a Design Token or a
  locale rule changes.
- `DESIGN.md` records design intent by token name; `pnpm sync` pulls Sidekick's
  edits back. Port a Sidekick-made section into `src/` with `pnpm new`
  ([sidekick-agent-context.md](docs/patterns/sidekick-agent-context.md)).

## AI tooling parity

Claude and Codex are both supported. A change to one tool's surface is made for
the other in the same change (`ai-parity` checks it):

- this file is the shared instructions; `CLAUDE.md` imports it and holds only
  Claude-specific notes
- `.claude/commands/<name>.md` ↔ `.agents/skills/<name>/SKILL.md` +
  `agents/openai.yaml`
- `.mcp.json` / `.claude/settings.json` ↔ `.codex/config.toml`

If a capability is intentionally tool-specific, say why here.
