# Feature guide

A practical, code-first reference for building sections, blocks, and custom elements in this project. All examples are drawn from the live codebase.

> If patterns described here appear to not match the codebase, update this document and record the change in the Decision Log (`docs/intelligence/decisions.md`).

---

## Mental Model

Source lives in `src/`. The build (Gulp + Rolldown) compiles it to Shopify's required output directories:

```
src/sections/<name>/
  section.liquid     ─► sections/tr-section-<name>.liquid      (inline CSS + section script tag inserted by build)
  style.scss         ─► inlined into the compiled liquid
  index.ts / .tsx    ─► assets/tr-section-<name>-scripts.min.js

src/blocks/<category>/<name>/
  block.liquid        ─► blocks/_tr-block-<category>-<name>.liquid
  style.scss           (optional, compiled once into the scoped block stylesheet)
```

At runtime, each compiled section contains a `<script class="json-section-asset" type="application/json">` tag pointing to its JS bundle. `src/core/index.ts` reads these tags and loads scripts lazily (above-fold = immediate, below-fold = IntersectionObserver + requestIdleCallback).

**Never edit files in `sections/`, `assets/`, `snippets/`, or `blocks/` directly — they are all auto-generated.** Edit the corresponding source under `src/` instead.

---

## File Anatomy

Every section has up to four files in `src/sections/<name>/`:

| File | Required | Purpose |
|---|---|---|
| `section.liquid` | Yes | Shopify template, schema, CSS var construction, SCSS class references via `<% style.X %>` |
| `style.scss` | Optional | SCSS module — BEM classes; build prefixes them to `tr-section-<name>-X` |
| `style.ts` | Never edit | **Auto-generated** by build — exports `style` object mapping BEM names to scoped class strings |
| `index.ts` / `index.tsx` | Optional | TypeScript entry point — calls `sectionInit()` and optionally `createReactLoader()` |

For React sections, add an `app/` subdirectory:

| File | Purpose |
|---|---|
| `app/io.ts` | Zod schemas for data coming from Liquid JSON |
| `app/app.tsx` | Root React component — accepts `AppProps<YourDataType>` |
| `app/ComponentName.tsx` | Additional components as needed |

---

## Step 1: Decide the Feature Type

| Type | When | Entry Point |
|---|---|---|
| **Section** | Top-level Shopify section with its own schema | `src/sections/<name>/section.liquid` + optional `index.ts` |
| **Block** | Child block inside a section (uses `{% content_for 'blocks' %}`) | `src/blocks/<category>/<name>/block.liquid` (compiled to `blocks/_tr-block-<category>-<name>.liquid`) |
| **Core feature** | Reusable logic shared across multiple sections | `src/core/features/<name>/` |
| **Custom element** | Reusable interactive widget used across sections | `src/core/custom-elements/<name>/index.ts` + register in `src/core/custom-elements/index.ts` |

---

## Step 2: Scaffold the Source Files

Never hand-create the files — the generator writes the canonical shape and
registers what needs registering:

```bash
pnpm new section my-feature            # section.liquid + style.scss
pnpm new section my-feature --js       # + index.ts (sectionInit + makeEventNamespace)
pnpm new section my-feature --react    # + index.tsx, app/io.ts, app/app.tsx
pnpm new block content/badge           # block.liquid + style.scss, added to the Builder
pnpm new snippet price-tag             # snippet.liquid ({% doc %} contract) + style.scss
pnpm new snippet [icon]/sparkle        # grouped snippet → tr-snippet-icon-sparkle
pnpm new element countdown-timer       # custom element, added to customElementsLoader()
```

It refuses to overwrite an existing folder, formats its output with Prettier
and prints the remaining manual steps.

```
src/sections/my-feature/
├── section.liquid
├── style.scss
└── index.ts          (or index.tsx for React)
```

### section.liquid skeleton

```liquid
<div class="<% style.Root %>" style="<% fragments.css %>">
  {% content_for 'blocks' %}
</div>

{% schema %}
{
  "name": "My Feature",
  "tag": "section",
  "class": "js-my-feature-section",
  "settings": [
    { "$fragment": "section-padding", "var": "my-feature" }
  ],
  "presets": [{ "name": "My Feature" }]
}
{% endschema %}
```

