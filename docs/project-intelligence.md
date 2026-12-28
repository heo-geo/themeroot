# Project intelligence

The index to what this project has learned. Read it before starting a feature;
open the linked files only when your task touches them. The workflow and the
rules the build enforces are in [AGENTS.override.md](../AGENTS.override.md).
Update with `update-intelligence` after each significant change.

**Last updated:** 2026-12-24 (public release: the README split into
`architecture.md` and `ai-workflow.md`; the docs website in `site/`; Builder
columns read `--column-flex` from their children.)

## Quick Reference

The domain rules most often missed:

- **Blocks render through `{% content_for 'blocks' %}` only** — once per
  compiled file; a manual `for`/`case` loop drops nested blocks.
- **Design Tokens live in Theme Settings only**, emitted as `:root` custom
  properties by `src/snippets/[layout]/inline-styles/`. Schema defaults stay
  neutral; a look lives in Theme styles in `settings_data.json`
  ([design.md](design.md)).
- **Settings reach CSS as custom properties** on the element's `style=""`;
  recurring groups are schema fragments ([block-settings.md](patterns/block-settings.md)).
- **Each section is its own JS bundle** — share state through DOM attributes
  and `document` events, never module variables.
- **Standard events are the public interface; only the connector speaks them**
  — theme code uses the `tr:*` bus ([standard-events.md](patterns/standard-events.md)).
- **One overlay at a time, one z-index scale** — close others first; page-local
  layers stay local ([overlays.md](patterns/overlays.md)).
- **The theme ships the block library as its content**: a new store needs
  pages with the handles `library` and `faq`.

## Where to look

| File | Read when |
|---|---|
| [intelligence/anti-patterns.md](intelligence/anti-patterns.md) | Before writing code — mistakes already made here, by area |
| [intelligence/known-issues.md](intelligence/known-issues.md) | Working near a listed area, or before `pnpm dev` / a store sync |
| [intelligence/decisions.md](intelligence/decisions.md) | Changing an existing approach — the standing decisions, by area |
| [architecture.md](architecture.md) | How the build, the push and the section loader work; CI |
| [ai-workflow.md](ai-workflow.md) | Agent instructions, workflow commands and the MCP servers |
| [feature-guide.md](feature-guide.md) | Building a new section, block or custom element, step by step |
| [custom-elements.md](custom-elements.md) | Writing or changing a custom element |
| [code-style.md](code-style.md) | TypeScript, React and SCSS conventions in full |
| [design.md](design.md) | Turning a design into tokens and UI |
| [third-party-integration.md](third-party-integration.md) | Apps and scripts talking to the theme |
| [a11y/](a11y/README.md) | Any interactive UI — the ARIA pattern for it |

## Pattern Library

One file per topic in [patterns/](patterns/); each section names a canonical
file in the codebase.

| Topic | Covers |
|---|---|
| [section-scripts.md](patterns/section-scripts.md) | `sectionInit` + `makeEventNamespace`, shared state on the DOM, cancelable acknowledge-or-retry events |
| [block-settings.md](patterns/block-settings.md) | Schema fragments, settings → CSS custom properties, the shape for new blocks, preset scale, opt-in custom sizing/colors/brackets, block select forwarding |
| [liquid-markup.md](patterns/liquid-markup.md) | Block as settings resolver, grouped snippet folders, snippet-scoped styles, stretched link, skip link |
| [styles.md](patterns/styles.md) | Scoped Sass imports and fixed aliases, sticky below the header, skeletons |
| [overlays.md](patterns/overlays.md) | Shared dialog engine, focus trap, close-all and self-dispatch guard, backdrop handoff, quick shop drawer, close button |
| [react.md](patterns/react.md) | `createReactLoader` islands, direct `createRoot` mounts, adopted server nodes |
| [server-rendered-updates.md](patterns/server-rendered-updates.md) | Section Rendering API swaps, keyed list reconciliation, fetched section feed |
| [cart.md](patterns/cart.md) | The cart module: queries, mutations, the `tr:cart:mutation` bus, errors |
| [forms.md](patterns/forms.md) | Progressively enhanced Shopify forms, provider-switched form wrapper |
| [product.md](patterns/product.md) | Global swatch catalog, swatch edges and the sold-out slash, deferred product media |
| [standard-events.md](patterns/standard-events.md) | The Standard Events connector, payload sources, Liquid `<s-view-event>` |
| [sidekick-agent-context.md](patterns/sidekick-agent-context.md) | The Sidekick-facing `AGENTS.md`/`DESIGN.md`, round-tripping Sidekick edits |
