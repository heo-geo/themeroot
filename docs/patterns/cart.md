# Cart API

The cart module (`src/core/cart/`) is the single source of truth for cart
state across the theme. It wraps the Shopify AJAX Cart API, keeps a shared
cache in TanStack Query, and announces every mutation on the internal
`tr:cart:mutation` bus so all sections stay in sync regardless of how bundles
are split.

It never dispatches Shopify's standard `shopify:cart:*` events itself: the
standard events connector (`src/core/shopify-standard/connector/`) listens to
the bus and announces them to apps — see
[standard-events.md](standard-events.md).

---

## Architecture

```
src/core/cart/api/
├── types/          Zod schemas + inferred TS types (Cart, CartItem, CartApiError)
├── api.ts          Raw fetch wrappers for Shopify AJAX endpoints
├── queries.ts      Read cart state, subscribe to changes
└── mutations.ts    Write cart state; announce each mutation on tr:cart:mutation
```

The TanStack `QueryClient` is shared with search and quick shop from
`src/core/query/client.ts`.

The bus types and helpers (`onCartMutation`, `CartMutationDetail`) live in
`src/core/utils/events/themeEvents.ts` and are re-exported from the barrel.

**Two ways to react to cart changes:**

| Approach              | API               | When to use                                                                |
| --------------------- | ----------------- | -------------------------------------------------------------------------- |
| TanStack subscription | `subscribeToCart` | State: vanilla TS sections and React components                            |
| Bus listener          | `onCartMutation`  | Side effects (open the drawer on add, show a spinner while a request runs) |

