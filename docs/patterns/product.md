# Product presentation

The product form itself is in the Decision Log (native Liquid form, enhanced)
and [server-rendered-updates.md](server-rendered-updates.md).

## Global swatch catalog

Store-wide swatch data is serialized once by the layout head, validated and
cached in the browser, then reused by every product form. Swatches resolve:
native Shopify swatch → `<prefix>_color_pattern` catalog key/alias → built-in
color map → text.

**Canonical:** [`src/snippets/theme-swatch-catalog/snippet.liquid`](../../src/snippets/theme-swatch-catalog/snippet.liquid)
→ [`src/core/utils/product/swatches.ts`](../../src/core/utils/product/swatches.ts)

```ts
const swatch = resolveSwatch(nativeSwatch, optionValue)
```

A native swatch always enables a visual swatch. The fallbacks only apply to
option titles listed in the `swatch_option_titles` setting, so `Blue` in an
unrelated option never becomes a color control.

## Swatch edges and the sold-out slash

A swatch fill can match the surface (black on a dark style, paper on Paper).
The ring therefore comes from the palette, and the slash from the fill:

- **Ring:** a 1px inset shadow mixed from the surrounding text color at 55%,
  which keeps 3:1 against every preset surface. Product forms use
  `$color-swatch-edge` (`--color-text-primary`); card dots use
  `$color-card-swatch-edge` (`--color-card-text`), since cards have their own
  background. Inset, so the selected `outline` and its offset gap are untouched.
- **Sold-out slash:** it sits on the fill, so palette tokens can't help; a dark
  core with light edges keeps one side visible on any color or image swatch.

**Canonical:** [`src/scss/abstracts/_theme-colors.scss`](../../src/scss/abstracts/_theme-colors.scss)
→ [`src/scss/components/_product-form.scss`](../../src/scss/components/_product-form.scss)

```scss
box-shadow: inset 0 0 0 1px colors.$color-swatch-edge;
```

## Deferred product media

Video, YouTube/Vimeo and 3D media render as a poster button with the player
in a `<template>`, inserted only when the shopper presses play. Pause videos
that scroll out of view (`tr-scroll-rail:change`).

**Canonical:** [`src/snippets/[product]/media-gallery/snippet.liquid`](../../src/snippets/[product]/media-gallery/snippet.liquid)
→ `loadDeferred()` in [`src/core/custom-elements/product-media/index.ts`](../../src/core/custom-elements/product-media/index.ts)

```liquid
<div data-deferred-media="{{ media.media_type }}">
  <button type="button" data-media-play>{% render 'tr-snippet-picture', desktop: media.preview_image %}</button>
  <template>{{ media | media_tag: autoplay: true, controls: true }}</template>
</div>
```

```ts
container.replaceChildren(document.importNode(template.content, true))
// 3D only: Shopify.loadFeatures([{ name: 'model-viewer-ui', version: '1.0', onLoad }])
```

A play/pause or mute toggle needs a real handler and `aria-pressed`, synced
from the media element's own `play`/`pause`/`volumechange` events
(`syncControls()` in `src/sections/builder/index.ts`).
