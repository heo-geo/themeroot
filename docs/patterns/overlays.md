# Overlays (drawers, modals, dialogs)

How full-page overlays open, close, trap focus and hand over to each other.
The z-index scale is in the [Decision Log](../intelligence/decisions.md#styles);
the ARIA contract is [docs/a11y/dialog.md](../a11y/dialog.md).

## Modals and drawers opened by a link

Merchants add pop-ups without code: a Modal block in the footer's **Modals**
section (or a Drawer block in **Drawers**) with an ID, opened by any link to
`#theme-modal-<id>` (or `#theme-drawer-<id>`): a button, a collection tile, a
link in rich text. `src/core/features/hash-overlay` catches those clicks on
`document`, pushes the hash and dispatches `theme-modal:open`, so Back closes
the modal and a URL with the hash opens it on load. The sections live in the
footer group, so one modal serves every page; IDs must be unique.

**Showcase:** `templates/page.sl-modals.json`
(`/pages/library?view=sl-modals`), with the demo modals in
`sections/footer-group.json`.

## Shared dialog engine

When more than one section renders the same dialog markup
(`.js-drawer-dialog[data-drawer-id]` + `theme-drawer:open/close` on
`document`), the open/close/focus-trap/inert engine is a plain function that
takes a root element, not code inside one section's `sectionInit`.

**Canonical:** [`src/core/features/drawer-dialog/index.ts`](../../src/core/features/drawer-dialog/index.ts)

```ts
sectionInit('js-my-section', {
  onInit: (section) => initDrawerDialogs(section), // returns its cleanup
  onBlockSelect: (section, blockId) => handleDrawerBlockSelect(section, blockId),
  onBlockDeselect: (section, blockId) => handleDrawerBlockDeselect(section, blockId),
})
```

Block select/deselect are separate stateless functions: they only toggle DOM
state, so calling them never re-runs the engine's listener setup.

## Focus trap

Pair `createTrap()` (`src/core/utils/focus-trap`, a thin wrapper over
`focus-trap`) with every open/close. Library defaults: Esc deactivates, focus
returns to the opener, outside clicks don't deactivate.

**Canonical:** [`src/sections/cart-drawer/index.tsx`](../../src/sections/cart-drawer/index.tsx)

```ts
// A drawer that owns its close paths (Esc, backdrop, close button)
const trap = createTrap(drawer, {
  escapeDeactivates: false,
  clickOutsideDeactivates: false,
  allowOutsideClick: true, // or the backdrop click never reaches your handler
  initialFocus: () => closeBtn ?? false,
})
// open: trap.activate() — after the element is visible
// every close path: trap.deactivate()
// section cleanup: trap.deactivate({ returnFocus: false }) — the opener may be gone
```

For a native `<dialog>`, deactivate on its `close` event (fires for every
close path).

## Close others first, ignore your own dispatch

Only one overlay is open at a time: dispatch `dispatchCloseAll()`
(`src/core/features/overlay/events.ts`) before opening. A section that listens
for its own open event must ignore the dispatch it just made.

**Canonical:** [`src/sections/cart-drawer/index.tsx`](../../src/sections/cart-drawer/index.tsx)

```ts
let selfDispatching = false
const openDrawer = () => {
  dispatchCloseAll()
  selfDispatching = true
  document.dispatchEvent(new CustomEvent(themeConfig.overlayEvents.cartOpen))
  selfDispatching = false
  // … open
}
ns.addEventListener(document, themeConfig.overlayEvents.cartOpen, () => {
  if (selfDispatching) return
  isOpen() ? closeDrawer() : openDrawer()
})
```

Gate re-open logic on the class that reflects visibility now (`is-open`), not
one removed after a close timeout (`active`), and `clearTimeout` a pending
close timer when reopening.

## Backdrop and seamless handoff

Every backdrop is a `::before` (`z-index: -1`) fading with `opacity` and
`will-change: opacity` — never a transition on the overlay's own `background`,
which Chrome can drop for a frame.

When one overlay opens in place of another (quick shop → cart drawer on add),
skip the backdrop fade for one frame so it doesn't blink. `isBodyFrozen()`
tells a new overlay that another one owns the backdrop: the scroll-lock count
lives on `<body>` attributes because each section is its own bundle.

**Canonical:** `withoutBackdropFade(overlay, change)` in
[`src/core/features/overlay/events.ts`](../../src/core/features/overlay/events.ts);
used by the mobile nav and the locale drawer
([`src/sections/header/locale-drawer.ts`](../../src/sections/header/locale-drawer.ts)).

```ts
const isHandoff = isBodyFrozen() // another overlay covers the page
dispatchCloseAll() // carries { handoff: true }; receivers close immediately
withoutBackdropFade(section, () => section.classList.add('is-open'))
```

```scss
// after the .is-open rule (same specificity)
&.no-fade::before {
  transition: none;
}
```

Use `withoutBackdropFade` rather than a bare `add('no-fade')` +
`requestAnimationFrame(remove)`: it forces a style read so the change commits
while `.no-fade` is on.

## Intent-prefetched product view drawer (quick shop)

One persistent drawer fetches a dedicated alternate product view, cached by
locale root and handle, prefetched on pointer/focus intent.

**Canonical:** [`src/sections/quick-shop-drawer/`](../../src/sections/quick-shop-drawer/)
+ [`src/core/features/quick-shop/events.ts`](../../src/core/features/quick-shop/events.ts)
+ [`templates/product.quick-shop.liquid`](../../templates/product.quick-shop.liquid)

- The alternate template keeps `{% layout none %}` and renders only the drawer
  section; inject that section's inner HTML, not its `shopify-section-*`
  wrapper (nested editor wrappers break Theme Editor re-renders).
- Warm and open through the same TanStack `fetchQuery`. Guard async
  completion against the overlay's open lifecycle, not its later `is-open`
  class.

## Close button

Every overlay closes with the same ringed 44px button. Include the mixin and
add only the overlay's own positioning before it (declarations after an
`@include` with nested rules trigger Sass's mixed-declarations warning).

**Canonical:** [`src/scss/mixins/_buttons.scss`](../../src/scss/mixins/_buttons.scss)
(`close`) → [`src/blocks/overlay/drawer/style.scss`](../../src/blocks/overlay/drawer/style.scss)

```scss
&__close {
  position: sticky;
  top: 0;
  margin-left: auto;

  @include buttons.close;
}
```

Its label is translated: `actions.close`, or a specific key such as
`cart.header.close`.
