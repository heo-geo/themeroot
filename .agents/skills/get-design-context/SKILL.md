---
name: get-design-context
description: Fetch a Figma node through the installed Figma integration and translate it into this Shopify theme's Liquid, SCSS, TypeScript and Design Token conventions. Use when given a Figma frame URL, when mapping a design to Design Tokens, implementing UI from Figma, or verifying the Figma connection.
---

# Get Figma Design Context

Use the installed Figma plugin or its exposed MCP tools. Authentication belongs
to the integration; never read, request, or embed a Figma personal token.

## Resolve the target

Check, in order:

1. A Figma URL in the user's request.
2. A Figma URL supplied with the explicit skill invocation.

For node URLs, extract the file key and convert the `node-id` value from hyphen
notation to Figma's colon notation when the tool requires it.

If no node URL was provided, verify the integration, point to `docs/design.md`
for where design values live, and ask the user for a node URL.

## Fetch context

Request design context for Liquid, TypeScript, SCSS, React, and Shopify. Treat
generated React or Tailwind as reference output only. Translate it into this
repository's architecture and never introduce Tailwind or raw values from it.

## Choose the action

Use an action already stated by the user. Otherwise ask whether to:

- Map to Design Tokens
- Implement UI
- Do both, tokens first

Read `docs/design.md` first: it says where each kind of value lives.

## Map to Design Tokens

Collect colors, typography, spacing and border radii, and match each to an
existing Theme Settings token (`config/settings_schema.json`, emitted by
`src/snippets/[layout]/inline-styles/snippet.liquid`, Sass aliases in
`src/scss/abstracts/`). A store-specific look goes into a Theme style in
`config/settings_data.json`, not into schema defaults. Add a new token only for
a value the merchant should control, following `docs/design.md`, then run
`pnpm check:tokens`. Report each Figma value, its token and where it was set.

## Implement UI

Before writing code, read:

- `docs/project-intelligence.md`
- `docs/feature-guide.md`
- The relevant pattern files under `docs/a11y/`

Choose the section, block, snippet or custom-element boundary, scaffold it with
`pnpm new …` (or the `scaffold` MCP tool) and never hand-create the files.
Build settings from `src/schema-fragments/` and consume tokens through `var()`
or the Sass aliases rather than hardcoded values.

Finish with `pnpm verify` and `pnpm build && pnpm test`, then summarize the
Figma node, files changed, tokens reused or added, and any design ambiguity.
