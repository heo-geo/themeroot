# Block and section settings

How editor settings are shaped and how they reach the CSS. Full fragment
reference: [feature-guide.md#schema-fragments](../feature-guide.md#schema-fragments).

## Schema fragments

A recurring setting group is declared once in `src/schema-fragments/<name>.json`
and included with a `$fragment` entry; the build expands it in place and
`<% fragments.css %>` emits its CSS custom properties. Setting ids are fixed by
the fragment, so converting a hand-written group keeps merchants' saved
values — verify with `pnpm schema-diff`.

Fragments: `padding`, `margin`, `typography`, `flex-align` (all take
`"breakpoint": "mobile"`), `border`, `visibility`, `section-padding`,
`overlay`, `link`, `custom-colors`, `slider`. When a third schema needs a group
no fragment covers, add the fragment. List them with the `schema_fragments`
MCP tool; see a schema after expansion with `expanded_schema`.

**Canonical:** [`src/blocks/content/heading/block.liquid`](../../src/blocks/content/heading/block.liquid)

```liquid
<h2 class="<% style.Root %>" style="{{ css_vars }}; <% fragments.css %>">…</h2>

{% schema %}
{
  "settings": [
    { "$fragment": "visibility", "var": "heading" },
    { "$fragment": "border", "var": "heading" }
  ]
}
{% endschema %}
```

## Settings reach SCSS as custom properties

A setting that controls a visual dimension becomes a CSS custom property on
the element's `style=""`; SCSS reads it with a fallback. The Theme Editor
previews the change with no rebuild and no JS.

**Canonical:** [`src/sections/builder/section.liquid`](../../src/sections/builder/section.liquid)

```liquid
{%- assign css_vars = '--section-pt: ' | append: section.settings.padding_top | append: 'px' -%}
<div class="<% style.Root %>" style="{{ css_vars }}; <% fragments.css %>">
```

```scss
.Root {
  padding-top: var(--section-pt, 0px);
}
```

## Shape for new blocks

Older blocks differ (see Known Issues); new blocks follow one shape:

- **Padding**: the `padding` fragment (independent top/bottom/left/right,
  plus the mobile breakpoint) — never a new `padding_vertical`/`_horizontal`
  pair.
- **Border/radius**: the `border` fragment; otherwise `type: "range"` with
  `"unit": "px"` and explicit `min`/`max`/`step` (at least 3 steps), never a
  bare `number`.
- **Icons**: copy `content/button`'s `icon_svg`/`icon_position`/`icon_gap`/
  `icon_justify_content`/`icon_width`/`icon_height` shape.
- **Preset defaults** are static JSON and can't import Sass, so recurring
  values come from this table:

| Role | Desktop / mobile font size (px) | Border width / radius (px) |
|---|---|---|
| Page title | 64 / 34 | |
| Section heading | 32 / 24 | |
| Eyebrow / label | 12 / 12 | |
| Card | | 1 / 8 |
| Pill / badge | | 1 / 20 |

## Opt-in overrides

A block renders with the Theme Settings look by default; size and color
controls sit behind explicit toggles. Canonical: `_tr-block-content-button`,
reused by `_tr-block-header-link` and `_tr-block-header-megamenu`.

- **Custom sizing**: `enable_custom_sizing` (default off) gates
  `custom_font_size`, `custom_line_height`, `custom_padding_block`,
  `custom_padding_inline` (each with `_mobile`), `custom_border_width` and
  `custom_border_radius`, all `visible_if` the toggle. Emit their CSS vars only
  when it is on, so an untouched block emits nothing.
- **Custom colors**: the `custom-colors` fragment (`enable_custom_colors` +
  text, background, border and their hover variants, no defaults). Once on, a
  blank fill or border means `transparent`; a blank hover keeps the normal
  value; a blank text/icon color keeps the theme color.
- **Brackets**: `show_brackets` emits `--<p>-bracket-open`/`-close`/`-gap`
  (`'['`/`']'`/`1` on, `''`/`''`/`0` off), read by `::before`/`::after`.
- **Var names**: a block with a global style (Button's primary/secondary/text/
  special) may reuse the `--button-<style>-*` tokens for sizing; otherwise
  every var is block-local (`--btn-custom-*`, `--hl-*`, `--hmm-*`).

## Block select forwarding

Forward the editor's block select to a child custom element (slide a carousel
to the selected block).

**Canonical:** [`src/sections/builder/index.ts`](../../src/sections/builder/index.ts)

```ts
onBlockSelect: (section, blockId) => {
  section
    .querySelector(`[data-shopify-editor-block*="${blockId}"]`)
    ?.dispatchEvent(
      new CustomEvent('tr-slider:select-block', { bubbles: true, detail: { blockId } })
    )
}
```
