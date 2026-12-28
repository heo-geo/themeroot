# Anti-patterns

Mistakes that have already happened here. Read before writing code. Rows marked
**[enforced: …]** fail `pnpm test` (an ESLint/Prettier rule or a
`check:conventions` rule id from `devops/checks/conventions.ts`). A deliberate
exception to a `check:conventions` rule takes a `check-allow: <rule> — <reason>`
comment on or above the line. Platform limits and tooling false positives are
in [known-issues.md](known-issues.md).

## Liquid and schemas

| Anti-Pattern | Why It's Wrong | Correct Approach |
|---|---|---|
| A manual `{% for block in section.blocks %}{% case block.type %}…{% render block %}` loop for theme blocks **[enforced: `manual-block-loop`]** | `render block` is only for `@app` blocks; a theme block rendered this way loses everything it renders through its own `content_for 'blocks'` (nested blocks silently vanish) | One unfiltered `{% content_for 'blocks' %}`. To move a rendered block elsewhere (into a drawer), relocate the DOM node in `onInit`; to allow one instance only, hide later siblings with `.foo ~ .foo { display: none }` |
| A new block not registered in the Builder **[enforced: `builder-registration`]** | The Builder (`src/sections/builder/section.liquid`) is the general-purpose section; a block missing from its `"blocks"` can't be added to a page | `pnpm new block` registers it. A context-scoped block instead says "Intentionally not registered in the Builder — <reason>" in its `{% doc %}` |
| The literal `{% doc %}` / `{% enddoc %}` tag text in prose inside a doc comment **[enforced: `doc-literal-tag`]** | Shopify's parser reads it as a nested doc tag and rejects the file on push; theme-check doesn't catch it | Write "doc comment" instead |
| Reading `metafields.custom.*`, or a theme metafield/metaobject that isn't declared **[enforced: `custom-data`]** | No store has the definition, so the value is blank; `custom` belongs to the merchant and apps | Declare it in `devops/customData/definitions.ts` (`<prefix>_theme` namespace), create it in the admin, confirm with `pnpm check:custom-data` |
| A `range` setting with fewer than 3 or more than 101 steps **[enforced: `range-steps`]** | Shopify rejects the schema on push, and every template using it fails too | A `select` or `checkbox` for two choices; otherwise widen the range or change `step` |
| Both `enabled_on` and `disabled_on` in one section schema **[enforced: `enabled-and-disabled-on`]** | Shopify rejects it on push; theme-check and the Dev MCP validator accept it | Use one of them |
| Hard-coding `{% paginate … by N %}` when a `products_per_page` setting exists **[enforced: `hardcoded-paginate`]** | The merchant's setting is silently ignored | `by section.settings.products_per_page` |
| Inserting a schema setting with a script after "the next `},`" | When the anchor is the last setting, the next `},` is inside `blocks` or `presets` | Anchor on the setting's own closing brace, then `pnpm build && pnpm theme-check` |
| Swapping a container's tag to `<a>` when a link setting is filled | Nested `<a>` as soon as a merchant adds a button or card inside | A stretched-link sibling ([liquid-markup.md](../patterns/liquid-markup.md#stretched-link-click-catcher)) |
| Rendering `cart.total_discount` next to every discount row | Right with one discount, wrong as soon as two apply (each row shows the total) | `getDiscountBreakdown(cart)` (`src/core/cart/app/getDiscountBreakdown.ts`) |

## CSS and SCSS

