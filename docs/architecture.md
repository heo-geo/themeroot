# Architecture

How the source turns into a Shopify theme, how that theme loads in the
browser, and what CI checks. To build a feature, start with the
[feature guide](feature-guide.md); the standing choices behind this design are
in the [decision log](intelligence/decisions.md).

## Project structure

```
src/
  core/           # global scripts: custom elements, features, cart, utils, standard events connector
  sections/       # one folder per section — liquid, scss, ts/tsx
  blocks/         # <category>/<name>/ — block.liquid, scss
  snippets/       # one folder per snippet (or [group]/<name>) — liquid, scss
  scss/           # global stylesheet: token aliases, mixins, objects, components
  schema-fragments/  # reusable setting groups for schemas
devops/
  buildConfig.ts  # output names, prefixes, bundle budgets
  paths.ts        # all path constants
  external-packages.ts  # which packages are self-hosted and how
  gulp/
    tasks.ts      # the gulp tasks (gulpfile.js re-exports them)
    core/         # global styles + scripts, self-hosted packages, import map
    sections/     # per-section compilation (styles, liquid, scripts, splitting)
    blocks/       # per-block compilation
    snippets/     # per-snippet compilation
    push/         # shopifyPush.ts — serial push queue via `shopify theme push --only`
                  # pushHelpers.ts — output file lists per compilation type
  checks/         # conventions, tokens, compiled output, theme doctor
  graph/          # the theme graph behind `pnpm graph` and the MCP server
  mcp/            # the themeroot MCP server
  scripts/        # scaffold, schema-diff, verify, rename-prefix
site/             # the documentation website (Astro Starlight), built from docs/
assets/ sections/*.liquid blocks/ snippets/   # compiled output — do not edit
layout/ templates/ config/ locales/ sections/*.json   # edited in place
```

## The development prefix

Every compiled file, block type, custom element and CSS class is namespaced
with the development prefix (`tr` by default, set in
`devops/buildConfig.ts`). To give a project its own namespace:

```bash
pnpm rename-prefix acme   # rewrites tr-/tr_ everywhere, removes stale output
pnpm build:packages && pnpm build
```

Liquid's `render` tag only accepts string literals, so the prefix cannot be a
runtime variable — the codemod rewrites it in source, config, templates,
locales and docs in one pass. Run it before connecting a store: block and
section types saved in an existing store's templates keep their old names.

## Runtime dependencies

Runtime packages live in `dependencies` in `package.json` and are bundled into
`assets/tr-pkg-*.esm.js` on every `pnpm build`, before import-map generation.
The browser resolves them through a native import map
(`snippets/tr-import-map.liquid`). Bundling reads installed packages locally;
`pnpm install` handles downloads.

