# Custom elements

This guide covers how custom elements are used in this Shopify theme. There are two distinct kinds — **widget elements** for reusable UI components, and **React loader elements** for interactive React islands.

---

## Two Kinds of Custom Elements

| Kind | Where defined | Tag names | When to use |
|---|---|---|---|
| Widget element | `src/core/custom-elements/<name>/index.ts` | `tr-slider`, `tr-product-card`, `tr-dropdown-item` | Reusable interactive widget used across multiple sections |
| React loader element | `src/core/utils/react/create-react-loader.tsx` | `react-*` (e.g., `react-my-feature`) | React island embedded in a Liquid section |

---

## Widget Element Pattern

Widget elements extend `HTMLElement` directly. They initialize in `connectedCallback` and clean up in `disconnectedCallback`.

### Canonical example: `tr-dropdown-item`

Source: [`src/core/custom-elements/dropdown-item/index.ts`](../src/core/custom-elements/dropdown-item/index.ts)

```ts
class HtDropdownItem extends HTMLElement {
  private trigger: HTMLButtonElement | null = null
  private handleClick = () => this.toggle()

  connectedCallback(): void {
    this.trigger = this.querySelector<HTMLButtonElement>('.js-accordion-trigger')
    if (!this.trigger) return
    this.trigger.addEventListener('click', this.handleClick)
  }

  disconnectedCallback(): void {
    this.trigger?.removeEventListener('click', this.handleClick)
  }

  private toggle(): void {
    // ... toggle logic
  }
}

export const registerDropdownItem = (): void => {
  if (customElements.get('tr-dropdown-item')) return
  customElements.define('tr-dropdown-item', HtDropdownItem)
}
```

Key rules:
- Always guard with `if (customElements.get(tagName)) return` before `customElements.define` — prevents errors if the element is registered twice
- Store event handler references as class properties (arrow functions bound to `this`) so `removeEventListener` can find the exact same reference in `disconnectedCallback`
- Use `querySelector` with `instanceof` or optional chaining — never `as HTMLElement`
- Content in `connectedCallback` may not be fully rendered yet if the element is upgraded during parse. Use `requestAnimationFrame` if you need to measure layout (see `tr-slider`)

### Another example: `tr-slider`

Source: [`src/core/custom-elements/slider/index.ts`](../src/core/custom-elements/slider/index.ts)

Wraps Swiper.js. Key details:
- `connectedCallback` defers initialization via `requestAnimationFrame` — Swiper needs the DOM to be laid out to measure slides
- `disconnectedCallback` calls `destroySwiper()` which also removes the `tr-slider:select-block` event listener
- Listens for `tr-slider:select-block` custom events dispatched by the parent section's `onBlockSelect` callback (see `src/sections/builder/index.ts`)

### Form enhancer: `tr-product-form`

Source: [`src/core/custom-elements/product-form/index.ts`](../src/core/custom-elements/product-form/index.ts)

Wraps the native `{% form 'product' %}` that `tr-snippet-product-form` renders and works without it. On every option or plan change it re-renders the form's `[data-product-region]` elements (options, price, selling plans, quantity, pickup, selected-variant JSON) from the section named by `data-section-id` for `?option_values=` (Shopify resolves the variant, so it scales past the 250 variants `product.variants` returns), keeps `input[name=id]` current, emits `tr:product:select`, opens the pickup `<dialog>` and adds to cart from the form's `FormData`. Gift card recipient fields are handled by `initRecipient()` in `src/core/features/product-form/recipient.ts`. All listeners share one `AbortController`, aborted in `disconnectedCallback`.

### Cart follower: `tr-cart-threshold`

Source: [`src/core/custom-elements/cart-threshold/index.ts`](../src/core/custom-elements/cart-threshold/index.ts)

Rendered by the cart drawer's Spend threshold block. It reads its tier blocks (`[data-threshold-tier]`: `data-amount` plus `<template data-tier-before|goal|after>`) on connect, follows the cart through `subscribeToCart`, and fills the bar (`--threshold-progress`), marker positions (`--tier-position`, `data-reached`) and the two message lines. The state is computed by `thresholdState()` in `src/core/features/cart-threshold/state.ts` (tested). Amounts are converted with `Shopify.currency.rate`. The message sits in a `role="status"` region and is only rewritten when it changes.

