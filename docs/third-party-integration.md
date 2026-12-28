# Third-party integration

How apps, agents and external scripts work with this theme's commerce layer.
The theme's **only** public interface is Shopify's
[standard storefront events and actions](https://shopify.dev/docs/api/storefront-events-and-actions):
`shopify:*` events to listen to, `window.Shopify.actions` to call. Its custom
elements, `tr:*` events and `window.theme*` globals are private and change
without notice.

Payload shapes are defined by Shopify, not here — read the
[events](https://shopify.dev/docs/api/storefront-events-and-actions/events)
and [actions](https://shopify.dev/docs/api/storefront-events-and-actions/actions)
references. This page lists what the theme emits and how it behaves.

---

## Events the theme emits

Listen on `document` (all events bubble) and read fields directly from the
event (`event.product`, `event.promise`), not `event.detail`.

| Event | Dispatched on | When | Notes |
|---|---|---|---|
| `shopify:page:view` | `document` | `DOMContentLoaded`, and on bfcache restore | |
| `shopify:product:view` | product card | Card is 50% in view | `context: 'collection'`, `selectedVariant: null` |
| `shopify:product:select` | product form | Variant option changes | `promise` resolves `{ variant }` |
| `shopify:collection:view` | collection section | Section initializes | |
| `shopify:collection:update` | collection section | A filter/sort/page request **starts** | `promise` resolves `{ productsCount }`, rejects when superseded |
| `shopify:search:update` | search section | On load with a query, and when each request starts | `promise` resolves `{ totalCount }` |
| `shopify:cart:view` | cart drawer | Drawer opens | `context: 'dialog'` |
| `shopify:cart:lines-update` | `document` | Before a line add/update/remove the theme makes | `promise` resolves `{ cart, userErrors? }` |
| `shopify:cart:note-update` | `document` | Before a note change | same promise |
| `shopify:cart:attributes-update` | `document` | Before an attributes change | same promise |
| `shopify:cart:discount-update` | `document` | Before a discount-code change | same promise |
| `shopify:cart:error` | `document` | A cart request failed (network, server) | `code` is a Storefront API `CartErrorCode` |

Cart specifics (the theme uses the AJAX cart):

- `cart.id` is `gid://shopify/Cart/<token>`; line `id`s are AJAX line keys
  (`variantId:hash`). Send them back to `updateCart` exactly as received.
- A declined change (sold out, over the maximum) resolves with `userErrors`
  and emits no `cart:error`.
- Changes made through `Shopify.actions.updateCart` are announced by Shopify's
  runtime (`context: 'standard-action'` by default), not again by the theme.

The theme also listens: a `shopify:product:select` your app dispatches inside
the product page's main section (an app block) or a theme product card
updates the product media / `?variant=` or the card's image and price. Cart
events you dispatch for changes your app made itself make the theme refetch
the cart once their promise settles.

---

## Actions

Available after `DOMContentLoaded` on Online Store pages. The theme configures
two of them:

| Action | Theme behavior |
|---|---|
| `openCart()` | Opens the theme's cart drawer |
| `updateCart(payload, options?)` | Applies lines, note, `discountCodes` (the full set) and `attributes` (the full set; missing keys are cleared) through the theme's cart, opens the drawer on add, and resolves `{ cart, userErrors? }` |
| `getCart()` | Shopify's default (read only) |

```js
document.addEventListener('DOMContentLoaded', async () => {
  const { cart, userErrors } = await Shopify.actions.updateCart(
    { lines: [{ merchandiseId: 'gid://shopify/ProductVariant/123', quantity: 1 }] },
    { event: { context: 'product' } }
  )
  if (userErrors?.length) showMessage(userErrors[0].message)
})
```

- Lines to update or remove take the `id` from a cart event or an
  `updateCart` result (AJAX line key) or from `getCart()` (CartLine GID); both
  work.
- To set cart attributes, use `updateCart({ attributes: [{ key, value }] })`,
  and announce your own cart writes with the standard cart events.

---

## Liquid: view events

For app blocks and Sidekick-built sections, `<s-view-event>` and
`window.StandardEvents` (the event classes) are available on every page — see
[docs/patterns/standard-events.md](patterns/standard-events.md#liquid-view-events).

---

## Debugging

`shopify theme dev --standard-events-inspector` (`pnpm dev:inspect`) validates
every payload in the console (`[Shopify Standard Events]`) and lets you call
actions by hand. Production has no validation.

---

## Integrations configured in Theme Settings

### `<tr-klaviyo-form>`

Rendered by `_tr-block-email-signup` when its **Provider** setting is
**Klaviyo** (the footer's newsletter is this block). It posts the email to
Klaviyo's client subscriptions API:

```
POST https://a.klaviyo.com/client/subscriptions?company_id=<public API key>
revision: 2026-10-15
content-type: application/vnd.api+json
```

| Value | Where it is set |
|-------|-----------------|
| Public API key (site ID) | Theme settings > Integrations > Klaviyo (`settings.klaviyo_company_id`) |
| List ID | Email signup block > Klaviyo list ID |
| Custom source | Email signup block > Klaviyo signup source |

- Client-side only: the public key is safe to expose, so **never** enter a
  private API key. No `Authorization` header is sent.
- Success is an empty `202`; the element does not parse the response body.
- Validation, messages and consent use the same `data-*` contract as
  `<tr-shopify-form>` (shared helpers in `src/core/utils/forms/form-validation.ts`).
- When either ID is blank the form is not rendered on the storefront; the
  theme editor shows a setup hint instead.
- To bump the API revision, update `KLAVIYO_REVISION` in
  `src/core/custom-elements/klaviyo-form/index.ts`.
