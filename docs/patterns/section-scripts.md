# Section scripts

How a section's script starts, listens and cleans up. Step-by-step:
[feature-guide.md](../feature-guide.md#step-3-pure-dom-section-no-react).

## `sectionInit` + scoped event namespace

`sectionInit(sectionClass, { onInit })` runs `onInit` for every matching
section, again after each Theme Editor `section:load`, and calls the returned
cleanup on `section:unload`. Register every listener through
`makeEventNamespace()` and call `ns.destroy()` in that cleanup.

**Canonical:** [`src/sections/cart-drawer/index.tsx`](../../src/sections/cart-drawer/index.tsx);
scaffold with `pnpm new section <name> --js`.

```ts
sectionInit('js-my-feature-section', {
  onInit: (section) => {
    const ns = makeEventNamespace()
    ns.addEventListener(document, 'keydown', onKeydown)
    ns.addDelegatedEventListener(section, '.js-btn', 'click', (el, e) => { … })
    return () => ns.destroy()
  },
})
```

## Shared state lives on the DOM

Each section compiles to its own bundle, so a module-level variable is private
to that bundle (and the global scripts have their own copy too). Coordinate
across sections with events on `document` and state on DOM attributes —
`freezeBody`/`isBodyFrozen` in `src/core/utils/body-freeze/index.ts` keep the
scroll-lock count on `<body>`.

## Cancelable acknowledge-or-retry event

A custom element in the global bundle can fire before a lazily loaded section
has attached its listener. It dispatches a **cancelable** event; the consumer
calls `preventDefault()` to acknowledge, and the element retries (bounded)
while nobody has.

**Canonical:** [`src/core/custom-elements/pagination/index.ts`](../../src/core/custom-elements/pagination/index.ts)
→ [`src/sections/collection-main/index.ts`](../../src/sections/collection-main/index.ts)

```ts
// producer
const consumed = !this.dispatchEvent(
  new CustomEvent(themeConfig.paginationEvents.navigate, {
    bubbles: true, cancelable: true, detail: { url, append },
  })
)
if (!consumed) scheduleRetry()

// consumer — must call preventDefault() or the element keeps retrying
ns.addEventListener(section, themeConfig.paginationEvents.navigate, (event) => {
  event.preventDefault()
  void apply(url, { append, replace: append })
})
```
