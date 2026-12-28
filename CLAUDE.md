@AGENTS.override.md

## Claude Code notes

- Workflow commands are slash commands in `.claude/commands/` (`/update-intelligence`,
  `/chrome-preview`, `/get-design-context`, `/enforce-cs`, `/a11y-check`,
  `/doc-section`).
- `.claude/settings.json` denies reads of `examples/` and enables the
  repository MCP servers from `.mcp.json`. If their tools are missing, run
  `pnpm build:devops` and restart Claude Code.
- The Figma and Shopify AI Toolkit plugins are enabled in `.claude/settings.json`;
  Codex uses its own installed Figma integration and the `shopify-dev-mcp`
  server from `.codex/config.toml`.
