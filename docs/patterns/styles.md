# Styles

Scoped component styles, Sass imports, sticky positioning and loading
states. Naming and nesting rules: [code-style.md#scsscss](../code-style.md#scsscss).

## Scoped Sass imports (one module, one fixed alias)

A scoped `style.scss` imports only the `src/scss` modules it uses, each under
the same alias everywhere. A single `tokens` barrel was rejected: it made a
spacing value and a breakpoint mixin look interchangeable.

| Module | Path | Alias |
|---|---|---|
| Theme color tokens (`var(--color-*)`) | `src/scss/abstracts/theme-colors` | `colors` |
| Layout, font and card tokens | `src/scss/abstracts/settings` | `settings` |
| Fixed spacing scale | `src/scss/abstracts/spacing` | `spacing` |
| `rem-calc()` | `src/scss/functions/units` | `units` |
| Breakpoint mixins | `src/scss/mixins/mq` | `mq` |
| Typography mixins | `src/scss/mixins/typography` | `typography` |
| Button mixins | `src/scss/mixins/buttons` | `btn` |

`base/`, `objects/` and `components/` are loaded once by `main.scss`; never
import them into a scoped stylesheet.

**Canonical:** [`src/sections/builder/style.scss`](../../src/sections/builder/style.scss)

```scss
@use '../../scss/abstracts/spacing';
@use '../../scss/abstracts/theme-colors' as colors;
@use '../../scss/mixins/mq';
@use '../../scss/functions/units';

.Root {
  gap: spacing.$regular;
  color: colors.$color-text-primary;

  @include mq.media-tablet {
    padding: units.rem-calc(40);
  }
}
```

State classes toggled by script must be `:global(.is-ready)` or a data
attribute (`&[data-reached]`): the build scopes every class in the file.

## Sticky below the header

A sticky column or toolbar offsets itself by `--header-visible-height`, which
the header (`applyHeightVars()` in `src/sections/header/index.ts`) sets on
`<html>`: its height while shown, `0px` while hidden or not sticky.

**Canonical:** `.media` in [`src/sections/product-main/style.scss`](../../src/sections/product-main/style.scss)
(behind `sticky_media`); also `src/snippets/results-layout/style.scss` and
`src/sections/article/style.scss`.

```scss
@include mq.media-tablet {
  .root[data-sticky-media='true'] & {
    position: sticky;
    top: calc(var(--header-visible-height, 0px) + #{units.rem-calc(16)});
  }
}
```

Leave the parent grid `align-items: start` so the item has room to travel.
`overflow: hidden`/`auto` on an ancestor stops sticky (`overflow-x: clip` is
fine). A wrapper exactly as tall as its children leaves no room either — check
`getBoundingClientRect().top` clamps to the `top` value while scrolling.

## Skeletons

The global `.skeleton` class (`src/scss/objects/_skeleton.scss`, modifiers
`--full`, `--line`, `--swatch`, `--price`, `--img`) and the `skeleton-shimmer`
keyframes are always loaded.

- **React:** render skeleton markup while loading — `CartSkeleton` in
  `src/core/cart/app/app.tsx`.
- **Plain custom element:** the element adds `is-ready` when its JS finishes
  and removes it on teardown; CSS shows the skeleton until then.

**Canonical (custom element):** [`src/core/custom-elements/slider/index.ts`](../../src/core/custom-elements/slider/index.ts)
+ [`src/snippets/slider/style.scss`](../../src/snippets/slider/style.scss)

```scss
.Root {
  // Before init: hidden slides already at their final width → final height
  &:not(:global(.is-ready)) :global(.swiper-wrapper) > * {
    flex: 0 0 var(--slider-slide-w);
  }
  &:global(.is-ready) .Root__skeleton {
    display: none;
  }
}
```

Hide the real content with `visibility: hidden` (it keeps reserving space) and
give it its final layout before the JS runs, so the skeleton has the real
height: no dead space and no jump. Never cap the container's `max-height`.
