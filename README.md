# Themeroot

An AI-ready Shopify Online Store 2.0 starter theme. You write TypeScript,
Preact and scoped SCSS in `src/`; a Gulp + Rolldown build compiles it into the
theme Shopify expects; and checks, a theme graph and an MCP server keep people
and coding agents on the same conventions.

**[Documentation](https://heo-geo.github.io/themeroot/)** ·
**[Live preview](#live-preview)** ·
[Architecture](docs/architecture.md) ·
[Feature guide](docs/feature-guide.md) ·
[AI workflow](docs/ai-workflow.md)

![The Themeroot block library home page](site/public/screenshots/home-desktop.jpg)

## What you get

- **A fast storefront by default.** Each section ships its own script, loaded
  when it nears the viewport; styles are scoped per section, block and snippet
  at build time; runtime packages are self-hosted through an import map; React
  code runs on Preact.
- **A block library as the starting content.** Sections built from 50 theme
  blocks, shown together on real pages: home, a library of products, banners
  and features, FAQ, contact and a Style Guide of every Design Token.
- **Commerce that works without JavaScript first.** A native product form
  enhanced through the Section Rendering API, server-rendered filtering, a
  cart drawer with spend thresholds, gift tiers and upsells, quick shop,
  swatches from a metaobject catalog.
- **Rules the build enforces.** `pnpm check:conventions`, `check:tokens`,
  `schema-diff` (no silent resets of merchants' settings), Theme Check, ESLint,
  Prettier, Vitest and `pnpm verify` (pages at three widths, JS errors, 404s,
  overflow, axe), all in CI.
- **Tooling for coding agents.** One shared instruction file for Claude Code
  and Codex, workflow commands, a living decision log, and a local `themeroot`
  MCP server that answers "what exists and who uses it".
- **Standard Events as the public interface,** so apps and Shopify Sidekick
  drive the theme through the spec, not its internals.

## Live preview

[themeroot.myshopify.com](https://themeroot.myshopify.com/) runs the theme with
its block library. It is a development store behind a storefront password:
enter **`themeroot`**. Nothing there is for sale: a development store can't
take real orders.

## Requirements

Tool versions are pinned in `mise.toml` (checksums in `mise.lock`):

- [Node.js](https://nodejs.org/) 24.22.3 (`.node-version`)
- [pnpm](https://pnpm.io/) 10.26.1 (`packageManager` in `package.json`)
- [Shopify CLI](https://shopify.dev/docs/themes/tools/cli) 5.1.0

The easiest way to get all three is [mise](https://mise.jdx.dev/). Install it
and activate it in your shell so the pinned tools are on `PATH`. The `--shims`
line covers non-interactive shells (scripts, Claude Code, Codex), which don't
read your interactive shell config.

**macOS (zsh)**

```bash
brew install mise
echo 'eval "$(mise activate zsh)"' >> ~/.zshrc
echo 'eval "$(mise activate zsh --shims)"' >> ~/.zprofile
```

**Linux (bash)**

```bash
curl -fsSL https://mise.run | sh
echo 'eval "$(~/.local/bin/mise activate bash)"' >> ~/.bashrc
echo 'eval "$(~/.local/bin/mise activate bash --shims)"' >> ~/.bash_profile
```

**Windows (PowerShell)**

```powershell
winget install jdx.mise
if (!(Test-Path $PROFILE)) { New-Item $PROFILE -Force }
Add-Content $PROFILE '(&mise activate pwsh) | Out-String | Invoke-Expression'
# Shims for cmd.exe, editors and agents that don't load the profile:
[Environment]::SetEnvironmentVariable('Path', "$env:LOCALAPPDATA\mise\shims;" + [Environment]::GetEnvironmentVariable('Path', 'User'), 'User')
```

Then open a new terminal in the repo:

```bash
mise trust     # once — allows mise.toml to load .env
mise install   # installs the pinned node, pnpm and Shopify CLI
```

Other install methods (Scoop, Chocolatey, apt, etc.) are listed at
[mise.jdx.dev/installing-mise.html](https://mise.jdx.dev/installing-mise.html).

Without mise, install the versions above yourself (`fnm use` reads
`.node-version`, or `nvm install 24.22.3`; `npm i -g pnpm@10.26.1
@shopify/cli@5.1.0` for the rest). mise also loads `.env` into every command
in the repo; without it, only `pnpm dev`/`pnpm push` read `.env`.

With mise, don't `npm i -g` any of these tools: a global install lands in
mise's Node folder, which comes first on `PATH`, and silently replaces the
pinned version. `shopify version` should print the version in `mise.toml`; if
it doesn't, run `npm uninstall -g @shopify/cli`.

## Setup

```bash
pnpm install
pnpm exec playwright install chromium   # browser for pnpm verify (once)
pnpm build            # bundle installed runtime deps, compile TS, SCSS and Liquid
cp .env.example .env  # add your Theme Access token (see comments inside)
cp shopify.theme.toml.example shopify.theme.toml  # set your store handle
```

**Getting a Theme Access token**: Shopify admin → Apps → Theme Access → Create
password. The token starts with `shptka_`.

On the first `pnpm dev` run a new unpublished development theme is created
automatically and its ID is cached locally in `.shopify-dev-theme`. All
subsequent runs push incrementally to that same theme.

### Store pages

The theme's templates are a block library in the Paper look (the Paper Theme
style in `config/settings_data.json`). A new store needs pages
with the handles `library` and `faq`, assigned the `library` and `faq`
templates (Online Store → Pages). The product examples name products from the
development catalogue; point them at your own products in the Theme Editor,
or replace the content with the store's own. Theme Settings defaults in
`settings_schema.json` stay neutral.

| Page | Template |
|---|---|
| Home | `templates/index.json` |
| Library index, Products, Banners & heroes, Feature sections, Modals | `page.library`, `page.sl-products`, `page.sl-banners`, `page.sl-features`, `page.sl-modals` (alternate views: `/pages/library?view=sl-products`) |
| FAQ | `page.faq` |
| Content page | `page.about` |
| Contact | `page.contact` |
| Style Guide (every Design Token and button style) | `page.styleguide` (`/pages/library?view=styleguide`) |

### Store custom data

The theme reads its own metafields (namespace `tr_theme`) and the
`tr_color_pattern` swatch metaobject; they are listed in
`devops/customData/definitions.ts`. Create them by hand in the admin (Settings
› Custom data). To see what the store has and what is missing or wrong, run the
read-only check (the same commands work in macOS/Linux shells and Windows
PowerShell):

```bash
shopify store auth --store <store>.myshopify.com --scopes read_metaobject_definitions,read_products,read_content,read_online_store_pages
pnpm check:custom-data   # store from shopify.theme.toml, or --store <domain>
```

It prints the admin steps for each missing metafield definition and every
difference for an existing one (type, storefront access). The Shopify CLI login
can neither create metaobject definitions nor read the ones made in the admin,
so `tr_color_pattern` shows as `?` with the fields to confirm by hand; the
Theme Editor's "Swatch entries" setting stops saying a definition is required
once it exists. The check never changes the store.

## Development

```bash
pnpm dev
```

Compiles on save and pushes only the changed files to Shopify after each
successful build. The console prints a preview URL and editor URL after each
push — open the preview URL and hard-refresh to see changes. Changes to a
single section or snippet recompile only that section.

`pnpm dev` pushes every local file on startup and deletes files that exist only
on the dev theme, so run `pnpm sync` first to keep Theme Editor changes. Stop
it before `pnpm build` and before committing: only production output is
committed ([Architecture → Committing compiled output](docs/architecture.md#committing-compiled-output)).

### Build a feature

```bash
pnpm new section <name> [--js | --react]
pnpm new block <category>/<name>
pnpm new snippet <name>            # or [group]/<name>
pnpm new element <name>
```

The generator writes the canonical files, registers new blocks in the Builder
and new custom elements in `customElementsLoader()`, and prints the remaining
steps. Settings come from reusable [schema fragments](docs/feature-guide.md#schema-fragments);
the [feature guide](docs/feature-guide.md) walks through the rest. To give a
project its own namespace instead of `tr`, run `pnpm rename-prefix <prefix>`
before connecting a store ([Architecture → The development prefix](docs/architecture.md#the-development-prefix)).

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm build` | Full production build, including installed runtime packages |
| `pnpm build:devops` | Compile devops TypeScript only (updates `devops/dist/`) |
| `pnpm build:packages` | Bundle runtime deps into `assets/` and regenerate import map |
| `pnpm dev` | Incremental watch build + push changed files to Shopify after each compile |
| `pnpm dev --nodelete` | Same, but the startup sync keeps files that exist only on the dev theme. Local templates/settings still overwrite the editor's copies — run `pnpm sync` first to keep Theme Editor changes |
| `pnpm watch` | Incremental watch build without pushing (no Shopify CLI needed) |
| `pnpm dev:inspect` | `shopify theme dev` with the Standard Events inspector |
| `pnpm push` | Build, then push all compiled output to Shopify |
| `pnpm pull` | Pull the whole remote theme to local |
| `pnpm sync` | Pull only what the Theme Editor and Sidekick change (`templates/*.json`, `sections/*.json`, `config/settings_data.json`, `DESIGN.md`) — run before `pnpm dev` |
| `pnpm sync:locales` | Pull `locales/*.json` (translations edited in the admin) |
| `pnpm lint` | ESLint |
| `pnpm format` | Prettier (write) |
| `pnpm format:check` | Prettier (check only) |
| `pnpm typecheck` | TypeScript type check (src + devops) |
| `pnpm theme-check` | Shopify Liquid linter |
| `pnpm test` | Run all checks sequentially (lint → format:check → typecheck → test:unit → theme-check → check:tokens → check:conventions → theme-doctor --skip-env) |
| `pnpm check:tokens` | Fail on Theme Settings design tokens that nothing consumes |
| `pnpm check:conventions` | Fail on the mechanical rules of `docs/intelligence/anti-patterns.md` (Liquid, SCSS, locales, `{% doc %}` contracts) |
| `pnpm check:compiled` | Fail when the staged `assets/` and chunk preloads come from `pnpm dev` instead of `pnpm build` (the pre-commit hook runs it) |
| `pnpm check:build` | Fail when generated files differ from the Git index or are untracked; run after building and staging output locally |
| `pnpm new <kind> <name>` | Scaffold a section, block, snippet or custom element |
| `pnpm theme-doctor` | Check the toolchain, `.env`, store config and the theme graph (dangling references, missing locale keys, unused or undefined custom elements). `--skip-env` for CI, `--json` for tools. (`pnpm doctor` is pnpm's own command.) |
| `pnpm verify [/path …]` | Open dev-theme pages in headless Chromium at 375/768/1440 px; fail on JS errors, missing theme assets, horizontal scrolling and serious a11y violations; screenshots + `report.json` in `.verify/`. Run while `pnpm dev` is pushing. Needs `STORE_PASSWORD` in `.env` for a protected store and, once, `pnpm exec playwright install chromium` |
| `pnpm schema-diff [ref]` | Compare compiled section/block schemas with a commit (default `HEAD`); fails on changes that invalidate merchants' saved settings, lists behavior and cosmetic changes. Run `pnpm build` first |
| `pnpm test:unit` | Vitest unit tests (`src/**/*.test.ts` in happy-dom, `devops/**/*.test.ts`) |
| `pnpm graph [query]` | Write `theme-graph.json` (sections, blocks, snippets, custom elements, fragments, templates and how they connect), or print the nodes matching `query` |
| `pnpm check:custom-data` | Read-only: compare the store's metafield definitions with `devops/customData/definitions.ts`, print the admin steps for missing ones and the metaobject spec to confirm by hand (`--store <domain>`) |
| `pnpm rename-prefix <prefix>` | Rename the development prefix (`tr`) across the whole theme |
| `pnpm standard-events:types` | Download Shopify's Standard Events types into `src/core/shopify-standard/connector/standard-events.d.ts` |

## Documentation

| Read | For |
|---|---|
| [Architecture](docs/architecture.md) | Project structure, the build, runtime packages, how sections load, CI |
| [Feature guide](docs/feature-guide.md) | Building a section, block, snippet or custom element step by step |
| [Custom elements](docs/custom-elements.md) | Writing or changing a custom element |
| [Design](docs/design.md) | Where design values live; Figma to Design Tokens |
| [Third-party integration](docs/third-party-integration.md) | Apps and scripts talking to the theme |
| [AI workflow](docs/ai-workflow.md) | Agent instructions, workflow commands, MCP servers |
| [Project intelligence](docs/project-intelligence.md) | Decisions, anti-patterns, known issues and the pattern library |
| [Accessibility](docs/a11y/README.md) | ARIA patterns for interactive UI |
| [Code style](docs/code-style.md) | TypeScript, React and SCSS conventions |

The same docs are published as a website at
[heo-geo.github.io/themeroot](https://heo-geo.github.io/themeroot/).

## Contributing and license

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).
Themeroot is released under the [MIT License](LICENSE).
