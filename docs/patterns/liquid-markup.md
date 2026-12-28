# Liquid markup

How blocks, snippets and layouts are composed.

## Block as settings resolver

A block that only resolves its settings and delegates the markup to a snippet,
so the same markup renders in block and non-block contexts. The snippet
renders `{{ block.shopify_attributes }}` only when it receives a `block`.

**Canonical:** [`src/blocks/product/form/block.liquid`](../../src/blocks/product/form/block.liquid)
→ [`src/snippets/product-form/snippet.liquid`](../../src/snippets/product-form/snippet.liquid),
also rendered by `featured-product` and `product-main-quick-shop`.

```liquid
{% render 'tr-snippet-product-form',
  form_product: form_product,
  section_id: section.id,
  show_quantity: block.settings.show_quantity
%}
```

Every `render` argument must match the snippet's `{% doc %}` `@param` lines
(theme-check fails on missing, unknown or mistyped arguments).

## Grouped snippet folders (`[group]/child`)

`src/snippets/[group]/` is a container; each child folder is a snippet that
compiles to `tr-snippet-<group>-<child>.liquid`. One level only. A flat folder
that resolves to the same name fails the build. `resolveSnippetRelPath`
(`devops/gulp/snippets/snippetCompilation.ts`) owns the naming.

**Canonical:** `src/snippets/[icon]/`, `src/snippets/[layout]/`, `src/snippets/[product]/`

```
src/snippets/[icon]/arrow/snippet.liquid   → snippets/tr-snippet-icon-arrow.liquid
src/snippets/pagination/snippet.liquid     → snippets/tr-snippet-pagination.liquid
```

## Snippet-scoped styles

A snippet can own `style.scss`; its classes compile to `tr-snippet-<name>-*`
and the build emits a companion `tr-snippet-<name>-styles.liquid`. The
**consumer** renders the companion once, outside any fetch-swapped region — the
snippet doesn't include it itself.

**Canonical:** [`src/snippets/filters/`](../../src/snippets/filters/) → rendered by
[`src/sections/collection-main/section.liquid`](../../src/sections/collection-main/section.liquid)

```liquid
{% render 'tr-snippet-filters-styles' %}
```

A class with no declarations of its own (a bare BEM root used only for
nesting) is dropped by cssnano and can't be a `<% style %>` token.

## Stretched link (click-catcher)

To make a whole container clickable when it may hold its own links or
buttons, add a contentless absolutely positioned `<a>` sibling — never swap the
container's tag to `<a>` (nested anchors). Pair it with a `link_label`
setting for its `aria-label`.

**Canonical:** [`src/blocks/layout/group/block.liquid`](../../src/blocks/layout/group/block.liquid)

```liquid
<div class="<% style.Root %>">
  {% if link != blank %}
    <a class="<% style.Root__link %>" href="{{ link }}" aria-label="{{ link_label }}"></a>
  {% endif %}
  {% content_for 'blocks' %}
</div>
```

```scss
.Root {
  position: relative;

  &__link {
    position: absolute;
    inset: 0;
    z-index: var(--group-link-z, -1); // 10 when a link is set, so it catches clicks
  }

  // Nested blocks that keep their own link sit above the click-catcher
  :global(.js-link-escape) {
    position: relative;
    z-index: 2;
  }
}
```

## Localized skip link

The first focusable element in the layout: a translated link to `<main
tabindex="-1">`, revealed on `:focus-visible`. Never `display: none` or
`visibility: hidden` — both remove it from keyboard navigation.

**Canonical:** [`layout/theme.liquid`](../../layout/theme.liquid) +
[`src/scss/objects/_skip-link.scss`](../../src/scss/objects/_skip-link.scss)

```liquid
<a class="skip-to-content btn btn--primary" href="#MainContent">
  {{ 'accessibility.skip_to_content' | t }}
</a>
<main id="MainContent" tabindex="-1">{{ content_for_layout }}</main>
```
