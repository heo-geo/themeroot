# Standard Events connector

Shopify's [standard storefront events and actions](https://shopify.dev/docs/api/storefront-events-and-actions)
are the theme's **only public interface**: apps, Sidekick-built sections and
agents use `shopify:*` events and `Shopify.actions`, never theme internals.
`src/core/shopify-standard/connector/` is the one place that speaks that
spec. Everything else in the theme talks over the internal `tr:*` bus
(`src/core/utils/events/themeEvents.ts`).

**When to use:** Any code that announces a product view or selection, a
collection/search/cart view or update, or a cart change — or that must react
to one coming from outside the theme.

```
theme code ──tr:* (themeEvents.ts)──► connector/outbound ──shopify:* (library classes)──► apps, Sidekick listeners
Shopify.actions / foreign shopify:* ──► connector/actions + inbound ──tr:*──► cart drawer, header, product media, card price
```

## Pieces

| File | Role |
|---|---|
| `connector/index.ts` | `initStandardConnector()` — called once from `src/core/index.ts` on `DOMContentLoaded`; wires the rest and emits `shopify:page:view` |
| `connector/emit.ts` | Pure outbound signals sections call directly: `emitProductView`, `emitCartView`, `emitCollectionView`, `emitCollectionUpdate`, `emitSearchUpdate`, `emitPageView` |
| `connector/outbound.ts` | `tr:cart:mutation` → `shopify:cart:lines-update` / `note-update` / `attributes-update` / `discount-update` (+ `cart:error`); `tr:product:select` (origin `theme`) → `shopify:product:select` |
| `connector/inbound.ts` | Foreign `shopify:product:select` → `tr:product:select` (variant resolved from `/products/<handle>.js`); foreign cart events → a `sync` cart mutation once their promise settles |
| `connector/actions.ts` | Configures `Shopify.actions.openCart` (→ cart drawer) and `updateCart` (→ cart mutations with `source: 'standard-action'`, returning `userErrors` for declined changes) |
| `connector/payloads.ts` | Pure AJAX → spec mappings (`toStandardCart`, `toStandardVariant`, `classifyCartFailure`, …), unit-tested in `payloads.test.ts` |
| `connector/standard-events.d.ts` | Vendored types for `@shopify/standard-events` — refresh with `pnpm standard-events:types`, never edit |