| Anti-Pattern | Why It's Wrong | Correct Approach |
|---|---|---|
| Flat BEM (`.Root {}` then `.Root__title {}`), camelCase elements/modifiers, or rules nested more than 3 deep **[enforced: `flat-bem`, `bem-case`, `scss-depth`]** | Breaks the nesting convention and spreads camelCase into `<% style.X %>` tokens | Nest with `&__title` / `&--featured`, kebab-case names; past 3 levels join to the parent selector (`&--icon:hover`) or give a new block its own top-level rule |
| Desktop-first CSS with `max-width` overrides **[enforced: `desktop-first-media`]** | The `mq` mixins are `min-width`; mixing directions causes specificity bugs | Mobile style first, then `@include mq.media-tablet` / `mq.media-desktop` |
| Atomic utility classes (`flex-col`, `gap-md`, `w-full`, …) **[enforced: `utility-class`]** | The theme defines none of them, so they style nothing | `o-stack`, `o-row`, `o-cluster`, `o-list-reset` for structure; presentation in the component's scoped SCSS |
| `display: contents` anywhere **[enforced: `display-contents`]** | Unreliable accessibility-tree and focus behavior, and it swallows padding/margin settings | A real block/flex/grid box — a plain child of a flex/grid parent is already an item |
| A JS-toggled state class (`.is-active`) styled in a scoped `style.scss`, or a scoped class given to an element created in script | The build scopes every class, so the class the script adds never matches | Style a data attribute (`&[data-reached]`), `:global(.is-ready)`, or select by role/attribute from the scoped parent; or import the name from `style.ts` |
| Hand-editing `style.ts`, or hard-coding scoped class strings in TS | `style.ts` is regenerated on every build; strings break when SCSS changes | Edit `style.scss`; import names from the generated `style.ts` |
| `display: flex`/`grid` on an element toggled with `hidden`, without a `[hidden]` rule | An author `display` beats the browser's `[hidden] { display: none }` | Add `&[hidden] { display: none; }` next to the `display` |
| Fading an overlay by transitioning its own `background` | Chrome can re-raster the layer and drop the backdrop for a frame (a blink) | Backdrop on `::before` (`z-index: -1`) with an `opacity` transition ([overlays.md](../patterns/overlays.md#backdrop-and-seamless-handoff)) |
| `z-index`, `isolation`, `transform`, `filter` or `contain` on a wrapper around adaptive slider arrows | It forms a stacking context, so the arrows' `mix-blend-mode` blends with an empty group | Isolate only the element that owns the media (Group `Root--layered`, `.hero`) |
| Fixing a sticky header's page-level order with `z-index` on a child wrapper | A sticky ancestor is a stacking context; nothing inside it can paint above later content | Put the layer on the sticky section; portal a drawer that must out-rank it to `body` and emit its custom properties there |
| `position: sticky` inside a wrapper exactly as tall as its children | No room to travel, so it never sticks (computed styles look right) | Check `getBoundingClientRect().top` clamps while scrolling; flatten the wrapper ([styles.md](../patterns/styles.md#sticky-below-the-header)) |
| A percentage `left`/`right` offset with nothing clipping it | Real horizontal overflow on narrow viewports | `overflow: hidden` on the ancestor that should contain it; `body` keeps `overflow-x: hidden` |
| Hiding uninitialized content behind a skeleton without its final layout, or capping the container's `max-height` | Dead space below the skeleton, or a layout jump on init | Lay the hidden content out at its final size first ([styles.md](../patterns/styles.md#skeletons)) |
| Dimming a sold-out but selectable option with `opacity` | It stays operable, so low contrast fails WCAG | Full-contrast muted text plus a non-color cue (`line-through`, dashed border) — `_product-form.scss` |
| A `<button>` styled without its own `color` | Buttons don't inherit text color; it falls back to the browser's black and vanishes on the dark Theme styles | Set `color` from a token, or `@include buttons.close` for an overlay close |
| Edging a component with black alpha (`rgba(0, 0, 0, 0.12)` border or inset shadow) | Theme styles include dark palettes, where the edge disappears and a black fill reads as a hole | Mix the edge from the surrounding text token: `$color-swatch-edge`, `$color-card-swatch-edge` ([product.md](../patterns/product.md#swatch-edges-and-the-sold-out-slash)) |
| A one-color mark drawn over a swatch fill (sold-out slash, check mark) | The fill can be any color, so one color always disappears on some swatch | Two tones: a dark core with light edges (`&--unavailable::after` in `_product-form.scss`) |

## TypeScript and section lifecycle

| Anti-Pattern | Why It's Wrong | Correct Approach |
|---|---|---|
| `as` type assertions, `interface`, default exports, semicolons, `z.object().passthrough()`, `createReactLoader` inside `onInit` **[enforced: eslint/prettier]** | Project conventions ([code-style.md](../code-style.md)) | `instanceof` guards, `type`, named exports, `z.looseObject()`, `createReactLoader` at module top level |
| `z.object()` for Liquid-sourced JSON | Zod 4 strips unknown keys, so data Liquid adds later never reaches the component | `z.looseObject()` |
| Listeners added without `makeEventNamespace()` | They survive `section:unload` → leaks and duplicate handlers | `ns.addEventListener(…)` in `onInit`, `ns.destroy()` in the cleanup |
| A module-level variable used to share state between sections | Each section is its own bundle with its own copy, so coordination silently breaks | State on DOM attributes and events on `document` (`src/core/utils/body-freeze/index.ts`) |
| `display: none` on an IntersectionObserver target | It has no box and never intersects (infinite scroll goes dead) | Keep the box; hide it visually |
| A floating promise, or `void promise.finally(…)` without `.catch` | The rejection is unhandled and the shopper sees nothing | Catch it and show the error in a `role="alert"` region already in the DOM (`onAddError()` in `src/core/custom-elements/product-form/index.ts`) |
| Entering a loading state before an early `return` | The form stays disabled forever | Validate first, enter the submitting state, reset it in `finally` |
| Parsing the body of a Klaviyo subscription response | Success is an empty `202`; parsing rejects | Treat `response.ok` as success |
| Accordion JS that writes inline `height` regardless of breakpoint | Hides desktop columns that CSS shows | Gate on `matchMedia` and re-apply on its `change` (`applyLayout()` in `src/sections/footer/index.ts`) |
| A height-transition close that sets `hidden` only on `transitionend` | With reduced motion there is no transition, so hidden links stay focusable | Hide immediately when reduced motion matches |
| A toggle button (play/pause, mute) with only a `data-*` state | Looks interactive, does nothing, and assistive tech can't read its state | A real handler plus `aria-pressed`, synced from the element's own events (`syncControls()` in `src/sections/builder/index.ts`) |
| Restoring focus before the code that reveals the element runs | A hidden element can't take focus; it falls to `<body>` | Reveal first, then focus (`applyCatalogSwatches()` before re-focusing in `<tr-product-form>`) |

## Overlays and events

| Anti-Pattern | Why It's Wrong | Correct Approach |
|---|---|---|
| Opening an overlay without `dispatchCloseAll()` first | Two overlays open at once | Close others first ([overlays.md](../patterns/overlays.md#close-others-first-ignore-your-own-dispatch)) |
| A focus trap on a click-outside-to-close drawer without `allowOutsideClick: true` | `focus-trap` cancels the backdrop click, so the drawer never closes | `allowOutsideClick: true` and close in your own listener (`src/core/features/drawer-dialog/index.ts`) |
| Gating re-open on a class removed after a close timeout (`active`), or leaving that timeout running on re-open | The drawer reads as still open and skips its open logic, or the stale timer hides a drawer that just reopened | Check the visible state (`is-open`); `clearTimeout` the close timer when opening and in cleanup (`src/sections/cart-drawer/index.tsx`) |
| Naming a standard `shopify:(page\|product\|collection\|search\|cart):*` event outside `src/core/shopify-standard/` **[enforced: eslint]** | Theme code then depends on spec shapes, and apps get hand-built payloads | The internal `tr:*` bus or a connector `emit*` helper ([standard-events.md](../patterns/standard-events.md)) |
| Dispatching `shopify:cart:*` after a `Shopify.actions.updateCart` call | `updateCart` already emits them; listeners update twice | Mutations from the actions handler pass `source: 'standard-action'` |

## Documentation and agent files

| Anti-Pattern | Why It's Wrong | Correct Approach |
|---|---|---|
| Comments that restate the code, section dividers, `Usage:`/`@example` blocks, history notes, commented-out code | Noise that drifts and buries the comments that matter | Only the non-obvious *why*, one line ([code-style.md#comments](../code-style.md#comments)) |
| Writing the theme-root `AGENTS.md` for developers (pnpm, `src/`, SCSS) **[enforced: `sidekick-context`]** | Shopify ships it to Sidekick, which has no build or terminal | Dev instructions go in `AGENTS.override.md`; `AGENTS.md` describes the compiled theme ([sidekick-agent-context.md](../patterns/sidekick-agent-context.md)) |
