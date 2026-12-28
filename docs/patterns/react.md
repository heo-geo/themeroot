# React (Preact) islands

React code compiles against `preact/compat` (see the Decision Log). Use it
only where state is rich; everything else is a plain custom element
([docs/custom-elements.md](../custom-elements.md)).

## Island via custom element (`createReactLoader`)

Defines a custom element that mounts an app from inline JSON and unmounts on
`disconnectedCallback`. Call it at **module top level**, before `sectionInit`
(ESLint enforces). Parse Liquid JSON with `z.looseObject()`.

**Canonical:** predictive search in [`src/sections/header/index.ts`](../../src/sections/header/index.ts),
the card form in [`src/core/custom-elements/product-card-form/index.ts`](../../src/core/custom-elements/product-card-form/index.ts).
Scaffold with `pnpm new section <name> --react`.

```ts
createReactLoader({
  tagName: 'react-my-feature',
  App,
  dataSelector: 'js-my-feature-data',
  dataParser: (data) => MyFeatureDataSchema.safeParse(data),
})
sectionInit('js-my-feature-section', { onInit: (section) => … })
```

```liquid
<react-my-feature>
  <script class="js-my-feature-data" type="application/json">{{ product | json }}</script>
</react-my-feature>
```

## Direct mount (state survives section reloads)

Use `createRoot` when the app's state must outlive `section:load` (the cart
drawer and the cart page). Always unmount in cleanup.

**Canonical:** [`src/sections/cart-drawer/index.tsx`](../../src/sections/cart-drawer/index.tsx),
[`src/sections/cart/index.tsx`](../../src/sections/cart/index.tsx)

```ts
const root = createRoot(mount)
root.render(<App />)
return () => root.unmount()
```

## Adopted server node

A React view shows Liquid-rendered markup (theme blocks, upsell cards) by
moving the server node into its tree while mounted and back home on unmount.
Custom elements inside keep working because the node is moved, not cloned.
Don't use it for data the app can render itself.

**Canonical:** [`src/core/cart/app/components/AdoptedNode.tsx`](../../src/core/cart/app/components/AdoptedNode.tsx)
(cart page threshold blocks); variants `CartEmpty.tsx` and `CartUpsellSlot.tsx`.

```tsx
useEffect(() => {
  const target = slot.current
  const home = node?.parentElement
  if (!node || !target || !home) return
  target.appendChild(node)
  node.hidden = false
  return () => {
    node.hidden = true
    home.appendChild(node)
  }
}, [node])
```