`subscribeToCart` already syncs from the bus, so it works in development
(one `QueryClient` per bundle) and production (one shared instance) alike. See
[Dev vs Production](#dev-vs-production-bundling).

```typescript
import {
  addToCart,
  changeItemQuantity,
  removeItem,
  clearCart,
  updateCart,
  invalidateCart,
  fetchCart,
  subscribeToCart,
  onCartMutation,
  CartApiError,
} from '../../core/cart/api'
import type {
  Cart,
  CartMutationDetail,
  UpdateCartInput,
} from '../../core/cart/api'
```

---

## State Flow

```
Caller          mutations.ts                  api.ts (fetch)      TanStack cache
  │                  │                              │                   │
  ├─ addToCart() ───►│                              │                   │
  │                  ├─ request starts ────────────►│                   │
  │                  ├─ emit tr:cart:mutation { kind, action, result } ─► document
  │                  │      (connector → shopify:cart:lines-update with a pending promise)
  │                  │◄── Cart ─────────────────────┤                   │
  │                  ├─ setQueryData() ───────────────────────────────►│
  │◄── Cart ─────────┤                         result resolves; observers notified
```

Every mutation:

1. Starts the AJAX request (`/cart/add.js`, `/cart/change.js`, …)
2. Emits `tr:cart:mutation` on `document` with a pending `result: Promise<Cart>`
3. Writes the new cart into the TanStack cache when the request succeeds

Mutations are **serialised** — rapid concurrent calls are queued, not raced.

---

## Reading Cart State

### One-shot fetch

Reads from cache if data is fresh (stale time: 30 s), otherwise fetches.

```typescript
const cart = await fetchCart()
console.log(cart.item_count, cart.total_price)
```

### Subscribe (`subscribeToCart`)

The callback fires immediately with the cached value (if any), then on every
mutation, resync or invalidation. **Always unsubscribe in section cleanup.**

```typescript
const unsubscribe = subscribeToCart((cart, isLoading) => {
  if (isLoading) return
  countEl.textContent = String(cart?.item_count ?? 0)
})

return () => unsubscribe()
```

`isLoading` is `true` only on the very first fetch before any data is cached.

### React to a mutation (`onCartMutation`)

Fires before the request with a `CartMutationDetail`:

| Field     | Values                                                                                                                                                                 |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kind`    | `'lines'` (with `action: 'add' \| 'update' \| 'remove'` and `lines`), `'note'`, `'attributes'`, `'discount'`, `'sync'` (a resync after a change the theme didn't make) |
| `context` | `'product' \| 'cart' \| 'dialog'` (lines, note, attributes)                                                                                                            |
| `source`  | `'theme'`, `'standard-action'` (a `Shopify.actions.updateCart` call), `'external'` (resync)                                                                            |
| `result`  | `Promise<Cart>` — resolves with the new cart, rejects with the request error                                                                                           |

```typescript
const off = onCartMutation((mutation) => {
  if (mutation.kind !== 'lines' || mutation.action !== 'add') return
  void mutation.result.then(() => openDrawer()).catch(() => undefined)
})

return () => off()
```

Always handle `result` rejections (`.catch`) — several listeners share it.

---

## Mutations

All mutations return a `Promise<Cart>` with the full updated cart and take an
optional trailing `CartMutationOptions`:
`{ context?: 'product' | 'cart' | 'dialog', source?: 'theme' | 'standard-action' | 'external' }`.
Leave `source` alone outside the connector.

```typescript
await addToCart(variantId) // one unit
await addToCart(variantId, 3) // quantity
await addToCart(variantId, 1, { 'Gift message': 'Happy birthday!' }) // properties
await addToCart(variantId, 1, undefined, { context: 'dialog' }) // from a quick-shop dialog

await changeItemQuantity(item.key, 2) // quantity 0 is announced as a remove
await removeItem(item.key)
await clearCart() // announced as a remove of every cached line
```

### Batch update quantities, note, attributes and discount

`updateCart` wraps `/cart/update.js`; include only what you want to change.
It emits one bus event per field present (`lines`/`update`, `note`,
`attributes`, `discount`), all sharing the same `result`.

```typescript
await updateCart({
  updates: { [item.key]: 2, [otherItem.key]: 0 },
  note: 'Please gift wrap',
  attributes: { 'Gift wrap': 'Yes' },
  discount: 'SAVE10,WELCOME', // comma-separated; '' removes all
})
```

### Invalidate (`invalidateCart`)

Marks the cache stale and refetches. The connector already resyncs after cart
changes announced by apps; call this only when the cart may have changed
without any event (for example after a navigation that bypassed the theme).

---

## Error Handling

Mutations re-throw, so handle errors at the call site; the connector turns
the same failure into the standard event result (a 422 becomes `userErrors`,
other failures a `shopify:cart:error`).

When Shopify returns a non-2xx response, a `CartApiError` is thrown with:

- `err.status` — HTTP status code (e.g. `422` for sold out or over the maximum)
- `err.shopifyMessage` — Shopify's human-readable message

```typescript
try {
  await addToCart(variantId)
} catch (err) {
  errorEl.textContent =
    err instanceof CartApiError && err.status === 422
      ? err.shopifyMessage
      : 'Something went wrong. Please try again.'
}
```

---

## Dev vs Production Bundling

**Production:** sections share one chunk containing this module → one
`QueryClient`.

**Development (watch mode):** no code splitting → each section bundle has its
own `QueryClient` and its own copy of this module.

That is why the bus is a DOM event on `document`, and why `subscribeToCart`
syncs its cache from `tr:cart:mutation` results: both work across bundle
boundaries. React components use `subscribeToCart` for state and
`onCartMutation` only for side effects.

---

## Public API Reference

| Function                                                 | Returns         | Bus event                            |
| -------------------------------------------------------- | --------------- | ------------------------------------ |
| `addToCart(variantId, quantity?, properties?, options?)` | `Promise<Cart>` | `lines` / `add`                      |
| `changeItemQuantity(id, quantity, options?)`             | `Promise<Cart>` | `lines` / `update` (`remove` when 0) |
| `removeItem(id, options?)`                               | `Promise<Cart>` | `lines` / `remove`                   |
| `clearCart(options?)`                                    | `Promise<Cart>` | `lines` / `remove` (cached lines)    |
| `updateCart(input, options?)`                            | `Promise<Cart>` | one per field present                |
| `invalidateCart()`                                       | `Promise<void>` | —                                    |
| `fetchCart()`                                            | `Promise<Cart>` | — (30 s stale time)                  |
| `subscribeToCart(callback)`                              | unsubscribe     | —                                    |
| `onCartMutation(handler)`                                | unsubscribe     | —                                    |