React source code is compiled to [Preact](https://preactjs.com/) at build time
through bundler aliases (`PREACT_ALIASES` in `devops/external-packages.ts`) —
no React runtime is shipped. Preact is bundled inline and deduplicated into a
shared chunk in production builds.

To add a new runtime package:

1. Add it to `dependencies` in `package.json`
2. If it uses subpath imports (e.g. `pkg/client`), register them in
   `devops/external-packages.ts` → `PACKAGE_SUBPATHS`
3. Run `pnpm build` (or `pnpm build:packages` during development)

## How the build works

### Watch mode (`pnpm dev`)

Each section and snippet is compiled independently on change:

```
src/sections/<name>/style.scss  →  inline <style> in sections/tr-section-<name>.liquid
src/sections/<name>/index.ts    →  assets/tr-section-<name>-scripts.min.js
src/sections/<name>/section.liquid + style.ts  →  sections/tr-section-<name>.liquid
```

Scripts are bundled per section with all dependencies inlined (no code
splitting in watch mode). This keeps incremental rebuilds fast — only the
changed section recompiles.

### Production build (`pnpm build`)

Installed runtime packages are rebuilt first. All section scripts are then
compiled in a single Rolldown pass with shared chunks. Shared code (Preact,
Zod, shared utilities) is extracted into `assets/tr-chunk-<name>-<hash>.js`
chunks. A `<link rel="modulepreload">` snippet is generated at
`snippets/tr-chunk-preloads.liquid` for each chunk.

### Committing compiled output

`assets/`, `sections/`, `snippets/` and `blocks/` are committed, and only
`pnpm build` output belongs there. `pnpm dev` rewrites them with unminified,
unsplit bundles and source maps, so stop it, run `pnpm build` and stage again
before committing. `pnpm install` points `core.hooksPath` at `.githooks/`,
whose pre-commit hook runs `pnpm check:compiled` on the staged files (it needs
`node` on `PATH`; skip it once with `git commit --no-verify`). If you already
use another hooks folder, the install warns instead of replacing it.

### Push (`pnpm dev`)

`pnpm dev` pushes in two stages.

**1. Startup sync (once).** The first run creates an unpublished development
theme and caches its ID in `.shopify-dev-theme`. Every later run pushes all
local files to that theme:

```
shopify theme push -e default --theme <dev-theme-id> --json [--nodelete]
```

- `pnpm dev` deletes files that exist only on the dev theme.
- `pnpm dev --nodelete` keeps them.
- Either way, local `templates/*.json`, `sections/*.json` and
  `config/settings_data.json` replace the dev theme's copies. Run `pnpm sync`
  first to keep changes made in the Theme Editor.

**2. Incremental pushes.** After each successful compile, the watcher pushes
only the files that changed:

```
shopify theme push -e default --theme <dev-theme-id> --nodelete --json --only <compiled-files>
```

These pushes never delete anything and never push the full theme. They cover
compiled sections, blocks and snippets, plus edits to `config/`, `layout/`,
`locales/`, `templates/` and section group JSON. Pushes are serialised, so
rapid saves queue up instead of running at the same time. The preview and
editor URLs are printed after each push.

Running plain `pnpm watch` compiles without pushing — useful when Shopify CLI
is not available.

## How sections load at runtime

`src/core/index.ts` is the entry point for `tr-global-scripts.min.js`. It runs
on every page and drives the section script loader.

### Initialization sequence

```
DOMContentLoaded
  └─ loadPrioritySections()   ← awaited: high-priority sections fully initialized first
       └─ sectionsScriptLoader()  ← above-fold loaded immediately; below-fold deferred
```

On back/forward navigation the browser may restore the page from bfcache —
`DOMContentLoaded` does not fire in that case. `core/index.ts` listens for
`pageshow { persisted: true }` and re-runs the loader. Sections already loaded
are silently deduped by `loadedScripts`.

### Normal section loading (`sectionsScriptLoader`)

Each compiled section contains a
`<script class="json-section-asset" type="application/json">` tag with the URL
of its script bundle. The loader reads these tags, checks visibility, and
decides how to load each script:

| Position | Strategy |
|---|---|
| Above fold (in viewport at load time) | Loaded immediately in parallel |
| Below fold | `requestIdleCallback` (3 s timeout fallback) + IntersectionObserver as an accelerator |

The idle + observer dual strategy means below-fold scripts are pre-fetched
during idle time even if the user never scrolls, while the observer fires an
immediate load if the user scrolls to the section before idle fires. The
`inFlightScripts` map deduplicates concurrent load attempts so only one
`<script>` tag is ever injected per URL.

### High-priority sections (`js-hp-section`)

Some sections must be fully initialized **before** any visible section runs —
for example, the cart drawer must be ready before a product card's "Add to
cart" handler fires, even though the drawer is hidden off-screen and would
never be in the viewport.

Mark a section as high-priority by adding `js-hp-section` to the schema
`"class"` field:

```json
{
  "name": "Cart drawer",
  "class": "js-cart-drawer-section js-hp-section",
  "tag": "aside"
}
```

`loadPrioritySections()` runs first and awaits all high-priority scripts before
`sectionsScriptLoader` begins. This guarantees priority sections are mounted
and their event listeners are in place before any above-fold section script
executes.

**Use `js-hp-section` when:**

- The section is always present on every page (e.g. cart drawer, notification bar)
- Other sections depend on events or DOM state it sets up
- It must respond to user interaction that can happen before the page finishes loading

**Do not use `js-hp-section` for sections that are:**

- Optional or page-specific
- Self-contained (no cross-section dependencies)
- Below the fold with no immediate interaction requirement

The cart, cart drawer, quick shop drawer and the drawers and modals sections
use this class: each hosts an overlay or cart handler that other sections
trigger. Adding it to a section that does not need it increases the blocking
initialization time.

## CI

GitHub Actions runs on every pull request to `main`:

1. `pnpm build`, including runtime packages from the frozen-lockfile install.
2. `pnpm check:build`: fails on modified, deleted or untracked generated files
   in `assets/`, `sections/`, `blocks/`, `snippets/`, `devops/dist/`, generated
   `src/**/style.ts` files and the block SCSS aggregator. Ignored reports and
   source maps are excluded. CI reports missing output; it never commits it.
3. `pnpm schema-diff <PR-base-SHA>`: fails on schema changes that can
   invalidate saved merchant settings. Behavior and cosmetic changes are
   informational. Checkout includes history so the baseline is available; an
   unavailable baseline fails instead of treating every schema as new.
4. `pnpm test`: lint, format check, type check, unit tests, Theme Check,
   design-token, conventions and theme-graph checks.

A second workflow (`docs.yml`) builds the documentation site on pull requests
that touch `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `docs/` or `site/`,
and deploys it to GitHub Pages from `main`. The build fails on a broken link
between docs.

Before committing, stop the watcher, run `pnpm build`,
`pnpm schema-diff <target-branch-ref>` and `pnpm test`, then review and stage
the generated output alongside its source. Run `pnpm check:build` after staging
to check for omitted output. Unlike `check:compiled` (which rejects staged dev
bundles), `check:build` checks the working tree against the index.

Schema comparison covers section and block schemas, not global theme settings
or migration execution. Intentional breaking changes require a reviewed
migration decision; there is no automatic bypass in CI.
