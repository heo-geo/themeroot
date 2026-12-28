# Design

## Figma

Authentication is managed by the **Figma MCP server** (`plugin:figma`) — no
token needed here.

1. In Figma, select a frame or component → right-click → **Copy link to
   selection** (`https://www.figma.com/design/<file-id>/...?node-id=123-456&m=dev`).
2. Run `/get-design-context <url>` (Codex: `$get-design-context <url>`). It
   fetches the node and offers **Map to Design Tokens**, **Implement UI** or
   **Both** (tokens first).
3. Run it with no URL to check the connection.

## Where design values live

A themeable value is a **Design Token**: a Theme Setting the merchant can
change, never a constant in SCSS. Theme Settings defaults stay neutral; the
look (Paper) lives in a Theme style in `config/settings_data.json`.

| Value | Where it lives |
|---|---|
| Colors, fonts, type scale, button presentation, radii, layout widths | A setting in `config/settings_schema.json` → emitted once as a `:root` custom property by `src/snippets/[layout]/inline-styles/snippet.liquid` → a Sass alias in `src/scss/abstracts/_theme-colors.scss` (colors) or `_settings.scss` (everything else) |
| A store's look (the values a Figma file specifies) | The Theme style presets in `config/settings_data.json` |
| Typography mixins (heading and body scales) | `src/scss/mixins/_typography.scss` |
| Fixed spacing scale | `src/scss/abstracts/_spacing.scss` |
| Per-block overrides | Opt-in settings behind "Use custom colors" / custom sizing ([pattern](patterns/block-settings.md#opt-in-overrides)) |

Map a Figma value to an existing token first. Add a new token only when the
design needs a value the merchant should control: add the setting, emit it in
`inline-styles`, add the Sass alias, then run `pnpm check:tokens` (it fails on
a token nothing consumes). Record the token in the theme-root `AGENTS.md` and
`DESIGN.md` in the same change. `page.styleguide` shows every token.

Never hardcode a hex value or pixel size that a token already covers.
