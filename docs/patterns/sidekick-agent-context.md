# Sidekick agent context

Shopify's [agentic workflows](https://shopify.dev/docs/storefronts/themes/agentic-workflows)
ship two theme-root Markdown files with the theme: Sidekick in Canvas reads
them before it changes the store. This repository's root *is* the theme root,
so the development instructions and the Sidekick instructions are separate
files.

**When to use:** Any change that alters what Sidekick (or an app) can build
on — connector capabilities, a public block's `{% doc %}`, a Design Token, a
locale rule — and every time you pull a theme Sidekick has worked on.

| File | Reader | Shipped to Shopify | Content |
|---|---|---|---|
| `AGENTS.md` | Sidekick (and any agent on a pulled theme) | Yes | How to build on the **compiled** theme: Standard Events/Actions as the only interface, Builder section and private blocks, tokens, `{% stylesheet %}`/`{% javascript %}`, translations |
| `DESIGN.md` | Sidekick (may rewrite it) | Yes | Design intent by token name: palette roles, type, buttons, spacing, components, motion |
| `AGENTS.override.md` | Codex (reads it instead of `AGENTS.md`) and Claude Code (through `CLAUDE.md`) | No (`.shopifyignore`) | Development workflow — the one shared copy |
| `CLAUDE.md` | Claude Code | No (`.shopifyignore`) | `@AGENTS.override.md` plus Claude-only notes |

## Rules

- **`AGENTS.md` describes the compiled theme only.** Sidekick has no `src/`,
  build, pnpm or terminal. `check:conventions` rule `sidekick-context` fails
  on `pnpm`, `gulp`, `src/`, `.scss`, `CLAUDE.md` or `AGENTS.override.md` in
  it, and on either file exceeding Shopify's 50 KB limit.
- **Rules with reasons, not tutorials.** Shopify's guidance: agents already
  know Liquid; spend the space on what is specific to this theme and why.
- **Update `AGENTS.md` in the same change** that alters a connector
  capability (its Commerce interactions table), the Builder section's accepted
  blocks, a token in `[layout]/inline-styles`, or locale conventions.
- **`DESIGN.md` names tokens, never raw values.** It is the merchant's design
  contract; Sidekick updates it on stylistic requests.

## Round-trip with Sidekick

1. Sidekick's edits (new sections, `DESIGN.md` changes) exist only on the
   remote theme. `pnpm dev` pushes every local file and **deletes remote-only
   files**, so run `pnpm sync` first (it pulls `DESIGN.md` and the JSON
   templates), or start with `pnpm dev --nodelete`.
2. Pull a Sidekick-created section with
   `shopify theme pull --only sections/<name>.liquid`, then port it into
   `src/` through `pnpm new section <name>` so the build owns it. A compiled
   file with no `src/` source is overwritten or deleted by the next build/push.
3. Check what Sidekick wrote against the rules above — it is
   non-deterministic and may not follow `AGENTS.md` exactly.

**Canonical example:** `AGENTS.md` and `DESIGN.md` at the repository root.
