---
name: chrome-preview
description: Launch or reuse a debug-enabled Chrome session and verify the current Shopify theme preview with browser automation. Use when previewing, visually checking, debugging, taking screenshots, inspecting console output, or interacting with the locally served Shopify storefront.
---

# Shopify Chrome Preview

Open the current Shopify preview and verify that browser automation can reach
it. Prefer the in-app Browser plugin when it satisfies the request. Use the
`chrome_devtools` MCP server when console messages, DOM snapshots, emulation,
or script evaluation are required.

## Resolve the preview URL

Read `.shopify-dev-theme` fresh and extract its `previewUrl`. Never hardcode a
preview URL because Shopify can replace the development theme.

If the file is missing or invalid, explain that `pnpm dev` must create it and
stop rather than guessing a storefront URL.

## Use the in-app browser

When the Browser plugin is available and sufficient, navigate to the preview
URL, inspect the rendered page, and take a screenshot when visual verification
helps. Report what is visible and any browser errors relevant to the request.

## Use Chrome DevTools MCP

When DevTools-specific capabilities are needed:

1. Check `http://127.0.0.1:9222/json/version` for an existing debug browser.
2. If the port is closed, request approval to launch the Chrome GUI with:

   ```bash
   PREVIEW_URL=$(node -pe "JSON.parse(require('fs').readFileSync('.shopify-dev-theme')).previewUrl")
   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
     --remote-debugging-port=9222 \
     --user-data-dir="$HOME/.chrome-mcp-profile" \
     "$PREVIEW_URL"
   ```

3. If a storefront password gate appears, tell the user to enter it once in
   the dedicated profile.
4. Use the `chrome_devtools` MCP navigation and screenshot tools to verify the
   connection. Inspect console output or evaluate scripts only when relevant.

MCP servers connect at session start. If the configured tools are unavailable,
ask the user to restart Codex after Chrome is listening on port `9222`.