The library loads from Shopify's CDN through the import map
(`CDN_IMPORTS` in `devops/external-packages.ts`). The layout head
(`src/snippets/[layout]/head/`) also exposes it as `window.StandardEvents` and
defines `<s-view-event>` for Liquid and classic scripts — see
[Liquid view events](#liquid-view-events) below.

## Rules

- **Theme code never names a `shopify:(page|product|collection|search|cart):*`
  event** — ESLint `no-restricted-syntax` fails outside
  `src/core/shopify-standard/`. Emit `tr:*` (`emitCartMutation`,
  `emitProductSelect`) or call an `emit*` helper.
- **Cart mutations announce before the request.** `run()` in
  `src/core/cart/api/mutations.ts` emits `tr:cart:mutation` with a pending
  `result`; listeners await it. A 422 (declined) resolves the spec promise
  with `userErrors` and emits no `cart:error`; network/5xx failures reject and
  emit one `cart:error` per request.
- **`source: 'standard-action'` is never re-announced** — Shopify's runtime
  already emits events for `updateCart` calls. Inbound also ignores cart events
  with `context: 'standard-action'` or while an action is in flight.
- **Action results are not event payloads.** `getCart()` and the
  `updateCart` handler's return keep the Storefront connection shape
  (`cart.lines.nodes`, `toActionCart` in `actions.ts`); the runtime unwraps
  `nodes` when it announces the events. Returning a plain `lines` array makes
  the runtime's event promise reject. Verified in
  `cdn.shopify.com/storefront/standard-actions.js` — check it, not only the
  docs, when the runtime version changes.
- **Loop safety:** the connector tracks the events it dispatched
  (`dispatchStandardEvent` / `isOwnEvent`), and inbound product selects carry
  `origin: 'standard-event'`, which outbound skips.
- **Collection/search updates dispatch when the request starts** —
  `initResultsGrid`'s `onRequest(url, done)`; the promise resolves with the new
  count after the DOM swap and rejects when superseded.
- **Adding a spec event or field:** check the reference first, refresh the
  types (`pnpm standard-events:types`), add the mapping to `payloads.ts` with a
  test, dispatch it from `outbound.ts`/`emit.ts`, and update the
  Commerce interactions table in the theme-root `AGENTS.md`.

```ts
// Theme code: listen on the internal bus, not shopify:*
ns.addEventListener(section, themeConfig.themeEvents.productSelect, (event) => {
  const detail = readProductSelect(event)
  if (!detail) return
  // detail.variant is the AJAX variant (image, compare-at price), or null
})

const off = onCartMutation((mutation) => {
  void mutation.result.then((cart) => render(cart)).catch(() => undefined)
})
```

## Source of truth for current payloads

The spec changes; don't copy payload shapes from memory or from old code.

- Events: [reference](https://shopify.dev/docs/api/storefront-events-and-actions/events)
  (one page per event, e.g. [cart-lines-update](https://shopify.dev/docs/api/storefront-events-and-actions/events/cart-lines-update),
  [product-select](https://shopify.dev/docs/api/storefront-events-and-actions/events/product-select)),
  [dispatch](https://shopify.dev/docs/api/storefront-events-and-actions/events/dispatch),
  [listen](https://shopify.dev/docs/api/storefront-events-and-actions/events/listen)
- Actions: [reference](https://shopify.dev/docs/api/storefront-events-and-actions/actions)
  ([update-cart](https://shopify.dev/docs/api/storefront-events-and-actions/actions/update-cart)),
  [configure](https://shopify.dev/docs/api/storefront-events-and-actions/actions/configure),
  [call](https://shopify.dev/docs/api/storefront-events-and-actions/actions/call)
- Liquid: [`standard_event_data`](https://shopify.dev/docs/api/liquid/filters/standard_event_data)
- Types: `https://cdn.shopify.com/storefront/standard-events.d.ts` (vendored by
  `pnpm standard-events:types`; the header records the version)
- Shopify Dev MCP: `search_docs_chunks` for "storefront events and actions"
- Live validation: `pnpm dev:inspect` (`shopify theme dev
  --standard-events-inspector`) validates every payload in the console
  (`[Shopify Standard Events]` messages) and lets you call actions by hand.
  `pnpm dev` (push mode) and production have no validation.

**Canonical examples:** `src/core/cart/api/mutations.ts` (emitter),
`src/sections/cart-drawer/index.tsx` (bus listener + `emitCartView`),
`src/sections/collection-main/index.ts` (`emitCollectionUpdate` with `onRequest`).

## Liquid view events

Announce `shopify:product:view`, `shopify:collection:view` and
`shopify:cart:view` from Liquid by wrapping the content in `<s-view-event>`,
with the payload built by the `standard_event_data` filter. No JavaScript per
section.

**When to use:** Markup with no section script — Sidekick-built sections, app
blocks, simple Liquid sections. Theme code that already has a script uses the
connector emitters instead (`emitProductView` in `initProductCard`,
`emitCartView` in the cart drawer), so don't wrap theme product cards or the
cart drawer: they would announce twice.

The element is defined in the layout head (`src/snippets/[layout]/head/`) with
the library's `createViewEventElement()`.

```liquid
<s-view-event
  view-event-trigger="intersect"
  view-event-payload='{{ product | standard_event_data: "view", context: "collection" | escape }}'
>
  …card markup…
</s-view-event>
```

- `view-event-trigger`: `connect` (default — when rendered), `intersect`
  (50% in view), `dialog` (an ancestor `<dialog>` opens), `manual` (call
  `element.dispatchViewEvent()`).
- `standard_event_data` works on `product`, `collection` and `cart`; `"view"`
  is the only event type. `context` for products: `page`, `search`,
  `collection`, `dialog`, `recommendation`; for the cart: `page`, `dialog`;
  ignored for collections. Always pipe through `escape` inside the attribute.
- A large payload can go in a child
  `<script type="application/json" data-view-event-payload>` instead of the
  attribute.

**Reference:** [Dispatching view events](https://shopify.dev/docs/api/storefront-events-and-actions/events/dispatch),
[`standard_event_data`](https://shopify.dev/docs/api/liquid/filters/standard_event_data).

**Canonical example:** the "View events" snippet in the theme-root `AGENTS.md`.
