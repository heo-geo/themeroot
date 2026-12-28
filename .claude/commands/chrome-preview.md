Launch (or reuse) a debug-enabled Chrome and open the Shopify theme preview, so the `chrome-devtools` MCP server (registered in `.mcp.json`) can attach to it.

## Step 1 — Check if the debug port is already open

Run:
```bash
curl -s http://127.0.0.1:9222/json/version
```
If this returns JSON, a debug-enabled Chrome is already running — skip to Step 3.

## Step 2 — Launch Chrome

Read the current preview URL from `.shopify-dev-theme` (JSON with a `previewUrl` field — this changes whenever a new dev theme is pushed, so always read it fresh rather than hardcoding it). Then launch Chrome in the background with a dedicated profile, pointed at that URL:

```bash
PREVIEW_URL=$(node -pe "JSON.parse(require('fs').readFileSync('.shopify-dev-theme')).previewUrl")
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --remote-debugging-port=9222 \
  --user-data-dir="$HOME/.chrome-mcp-profile" \
  "$PREVIEW_URL" &
```

Tell the user: if the storefront password gate appears in that window, they need to enter the password once — it persists in the dedicated profile (`~/.chrome-mcp-profile`) for future runs, so this is normally a one-time step.

## Step 3 — Confirm the MCP tools are connected

Check whether `chrome-devtools` MCP tools (e.g. a `navigate_page` / `take_screenshot` tool) are already available in this session.

- **If available**: call the navigate tool to go to the preview URL and take a screenshot to confirm the connection and login both worked. Report what's visible.
- **If not available**: MCP servers only connect at session start. Tell the user to start a new Claude Code session now that Chrome is running on the debug port — the `chrome-devtools` tools will connect automatically.
