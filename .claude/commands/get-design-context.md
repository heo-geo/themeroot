Use the Figma MCP server to fetch design context and act on any Figma URL provided.

Authentication is handled automatically by the MCP server — no token reading required.

## Steps

### 1. Resolve the target Figma URL
Check in this order:
1. The argument passed to `/get-design-context` (e.g. `/get-design-context https://www.figma.com/...`)
2. Any Figma URL in the user's most recent message
3. If neither → **Fallback** below

### 2. Parse the URL
- **fileKey** — segment after `/design/` and before `?` or the next `/`
- **nodeId** — value of the `node-id` query param, replacing `-` with `:`

### 3. Fetch design context via MCP
Call `mcp__plugin_figma_figma__get_design_context` with `fileKey`, `nodeId`,
`clientLanguages: liquid,typescript,scss` and `clientFrameworks: react,shopify`.

It returns React + Tailwind reference code, a screenshot and style metadata.
Treat the code as a reference only: translate it to this project's Liquid /
SCSS / TS and never introduce Tailwind or raw values from it.

### 4. Ask what to do
Unless the user already said, use AskUserQuestion:
- **Map to Design Tokens** — match the node's colors, type, radii and spacing to Theme Settings tokens
- **Implement UI** — build it as a section, block or snippet
- **Both** — tokens first, then the UI

### 5. Execute

Read [docs/design.md](../../docs/design.md) first: it says where each kind of
value lives.

#### A) Map to Design Tokens
- Collect fills (→ hex), text styles, corner radii and padding/gap values from the style metadata
- Match each to an existing token (`config/settings_schema.json`, emitted by
  `src/snippets/[layout]/inline-styles/snippet.liquid`; Sass aliases in
  `src/scss/abstracts/`). A store-specific look goes into a Theme style in
  `config/settings_data.json`, not into schema defaults
- Add a new token only for a value the merchant should control, following the
  steps in `docs/design.md`, then run `pnpm check:tokens`
- Report a table: Figma value → token → where it was set

#### B) Implement UI
- Read `docs/project-intelligence.md` and `docs/feature-guide.md`; pick section / block / snippet / custom element
- Scaffold with `pnpm new …` (or the `scaffold` MCP tool) — never hand-create the files
- Fill in Liquid, BEM SCSS and TS; build settings from `src/schema-fragments/`; consume tokens through `var()` or the Sass aliases
- Finish with `pnpm verify` and `pnpm build && pnpm test`

#### C) Both
Run A, then B using the tokens A mapped or added.

---

## Fallback (no URL provided)
- Call `mcp__plugin_figma_figma__whoami` to confirm the MCP server is connected
- Point the user to `docs/design.md` for where design values live
- Ask for a node URL: `/get-design-context <figma-url>`