**Notes:**
- `<% style.Root %>` is a build-time placeholder — replaced with the scoped class name (e.g., `tr-section-my-feature-Root`)
- `{ "$fragment": … }` and `<% fragments.css %>` are expanded at build time — see [Schema Fragments](#schema-fragments) below
- `"class"` in the schema becomes a CSS class on the Shopify `<section>` wrapper — use it as the `sectionClass` argument to `sectionInit`
- For sections that must load before any visible section (e.g., drawers): add `js-hp-section` to `"class"` (see [Script Loading Priority](#step-10-script-loading-priority))

### Schema Fragments

Recurring setting groups live once in `src/schema-fragments/<name>.json`. A
block or section schema includes one by putting a `$fragment` entry in its
top-level `settings`; the build replaces it with the fragment's settings, in
place. Any other key is a parameter:

```json
"settings": [
  { "type": "inline_richtext", "id": "text", "label": "Text" },
  { "type": "header", "content": "Desktop" },
  { "$fragment": "typography", "var": "badge", "size_default": 14 },
  { "$fragment": "padding", "var": "badge", "max": 120 },
  { "type": "header", "content": "Mobile" },
  { "$fragment": "typography", "var": "badge", "breakpoint": "mobile", "size_default": 12 },
  { "$fragment": "padding", "var": "badge", "breakpoint": "mobile", "max": 120 },
  { "$fragment": "border", "var": "badge", "heading": "Outline" },
  { "$fragment": "link" }
]
```

| Fragment | Settings | CSS from `<% fragments.css %>` |
|---|---|---|
| `padding` † | `padding_{top,bottom,left,right}` | `--<var>-pt/-pb/-pl/-pr` |
| `margin` † | `margin_{top,bottom,horizontal}` | `--<var>-mt/-mb/-mh` |
| `typography` † | `font_size`, `line_height`, `alignment` | `--<var>-size`, `--<var>-line-height`, `--<var>-align` |
| `flex-align` † | `align_items`, `justify_content` | `--<var>-align`, `--<var>-justify` |
| `border` | `show_border`, `border_color`, `border_width(_mobile)`, `border_radius(_mobile)` | `--<var>-border-width(-mob)`, `--<var>-radius(-mob)`, `--<var>-border-color` — only while the border is on |
| `visibility` | `show_desktop`, `show_mobile` | `--<var>-display(-mob)`: `none` or the `display` param |
| `section-padding` | `padding_top`, `padding_bottom` (sections) | `--<var>-pt`, `--<var>-pb` |
| `overlay` | `enable_overlay`, `overlay_color`, `overlay_opacity` (`when` = the condition it applies under) | none |
| `link` | `link`, `open_in_new_tab` (shown once a link is set) | none |
| `custom-colors` | `enable_custom_colors` + 6 `custom_*_color` | none — map them to your own properties |

† **Per breakpoint**: one use renders one breakpoint — `"breakpoint": "mobile"`
adds the `_mobile` id suffix and the `-mob` CSS suffix — so it sits under the
block's own Desktop/Mobile headers without reordering the editor.

- Each fragment file lists its params; `null` means required. Unknown or
  missing params, unknown fragments, a bad `breakpoint` and duplicate setting
  ids fail the build with the file name.
- `$settings` inside a fragment resolves to `block.settings` or
  `section.settings`, so `visible_if` works in both. Fragments with a
  `visible_if` param (e.g. mobile settings behind a "Customize mobile layout"
  toggle) omit it when you don't pass one.
- `<% fragments.css %>` (usually in the root `style` attribute) outputs the
  CSS custom properties of every fragment in the schema. Pass `"css": false`
  on a use when the block emits those properties itself (or names them
  differently).
- Setting ids are not parameterized, so swapping a hand-written group for a
  fragment keeps merchants' saved values. After converting, run
  `pnpm build && pnpm schema-diff`: it compares every compiled schema with
  the last commit and fails on anything that can invalidate saved data
  (removed id, type change, narrowed range, changed step, removed option);
  default and `visible_if` changes are listed as behavior changes, labels and
  order as cosmetic. Pass a range/default param to keep a block's existing
  values instead of the fragment's.
- `pnpm check:conventions` warns when a schema declares every setting of a
  fragment by hand.
- Add a fragment when a third schema needs the same group; editing one in
  `pnpm dev` recompiles every block and section that uses it.

### style.scss skeleton

```scss
.Root {
  padding-top: var(--mf-pt, 0px);
  padding-bottom: var(--mf-pb, 0px);

  &__inner {
    display: grid;
  }
}
```

BEM rules:
- Blocks: `.Root`, `.Header`, `.Card`
- Elements: `.Root__inner`, `.Card__image`
- Modifiers: `.Card--featured`
- Write elements and modifiers inside their block as `&__inner` / `&--featured`,
  never as top-level `.Root__inner` rules (`check:conventions` rule `flat-bem`)
- Element and modifier names are kebab-case: `&__arrow-icon`, `&--fade-left`
  (rule `bem-case`); only the block name is PascalCase
- Max 3 nesting levels, the block rule included (`.Root { &__item { &:hover } }`);
  `@media` / `@include` don't count (rule `scss-depth`)
- Use `@use '../../../scss/...'` for shared tokens/mixins

---

## Step 3: Pure DOM Section (no React)

Canonical reference: [`src/sections/builder/index.ts`](../src/sections/builder/index.ts)

```ts
import { sectionInit } from '../../core/sections-manager/section-initializer'
import { makeEventNamespace } from '../../core/utils/events/makeEventNamespace'

sectionInit('js-my-feature-section', {
  onInit: (section) => {
    const ns = makeEventNamespace()

    // Delegated click on a child element
    ns.addDelegatedEventListener(section, '.js-my-btn', 'click', (el, e) => {
      e.preventDefault()
      // handle click
    })

    // Global event (e.g., keydown)
    ns.addEventListener(document, 'keydown', (e) => {
      if (e instanceof KeyboardEvent && e.key === 'Escape') {
        // handle escape
      }
    })

    // Always return a cleanup function
    return () => ns.destroy()
  },

  // Optional: respond to block selection in the Shopify editor
  onBlockSelect: (section, blockId) => {
    const blockEl = section.querySelector(`[data-shopify-editor-block*="${blockId}"]`)
    blockEl?.dispatchEvent(
      new CustomEvent('tr-slider:select-block', { bubbles: true, detail: { blockId } })
    )
  },

  onBlockDeselect: (_section, _blockId) => {
    // usually not needed
  },
})
```

**`sectionInit` contract:**
- First argument: the CSS class string on the section root element (without `.`)
- `onInit(section, sectionId)` — return `() => void` for cleanup, or nothing
- The cleanup runs on `shopify:section:unload` (section removed from editor)
- `onBlockSelect` / `onBlockDeselect` — fire in the Shopify theme editor when a block is selected

---

## Step 4: React-Mounted Section

### 4a. Define the data schema (`app/io.ts`)

```ts
import { z } from 'zod'

export const MyFeatureDataSchema = z.looseObject({
  title: z.string(),
  items: z.array(z.looseObject({
    id: z.number(),
    label: z.string(),
  })),
})

export type MyFeatureData = z.infer<typeof MyFeatureDataSchema>
```

Use `z.looseObject()` (not `z.object()`). Liquid may add extra keys — loose validation avoids breakage on forward-compatible additions.

### 4b. Define the React component (`app/app.tsx`)

```tsx
import type { AppProps } from '../../../core/utils/react/create-react-loader'
import type { MyFeatureData } from './io'

export const App = ({ data }: AppProps<MyFeatureData>) => {
  return (
    <div>
      <h2>{data.title}</h2>
      {data.items.map((item) => (
        <div key={item.id}>{item.label}</div>
      ))}
    </div>
  )
}
```

### 4c. Wire up the entry point (`index.tsx`)

```tsx
import { createReactLoader } from '../../core/utils/react/create-react-loader'
import { sectionInit } from '../../core/sections-manager/section-initializer'
import { App } from './app/app'
import { MyFeatureDataSchema } from './app/io'

// Call at module top level, BEFORE sectionInit
createReactLoader({
  tagName: 'react-my-feature',
  App,
  dataSelector: 'js-my-feature-data',
  dataParser: (data) => MyFeatureDataSchema.safeParse(data),
})

sectionInit('js-my-feature-section', {
  onInit: (section) => {
    // DOM-level work alongside the React app
    return () => {}
  },
})
```

### 4d. Embed the custom element + data in Liquid

```liquid
<react-my-feature>
  <script class="js-my-feature-data" type="application/json">
    {
      "title": {{ section.settings.title | json }},
      "items": {{ collection.products | json }}
    }
  </script>
</react-my-feature>

{%- comment -%} Always include a noscript fallback for no-JS browsers {%- endcomment -%}
<noscript>
  <h2>{{ section.settings.title }}</h2>
</noscript>
```

**How it works:** `createReactLoader` defines a Web Component (`react-my-feature`). When the element connects to the DOM, it reads the inline JSON, validates with Zod, and mounts the React `App`. When the element is removed, `disconnectedCallback` calls `root.unmount()` automatically.

---

## Step 5: CSS Naming Convention

### Shared objects and component styles

Repeated structural patterns live in `src/scss/objects/` and are loaded once
through `main.scss`. Use their literal classes alongside scoped component
classes; do not import the object styles into component stylesheets.

| Object | Structure | Gap input |
|---|---|---|
| `o-stack` | Vertical flex layout | `--stack-gap` (default `0`) |
| `o-row` | Non-wrapping flex row, vertically centered | `--row-gap` (default `0`) |
| `o-cluster` | Wrapping flex row | `--cluster-gap` (default `0`) |
| `o-list-reset` | Removes list markers, margin and padding | None |

Set gap inputs in component SCSS using spacing tokens. Custom properties
inherit: nested instances of the same object must set their own gap when it
differs from the parent. Objects do not own color, borders or typography.
Use existing objects only where their layout fits; add another object when
multiple consumers need the same structural pattern.

```liquid
<ul class="<% style.Root__options %> o-cluster o-list-reset">
```

```scss
@use '../../scss/abstracts/spacing';

.Root {
  &__options {
    --cluster-gap: #{spacing.$xxsmall};
  }
}
```

The custom-property declaration keeps the component class in its generated
style map. The theme has no atomic utility classes: `flex-col`, `gap-xs`,
`w-full` and their breakpoint variants (`md:gap-sm`) style nothing, and
`check:conventions` rejects them. Keep `visually-hidden` (from the objects layer),
shared button classes, skeletons and JavaScript hooks.

### Class names

Pattern: `tr-[section|block|snippet]-<name>-<BEM>`

The build adds the prefix — you only write the BEM part in SCSS:

```scss
// In style.scss
.Root {
  &__inner { ... }

  &__card {
    &--featured { ... }
  }
}
```

In Liquid, reference them via the auto-generated `style.ts` map:

```liquid
<div class="<% style.Root %>">
  <div class="<% style.Root__inner %>">
    <div class="<% style.Root__card %> <% style.Root__card--featured %>">
```

### CSS custom properties

Settings from the Theme Editor flow as CSS vars — SCSS reads them via `var()`:

```liquid
{%- comment -%} In section.liquid — build the css_vars string {%- endcomment -%}
{% assign css_vars = '--mf-pt: ' | append: section.settings.padding_top | append: 'px' %}
{% assign css_vars = css_vars | append: '; --mf-gap: ' | append: section.settings.gap | append: 'px' %}

<div class="<% style.Root %>" style="{{ css_vars }}">
```

```scss
// In style.scss — consume the vars
.Root {
  padding-top: var(--mf-pt, 0px);
  gap: var(--mf-gap, 16px);

  @media screen and (min-width: 768px) {
    padding-top: var(--mf-pt, 0px);  // same var, desktop value already set
  }
}
```

Variable naming convention: `--<section-abbreviation>-<property>` (e.g., `--section-pt` for generic section padding-top, `--cd-pt` for cart-drawer padding-top).

---

## Step 6: Locale Strings

Add strings to `locales/en.default.json` (the default locale) and the same keys to `locales/es.json`, under the appropriate namespace. Section-owned copy in a schema `locales` object needs both an `en` and an `es` entry:

```json
{
  "components": {
    "my_feature": {
      "load_more": "Load more",
      "items_count": "{{ count }} items"
    }
  }
}
```

The build auto-generates `snippets/tr-snippet-theme-locales.liquid` which sets `window.themeLocales`.

Access in TypeScript:

```ts
import { getLocaleString } from '../../core/utils/locale/getLocaleString'

const label = getLocaleString('components.my_feature.load_more', {
  fallback: 'Load more',
})

const count = getLocaleString('components.my_feature.items_count', {
  replacements: { count: String(items.length) },
  fallback: `${items.length} items`,
})
```

Always provide a `fallback` — the function returns it if the key is missing or `window.themeLocales` is not yet available.

---

## Step 7: Custom Elements vs sectionInit — When to Use Which

| Approach | Use When |
|---|---|
| `sectionInit` only | Section has no React, or React is mounted via `createReactLoader`. Handles the section lifecycle. |
| `createReactLoader` | An interactive React UI is embedded inside a Liquid section. Defined once at module top level. |
| Class extending `HTMLElement` | A reusable interactive widget that appears in multiple sections (e.g., slider, dropdown, product card). Register in `src/core/custom-elements/index.ts`. |

### Adding a new reusable custom element

1. Create `src/core/custom-elements/<name>/index.ts`:

```ts
class MyWidget extends HTMLElement {
  connectedCallback() {
    // initialize
  }

  disconnectedCallback() {
    // cleanup
  }
}

export const registerMyWidget = (): void => {
  customElements.define('tr-my-widget', MyWidget)
}
```

2. Register it in `src/core/custom-elements/index.ts`:

```ts
import { registerMyWidget } from './my-widget/index'

export const customElementsLoader = (): void => {
  registerSlider()
  registerProductCard()
  registerDropdownItem()
  registerMyWidget()  // add here
}
```

3. Use in Liquid: `<tr-my-widget data-config="..."><!-- server-rendered content --></tr-my-widget>`

---

## Step 8: Overlay / Drawer Events

The theme coordinates overlays via custom events on `document`. All event names are in `themeConfig.overlayEvents`:

```ts
// src/core/themeConfig.ts
overlayEvents: {
  closeAll: 'overlay:close-all',
  cartOpen: 'cart-drawer:open',
  cartClose: 'cart-drawer:close',
  navOpen: 'nav-drawer:open',
}
```

**When opening any overlay**, dispatch `closeAll` first, then your specific open event. Use the `_selfDispatching` guard to prevent the section from responding to its own dispatch:

```ts
let _selfDispatching = false

const openMyOverlay = (): void => {
  document.dispatchEvent(new CustomEvent(themeConfig.overlayEvents.closeAll))
  _selfDispatching = true
  document.dispatchEvent(new CustomEvent(themeConfig.overlayEvents.navOpen))
  _selfDispatching = false
  // ... open logic
}

ns.addEventListener(document, themeConfig.overlayEvents.navOpen, () => {
  if (_selfDispatching) return
  isOpen() ? closeMyOverlay() : openMyOverlay()
})
```

Canonical example: [`src/sections/cart-drawer/index.tsx`](../src/sections/cart-drawer/index.tsx)

---

## Step 9: Cart API

```ts
import { addToCart, onCartMutation } from '../../core/cart/api'

sectionInit('js-my-section', {
  onInit: (section) => {
    // Fires before each cart request; `result` settles with the new cart.
    // Always unsubscribe in cleanup.
    const removeCartListener = onCartMutation((mutation) => {
      if (mutation.kind !== 'lines' || mutation.action !== 'add') return
      void mutation.result.then((cart) => {/* respond */}).catch(() => undefined)
    })

    return () => removeCartListener()
  },
})
```

Never dispatch or listen for `shopify:*` storefront events here — the
connector announces cart and product changes to apps
([pattern](patterns/standard-events.md)).

---

## Step 10: Script Loading Priority

By default, section scripts load based on viewport position:
- **Above fold**: loaded immediately in parallel on page load
- **Below fold**: loaded via `requestIdleCallback` + IntersectionObserver

For sections that **must be ready before any user interaction** (e.g., cart drawer, notification bar), add `js-hp-section` to the schema `"class"` field:

```json
{
  "name": "Cart drawer",
  "class": "js-cart-drawer-section js-hp-section",
  "tag": "aside"
}
```

`loadPrioritySections()` runs first on `DOMContentLoaded` and awaits all high-priority scripts before the normal section loader begins. Use sparingly — every high-priority section adds to the blocking initialization time.

---

## Step 11: Blocks

Blocks are child elements of a section rendered via `{% content_for 'blocks' %}`. Like sections, blocks are compiled from source — author them under `src/blocks/<category>/<name>/`, never edit the generated `blocks/_tr-block-<category>-<name>.liquid` output directly.

```
src/blocks/<category>/<name>/
  block.liquid   ─► blocks/_tr-block-<category>-<name>.liquid
  style.scss      (optional)
```

`category` and `name` are both mandatory (always exactly two path segments — no bracket/grouped-folder syntax like snippets have, no flat/ungrouped case). They compose directly into the block's Shopify type id: `src/blocks/layout/group/block.liquid` compiles to type `_tr-block-layout-group`. Pick a category that groups related blocks (`layout`, `content`, `header`, `product-card`, …) — see the existing `src/blocks/` tree for precedent before inventing a new one.

Block styles use the same PostCSS class-scoping mechanism as sections and snippets. A block at `src/blocks/layout/group/` gets the prefix `tr-block-layout-group`; `style.scss` is compiled independently, its class map is written to the generated `style.ts`, and its CSS is embedded once in the auto-generated `src/scss/components/blocks/_index.scss`. Do not edit either generated file.

Author block selectors with the BEM keys `Root`, `Root__child`, and `Root--modifier`, nested under `.Root`, then use build-time tokens in `block.liquid`:

```scss
.Root {
  display: grid;

  &__title { margin: 0; }
  &--featured { border-color: currentColor; }
}
```

```liquid
<div class="<% style.Root %>" {{ block.shopify_attributes }}>
  <h3 class="<% style.Root__title %>">{{ block.settings.title }}</h3>
</div>
```

The build resolves the tokens to scoped names such as `tr-block-content-my-block-Root`. Use `:global(.external-class)` in SCSS for a class owned by another block, a shared object, a third-party library, or JavaScript state. This prevents the current block’s compiler from re-prefixing a class the DOM supplies literally. For compounds, mark every external selector global (for example `:global(tr-product-card):global(.swiper-slide)`).

Key requirements:
- Always include `{{ block.shopify_attributes }}` on the block root element — this enables block selection in the Theme Editor
- Access settings via `block.settings.<id>`

```liquid
<div class="tr-block-content-my-block" {{ block.shopify_attributes }}>
  <h3>{{ block.settings.title }}</h3>
</div>

{% schema %}
{
  "name": "My Block",
  "settings": [
    {
      "type": "text",
      "id": "title",
      "label": "Title",
      "default": "Block title"
    }
  ]
}
{% endschema %}
```

**Every new block is registered in the Builder.** `pnpm new block` adds `{ "type": "_tr-block-<category>-<name>" }` to the `"blocks"` array of `src/sections/builder/section.liquid`, so the block can be added to any page; `check:conventions` (`builder-registration`) fails when a block is missing.

**Exception:** a block that's context-scoped — meaningless outside the section or block that hosts it (e.g. it needs a positioning anchor, stacking context, or sibling-coordination behavior only that parent provides) — stays out of the Builder. Remove its entry and put "Intentionally not registered in the Builder — <reason>" in the block's `{% doc %}`. Existing precedent: `_tr-block-header-megamenu`, `_tr-block-contact-field`, `_tr-block-collection-box`.

### Nested sub-blocks

A block can accept its own child blocks by declaring a `"blocks"` array in its own `{% schema %}` (same shape as a section's) and rendering them with its own `{% content_for 'blocks' %}` call:

```liquid
<div class="tr-block-content-my-block" {{ block.shopify_attributes }}>
  {% content_for 'blocks' %}
</div>

{% schema %}
{
  "name": "My Block",
  "blocks": [
    { "type": "_tr-block-layout-group" },
    { "type": "_tr-block-content-heading" }
  ]
}
{% endschema %}
```

Rules:
- Never add `"name"` to an entry in a `"blocks"` array that references another block type — Shopify rejects it. The IDE may still flag `Missing property "name"` on these entries; that's a known false positive, not a real error.
- Render nested blocks with a single unfiltered `{% content_for 'blocks' %}` — never `{% for block in section.blocks %}{% case block.type %}...{% render block %}{% endcase %}{% endfor %}`. The manual-loop pattern silently drops any content a nested block renders via its own `content_for 'blocks'`.
- If a block instance needs to end up in a different DOM subtree than where `content_for 'blocks'` places it (e.g. relocating mobile-drawer content into a `<nav>` elsewhere on the page), render it normally and relocate the already-rendered DOM node with JS in the section's `onInit` — don't try to solve it in Liquid.

Used by: `_tr-block-layout-group` (nested Group + many others), `_tr-block-hotspot-point` (nested Group), `_tr-block-layout-divider` (nested `_tr-block-layout-divider-icon`), `_tr-block-header-megamenu` (nested Group/Nav/Promo Card, for a megamenu flyout panel).

To handle block select in the parent section's TypeScript:

```ts
onBlockSelect: (section, blockId) => {
  // blockId matches block.id in Liquid
  const blockEl = section.querySelector(`[data-shopify-editor-block*="${blockId}"]`)
  // e.g., forward to a slider:
  blockEl?.dispatchEvent(
    new CustomEvent('tr-slider:select-block', { bubbles: true, detail: { blockId } })
  )
},
```

---

### Local section blocks (alternative to a context-scoped theme block)

Everything above describes **theme blocks**: standalone files under `src/blocks/`, globally addressable by type, and requiring either a Builder entry or a documented context-scoped exclusion. Shopify also supports **local "section blocks"** — block types declared inline in a section's own `{% schema %}` `"blocks"` array, with no separate `.liquid` file. A local block is structurally addressable only within the section that declares it; no other section can reference it, even by type.

Reach for a local section block instead of a context-scoped theme block when the content is inherently single-instance and non-reusable — a documentation UI, a bespoke one-off layout — where the theme-block architecture's main benefit (cross-section reuse) buys nothing, and the Builder exclusion bookkeeping is pure overhead.

**The hard constraint:** local section blocks cannot nest other blocks. Render them with a real `{% for block in section.blocks %}{% case block.type %}...{% endcase %}{% endfor %}` loop — this is the Shopify-documented way to render them, and it does *not* fall under the "never manually loop nested blocks" warning above, since that warning exists specifically to avoid dropping a nested theme block's own `content_for 'blocks'` output. Flat local blocks have nothing to drop.

If your content has a real parent/child shape (e.g. a page with several content cards), you can still express that with flat sibling blocks, grouping children under the nearest preceding parent by list order — walk `section.blocks` with `{% for child in section.blocks offset: <parent's forloop.index> %}`, breaking out of the inner loop as soon as another parent-type block appears. Keep each block's opening and closing tags inside a single loop iteration/branch: `theme-check`'s `UnclosedHTMLElement` check can't balance an HTML tag that opens in one `{% case %}`/`{% if %}` branch and closes in a different one, even though the rendered output is valid HTML at runtime.

---

## Step 12: Accessibility Checklist

Before finishing any UI feature:

1. Run `/a11y-check` on the Liquid and TSX output
2. Consult `docs/a11y/<pattern>.md` for the relevant pattern (accordion, dialog, listbox, etc.)

Common requirements:
- **Dialogs/drawers**: `role="dialog"`, `aria-modal="true"`, `aria-labelledby="<title-id>"`, focus trap via `createTrap()` from `src/core/utils/focus-trap/index.ts`
- **Buttons**: visible label or `aria-label`, `type="button"` (never `<div onclick>`)
- **Interactive elements**: `aria-expanded`, `aria-controls` where state changes
- **Images**: meaningful `alt` text (empty `alt=""` for decorative images)
- **Focus**: `:focus-visible` styles, logical DOM order, keyboard access for all controls
- **Reduced motion**: wrap animations in `@media (prefers-reduced-motion: no-preference)`

---

## Step 13: Verification Checklist

Before committing:

- [ ] `pnpm build && pnpm test` pass (lint incl. floating promises, format, types, theme-check, tokens, conventions)
- [ ] `pnpm dev` runs without error; compiled files appear in `sections/` and `assets/`
- [ ] `pnpm verify` passes for the pages that show the feature (with `pnpm dev` running), and the `.verify/` screenshots look right at mobile, tablet and desktop
- [ ] Section renders correctly in Shopify theme preview
- [ ] Theme Editor: adding, removing, and reordering blocks works
- [ ] Theme Editor: changing section settings updates the preview in real time
- [ ] React sections: skeleton is visible before React mounts; noscript fallback renders when JS is disabled
- [ ] All event listeners removed on section unload (verify with `sectionInit` cleanup)
- [ ] Run `/a11y-check` — resolve all Must violations before shipping
- [ ] Run `/enforce-cs` — resolve all style violations
- [ ] After shipping: run `/update-intelligence` to record patterns and decisions
