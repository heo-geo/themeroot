# AI workflow

Themeroot is built to be worked on by coding agents as well as people. Claude
Code and Codex are both supported, share one instruction file, and get the
repository's own tooling as MCP tools.

## Getting started

Agents start from one shared instruction file,
[AGENTS.override.md](../AGENTS.override.md) (Codex reads it directly;
`CLAUDE.md` imports it). It holds the repository map, the golden path for a
feature and the rules the build enforces, and links to:

- [project-intelligence.md](project-intelligence.md) — the index to the
  project's living knowledge: quick reference, the decision log, anti-patterns
  and known issues in `docs/intelligence/`, and one pattern file per topic in
  `docs/patterns/`
- [feature-guide.md](feature-guide.md) — step-by-step guide for building
  sections, blocks and custom elements

The theme-root `AGENTS.md` and `DESIGN.md` are not development instructions:
Shopify ships them with the theme for Sidekick
([sidekick-agent-context.md](patterns/sidekick-agent-context.md)).

## Workflow commands

| Command | What it does |
|---|---|
| `/get-design-context <figma-url>` | Fetches a Figma node via the MCP server and offers to map it to Theme Settings Design Tokens or implement the UI as Liquid/SCSS/TS |
| `/update-intelligence` | Analyzes recent changes and updates `docs/project-intelligence.md`, `docs/intelligence/` and `docs/patterns/` with new patterns, decisions and anti-patterns |
| `/enforce-cs` | Reviews selected code against [code-style.md](code-style.md) and the project's anti-pattern list; offers to apply fixes |
| `/a11y-check` | Audits selected code against the accessibility patterns in [a11y/](a11y/README.md) |
| `/doc-section` | Generates markdown documentation for a Shopify section `.liquid` file |
| `/chrome-preview` | Opens a dedicated debugging Chrome on the theme preview for the `chrome-devtools` MCP |

Claude Code runs them as slash commands (`.claude/commands/`); Codex runs the
same workflows as skills: `$update-intelligence`, `$enforce-cs`, …
(`.agents/skills/`). A change to one tool's surface is made for the other in
the same change; `pnpm check:conventions` (`ai-parity`) checks it.

## Themeroot MCP server

`.mcp.json` and `.codex/config.toml` register `themeroot`
(`devops/mcp/server.ts`), which gives agents this repository's own tooling as
MCP tools: the theme graph (`theme_overview`, `theme_lookup`), `theme_doctor`,
`check_conventions`, `schema_fragments`, `expanded_schema`, `scaffold`,
`schema_diff` and `verify_pages`. It runs locally with `node` and needs no
credentials. After changing anything in `devops/`, run `pnpm build:devops`
(every `pnpm` script does) and restart the AI client.

## Shopify Dev MCP

The repository registers Shopify's official Dev MCP server for both Claude Code
and Codex. It gives agents current Shopify developer documentation, API schema
context and Liquid validation without requiring Shopify authentication.

The first session that starts the server downloads the pinned
`@shopify/dev-mcp` version through `npx`; bump it in `.mcp.json` and
`.codex/config.toml` together. Restart the AI client after cloning the
repository or changing its MCP configuration so the server can connect.

Example requests:

- "Use Shopify Dev MCP to check the current Liquid API for
  `product_option_value`."
- "Validate this Liquid change with Shopify Dev MCP, then run the repository's
  local theme checks."

MCP validation complements `pnpm theme-check`; it does not replace the local
release checks or grant access to a Shopify store.

## Figma

The project uses the Figma MCP server (`plugin:figma`) for design-to-code
workflows. Authentication is handled by the MCP server — no token is stored or
passed in code.

1. Select a frame in Figma → right-click → **Copy link to selection**
2. Run `/get-design-context <paste-url>`
3. Choose: map to Design Tokens, implement UI, or both

See [design.md](design.md) for where design values live.

## Browser checks

`pnpm verify [/path …]` (or the `verify_pages` MCP tool) opens dev-theme pages
in headless Chromium at 375, 768 and 1440 px and fails on JavaScript errors,
missing theme assets, horizontal scrolling and serious axe violations. It writes
screenshots and `report.json` to `.verify/`. For interactive checks, run
`/chrome-preview` and drive the page with the `chrome-devtools` MCP — it opens
a dedicated debugging profile, never your everyday one.

## Self-learning workflow

After shipping a feature or making an architectural change:

1. Run `/update-intelligence`
2. Review the proposed changes to `docs/project-intelligence.md`,
   `docs/intelligence/` and `docs/patterns/`
3. Commit the updated docs alongside the feature

This keeps the knowledge accurate so future sessions start with full context —
no need to re-explain decisions that have already been made.