Gift products: a Tier with `data-gift-variant` gets that variant added (property `_tr_gift: <tier block id>`) once reached and removed when lost; gift lines are left out of the total (`qualifyingTotal()`), and `giftActions()` in `src/core/features/cart-threshold/gift.ts` (tested) picks one add, remove or trim-to-1 per cart update. Its mutations pass `silent: true`, so the cart drawer doesn't open for them. A gift the shopper removes is remembered in `sessionStorage` (per cart token) until its tier is lost; a failed add isn't retried on that page.

### Countdown: `tr-countdown`

Source: [`src/core/custom-elements/countdown/index.ts`](../src/core/custom-elements/countdown/index.ts)

Rendered by `_tr-block-content-countdown`. Reads `data-end-date`/`data-end-time`, `data-zone` (`store` uses Liquid's `'now' | date: '%z'` from `data-store-offset`, `local`, or an IANA name) and works out the end instant with `src/core/features/countdown/time.ts` (tested, DST-aware for named zones). Ticks once a second on a `setTimeout` lined up to the second, re-ticks on `visibilitychange`, and only writes digits that changed. The digits are `aria-hidden`; a visually hidden line gives the localized end date. At the end it shows the block's message or sets `hidden` (in the Theme Editor it shows a note instead). An invalid date hides it, or shows a notice in the editor. `data-ready` reveals the digits.

### Tab list: `tr-tabs`

Source: [`src/core/custom-elements/tabs/index.ts`](../src/core/custom-elements/tabs/index.ts)

Rendered by the Tabs block (`_tr-block-disclosure-tabs`). Each child Tab block renders a heading (`.js-tab-heading`) and a panel (`.js-tab-panel`, with an id), so without JS the tabs read as stacked sections. On connect the element hides the headings, builds one `role="tab"` button per heading in its empty `role="tablist"`, and wires `aria-selected`, `aria-controls` / `aria-labelledby` and a roving `tabindex` (APG Tabs, automatic activation). Arrow/Home/End handling comes from `tabIndexForKey()` in `keyboard.ts` (tested). A `MutationObserver` on its direct children rebuilds the list when the Theme Editor re-renders a Tab, and `shopify:block:select` from a Tab switches to it. Buttons are created in script, so the block styles them with `[role='tab']`, not a scoped class. Every selection (the first one on build too) dispatches a bubbling `tr-tabs:change` (`TABS_CHANGE_EVENT`) with `{ index, panel }`.

### Tab images: `tr-tab-media`

Source: [`src/core/custom-elements/tab-media/index.ts`](../src/core/custom-elements/tab-media/index.ts)

The Product details section's image area. A Tab block with an image renders it (and its caption) in an inert `<template class="js-tab-media">`, so nothing loads until the tab opens. The element listens for `tr-tabs:change` on its section, clones the open tab's template into its `[data-tab-media-slot]` figure and hides the section's `[data-tab-media-default]` figure; a tab without an image brings the section's image back, and with `data-empty` (no section image) the element hides itself. On connect it reads the already-selected panel, since `<tr-tabs>` comes first in the DOM and may have announced before it existed. The swap fades in with the Web Animations API, skipped under `prefers-reduced-motion`. Without JS the section image shows; with JS, CSS keeps the section image hidden until the element is ready when the first tab has its own image, so it never flashes.

### Sticky buy bar: `tr-sticky-buy-bar`

Source: [`src/core/custom-elements/sticky-buy-bar/index.ts`](../src/core/custom-elements/sticky-buy-bar/index.ts)

Rendered by Product main (**Sticky add to bag on phones and tablets**), `hidden` until needed. It observes the first `[data-product-form]`'s submit button in its section and shows below 1024px once that button has scrolled above the viewport, toggling `html.has-sticky-buy-bar` and `--sticky-buy-bar-height` so the body keeps its last line clear. Its button `requestSubmit()`s the main form, so adding to the bag keeps one code path through `<tr-product-form>` and the connector. It listens for `tr:product:select` on its section and updates the variant title, price and disabled state only for events whose product id matches its `data-product-id` (cards in the section emit too).

### Small example: `tr-copy-button`

Source: [`src/core/custom-elements/copy-button/index.ts`](../src/core/custom-elements/copy-button/index.ts)

Wraps a `<button>`; copies its `data-copy-text` with the Clipboard API and announces "Copied" (or the failure) in its own `[data-copy-status]` live region, cleared after 3 s. Listeners are removed through an `AbortController` in `disconnectedCallback`. Used for the gift card code.

### Registering a new widget element

1. Create `src/core/custom-elements/<name>/index.ts` with the class + `register<Name>` function
2. Add it to `src/core/custom-elements/index.ts`:

```ts
import { registerMyWidget } from './my-widget/index'

export const customElementsLoader = (): void => {
  registerSlider()
  registerProductCard()
  registerDropdownItem()
  registerMyWidget()   // add here
}
```

`customElementsLoader` is called from `src/core/index.ts` on `DOMContentLoaded` — all registered elements are available before any section script runs.

---

## React Loader Elements

React islands use `createReactLoader` from `src/core/utils/react/create-react-loader.tsx`. This function defines a custom element that mounts a React app from inline JSON data in the Liquid template.

Source: [`src/core/utils/react/create-react-loader.tsx`](../src/core/utils/react/create-react-loader.tsx)

```ts
createReactLoader({
  tagName: 'react-my-feature',          // custom element tag name
  App,                                    // React component — accepts AppProps<T>
  dataSelector: 'js-my-feature-data',   // class of the <script type="application/json"> child
  dataParser: (data) => MyFeatureDataSchema.safeParse(data),  // Zod validation
})
```

How it works:
- Calls `customElements.define(tagName, ...)` once — idempotent (safe to call multiple times)
- On `connectedCallback`: reads the inline JSON `<script>` child, validates with Zod, mounts the React app
- On `disconnectedCallback`: calls `root.unmount()` automatically

Call this at **module top level**, before `sectionInit`:

```ts
// Correct — module top level
createReactLoader({ tagName: 'react-my-feature', App, ... })
sectionInit('js-my-feature-section', { onInit: () => { ... } })
```

### Liquid side

Embed data inside the custom element tag. Always include a noscript fallback:

```liquid
<react-my-feature>
  <script class="js-my-feature-data" type="application/json">
    {
      "id": {{ product.id }},
      "variants": {{ product.variants | json }}
    }
  </script>
</react-my-feature>

<noscript>
  <form action="{{ routes.cart_add_url }}" method="post">
    <!-- server-rendered form fallback -->
  </form>
</noscript>
```

### When to use `createReactLoader` vs direct `createRoot`

Use `createReactLoader` for almost all React sections. Use direct `createRoot` only when the React app must survive section reloads without unmounting (e.g., the cart drawer, where `CartProvider` state must persist). See [react.md](patterns/react.md) and the Decision Log.

---

## Core Rule: Progressive Enhancement

Custom elements should be wrappers around server-rendered HTML — not the sole source of content.

**Good:** server-rendered content inside the custom element, JS enhances behavior
```html
<tr-product-card>
  <article>
    <a href="{{ product.url }}">
      <img src="{{ product.featured_image | image_url }}" alt="{{ product.title }}">
    </a>
    <h2>{{ product.title }}</h2>
    <p>{{ product.price | money }}</p>
    <button type="button" data-product-id="{{ product.id }}">Add to cart</button>
  </article>
</tr-product-card>
```

**Risky:** all content injected by JS
```html
<tr-product-card product-id="{{ product.id }}"></tr-product-card>
```

The risky version is slow to render, not crawlable without JS, and breaks if the script fails.

### SEO-critical content

Prefer Light DOM for product names, URLs, prices, and descriptions — search engines index Light DOM reliably. Shadow DOM is appropriate for purely behavioral enhancements (carousel controls, quantity steppers, modal behavior) that don't hide indexable content.

---

## Accessibility Checklist

The full ARIA contract for each widget is in [docs/a11y/](a11y/README.md). Every custom element that wraps interactive content must satisfy:

- Use real `<a>` elements for navigation — not `<div onclick>`
- Use real `<button type="button">` elements for actions
- Give product images useful `alt` text (`alt=""` for decorative images)
- Product names, prices, and availability must be visible as real HTML text
- Dismiss/close buttons need `aria-label` if they have no visible text
- Do not make an entire card an `<a>` if it contains nested interactive elements — use a [stretched link](patterns/liquid-markup.md#stretched-link-click-catcher)
- Keep content in markup, not only in attributes or JS templates (`this.innerHTML = …`)
- Keyboard users must reach all interactive controls via `Tab`
- Use `aria-live="polite"` for dynamic content updates (e.g., cart feedback messages)

---

## When to Use Which

| Scenario | Use |
|---|---|
| Reusable widget across sections (slider, accordion, product card) | Widget element in `src/core/custom-elements/` |
| React island embedded in a Liquid section | `createReactLoader` |
| Overlay/drawer that must maintain state across section reloads | `createRoot` directly inside `sectionInit` |
| Section with no interactivity or simple DOM manipulation | `sectionInit` only, no custom element needed |
