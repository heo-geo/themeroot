# Themeroot theme — agent guide

How to change this theme so the result keeps working with the theme's cart,
product and collection behavior. Written for agents that edit the published
theme (Sidekick in Canvas, or a coding agent working on a pulled copy). Read
`DESIGN.md` before any visual change.

## Non-negotiables

1. **Standard storefront events and actions are the only interface to the
   theme's commerce workflows.** Read and change the cart with
   `Shopify.actions`, announce views with `<s-view-event>`, and react to
   changes by listening for `shopify:*` events. The theme connects these to its
   cart drawer, header cart count, product media and card prices. Why: they
   are a fixed public contract
   ([reference](https://shopify.dev/docs/api/storefront-events-and-actions));
   everything else in the theme is private and changes without notice.
2. **Never use theme internals.** Don't dispatch or listen for `tr:*` events,
   call methods on `tr-*` custom elements, read `window.theme*` globals or
   depend on `tr-` / `js-` class names from your own code. Why: they are
   implementation details of generated files, renamed freely.
3. **Don't edit files whose names start with `tr-` or `_tr-`.** They are
   generated from a source repository, and every deploy overwrites them, so
   your change would silently disappear. Create a new file instead (no `tr-`
   prefix, for example `sections/promo-strip.liquid`), or compose existing
   blocks. If a request can only be met by editing a `tr-` file, say so to the
   merchant instead of editing it. Editing merchant content —
   `templates/*.json`, `sections/*-group.json`, `config/settings_data.json` —
   is fine.
4. **Every themeable value comes from Theme Settings tokens** (see Styling).
   Never hardcode a color, font, or button size: the merchant changes those in
   Theme Settings and expects every section to follow.
5. **Every visible string is translated** (see Translations).

## Decision guide

| You need… | Do this |
|---|---|
| A hero, banner, image-with-text, slider, product row or content layout | Add the **Builder** section (`tr-section-builder`) with one of its presets and compose its blocks. No new code |
| Hero content that fades in when the page loads | Set the Builder section's **Content entrance** (Hero layout: Fade in or Fade up, its **Appearing speed** from 0 to 1s, optionally one block after another). Don't add your own entrance animation |
| One product with its gallery and buy form | Add the **Featured product** section (`tr-section-featured-product`) and pick the product |
| Related or complementary products on a product page | Add the **Product recommendations** section (`tr-section-product-recommendations`); complementary products come from the Search & Discovery app |
| Product information in tabs beside a lifestyle image | Add the **Tabs** section (`tr-section-product-details`): it holds Tabs (or text) blocks and shows the product's last image, an image at a chosen position or a custom one, with an optional caption. A Tab block with its own image (and caption) replaces that image while the tab is open. For the product description in a tab, use a Text block connected to the product's description |
| A row of collection tiles with the current collection highlighted | Add a **Collection links** block (`_tr-block-collection-links`) to the Collection banner or a Builder section, with one **Collection box** per collection. Don't build your own active-state logic |
| The shopper's recently viewed products | Add the **Recently viewed** section (`tr-section-recently-viewed`). It reads the shopper's browser history of product pages and hides itself until there is something to show |
| "Selected for you" and "Recently viewed" behind tabs | Add the **Recommendation tabs** section (`tr-section-recommendation-tabs`). Off product pages it recommends for the last product viewed; an empty tab removes itself |
| A "You may also like" row on any page | Add the **Product recommendations** section (`tr-section-product-recommendations`). Off product pages it recommends for the last product viewed, then its fallback collection |
| A small "Pairs well with" row in the buy box | Add a **Product slider** block to Product main with **Products from: Recommendations for this product** and a title. It hides when there are none |
| Cross-sells in the cart drawer | Turn them on in the **Cart drawer** section settings (Upsell). Don't build a second cart upsell |
| A free shipping or reward progress bar in the cart drawer | Add a **Spend threshold** block to the **Cart drawer** section and one **Tier** block per goal (amount, label, before / goal / after messages with `[remaining]` and `[threshold]`, optional **Gift product**). A Tier's gift product is added to the cart (first available variant, quantity 1) once the tier is reached and removed when the cart drops below it; it doesn't count toward the total. The theme can't change its price: make it free with an automatic discount in Shopify admin. The cart page shows the same bar, upsell lists and empty-cart content from the Cart drawer settings. Don't build a second progress bar |
| A layout Builder can't express, built from existing pieces | A new section whose schema lists the theme blocks it needs (below) and renders `{% content_for 'blocks' %}` |
| Behavior or markup no block provides | A new section or block with its own markup, `{% stylesheet %}` and `{% javascript %}` |
| Add to cart, change a line, open the cart | `Shopify.actions` (Commerce interactions) |
| Product, collection or cart impression tracking | `<s-view-event>` |
| Quick view, search drawer, menus | Not public: link to the product, `/search?q=…` or collection URL |

## Commerce interactions

The theme loads Shopify's standard events library, so on every page:
`Shopify.actions` exists after `DOMContentLoaded`, `window.StandardEvents`
holds the event classes, and the `<s-view-event>` element is defined.

| To… | Use | The theme responds by… |
|---|---|---|
| Add a variant to the cart | `Shopify.actions.updateCart({ lines: [{ merchandiseId, quantity }] }, { event: { context: 'product' } })` | updating the cart, opening the cart drawer and refreshing the header count |
| Change or remove a line | `updateCart({ lines: [{ id, quantity }] })` (`quantity: 0` removes) | updating the drawer and header count |
| Set the note, discount codes or attributes | `updateCart({ note })`, `updateCart({ discountCodes: [...] })` (the full set), `updateCart({ attributes: [{ key, value }] })` (the full set) | updating the cart |
| Open the cart | `Shopify.actions.openCart()` | opening its cart drawer |
| Read the cart | `Shopify.actions.getCart()` | — (read only) |
| Announce a product, collection or cart view | `<s-view-event>` with `standard_event_data` | — (apps and analytics listen) |
| Announce a variant choice from your own picker | dispatch `StandardEvents.ProductSelectEvent` on the picker | inside the product page's main section (an `@app` block there): swapping the product media and `?variant=`; inside a theme product card: its image and price. Elsewhere only listeners hear it |
| React to cart changes | listen for `shopify:cart:lines-update` (and `note-update`, `discount-update`, `attributes-update`) on `document` | — |

Rules:

- **Check `userErrors` before `cart`.** `updateCart` resolves even when the
  cart declines a change (sold out, over the maximum); show
  `userErrors[0].message`. `warnings` mean the change applied with an
  adjustment. The promise rejects only when the request couldn't run.
- **Never fetch `/cart/*.js` or `/cart/add` yourself.** The theme's cart
  drawer and header wouldn't know, and no standard event would fire.
- **Never dispatch `shopify:cart:*` events.** `updateCart` already announces
  its own changes; a second event makes listeners update twice.
- **Never invent `shopify:*` names.** Only the documented events exist; a
  misspelled name throws.
- **Call actions inside a `DOMContentLoaded` listener** (or later, in an
  event handler). Earlier, `Shopify.actions` is undefined.
- Payloads use GIDs (`gid://shopify/ProductVariant/123`) or plain ids; cart
  line `id`s must be sent back exactly as you received them.
- Theme product cards (`_tr-block-product-card-root`) and the product form
  already emit `shopify:product:view` / `shopify:product:select`. Don't wrap
  them in `<s-view-event>` too.

### Add-to-cart form

Render a real product form so it works without JavaScript, then enhance it
with the action:

```liquid
{% form 'product', product, class: 'promo-strip__form' %}
  <input type="hidden" name="id" value="{{ product.selected_or_first_available_variant.id }}">
  <button type="submit" class="btn btn--primary" {% unless product.available %}disabled{% endunless %}>
    {{ 'products.form.add_to_cart' | t }}
  </button>
  <p class="promo-strip__error" role="alert" hidden></p>
{% endform %}

{% javascript %}
  document.addEventListener('DOMContentLoaded', () => {
    document.addEventListener('submit', async (event) => {
      const form = event.target.closest('.promo-strip__form')
      if (!form || !window.Shopify?.actions) return
      event.preventDefault()
      const error = form.querySelector('.promo-strip__error')
      const { userErrors } = await Shopify.actions.updateCart(
        { lines: [{ merchandiseId: form.elements.id.value, quantity: 1 }] },
        { event: { context: 'product' } }
      )
      error.hidden = !userErrors?.length
      error.textContent = userErrors?.[0]?.message ?? ''
    })
  })
{% endjavascript %}
```

### View events

```liquid
{% for product in section.settings.collection.products limit: 4 %}
  <s-view-event
    view-event-trigger="intersect"
    view-event-payload='{{ product | standard_event_data: "view", context: "collection" | escape }}'
  >
    …card markup…
  </s-view-event>
{% endfor %}
```

`view-event-trigger`: `connect` (default, on render), `intersect` (scrolled
into view), `dialog` (an ancestor `<dialog>` opens), `manual`. `context` for
products: `page`, `search`, `collection`, `dialog`, `recommendation`; for the
cart: `page`, `dialog`
([filter reference](https://shopify.dev/docs/api/liquid/filters/standard_event_data)).

### Your own variant picker

```js
const { ProductSelectEvent } = window.StandardEvents
const deferred = ProductSelectEvent.createPromise()
picker.dispatchEvent(
  new ProductSelectEvent({
    product: { id: productId, title, handle },
    selectedOptions: [{ name: 'Size', value: 'Large' }],
    promise: deferred.promise,
  })
)
deferred.resolve({ variant }) // the matching variant, or null
```

`variant` needs `id`, `title`, `availableForSale`,
`price: { amount, currencyCode }` and `selectedOptions`. Build it from
`{{ product | json }}` data in the section.

### Listening

Sections are re-rendered in place, so remove listeners when the section
unloads:

```js
const controller = new AbortController()
document.addEventListener(
  'shopify:cart:lines-update',
  (event) => {
    event.promise
      .then(({ cart, userErrors }) => { /* update your UI */ })
      .catch(() => { /* network failure */ })
  },
  { signal: controller.signal }
)
document.addEventListener('shopify:section:unload', () => controller.abort(), {
  once: true,
})
```

Read payload fields directly from the event (`event.product`,
`event.promise`), not from `event.detail`. Standard events fire without
buyer consent, so don't use them for analytics — that is what web pixels are
for.

Source of truth for current payloads:
[events](https://shopify.dev/docs/api/storefront-events-and-actions/events),
[actions](https://shopify.dev/docs/api/storefront-events-and-actions/actions),
[listen](https://shopify.dev/docs/api/storefront-events-and-actions/events/listen),
[call actions](https://shopify.dev/docs/api/storefront-events-and-actions/actions/call).

## Composition

- Sections render their blocks with `{% content_for 'blocks' %}` only. A
  manual `{% for block in section.blocks %}` loop drops nested block content.
- All theme blocks are private (`_tr-block-…`): a section uses one by listing
  its type in its own schema `blocks` array, for example
  `{ "type": "_tr-block-content-heading" }`. `@theme` doesn't include them.
- Put `{{ block.shopify_attributes }}` on the wrapper of any block you write.
- Give every new section a `presets` entry so merchants can add it.

Reusable blocks (the ones the Builder section accepts):

| Block type | Use |
|---|---|
| `_tr-block-content-heading`, `_tr-block-content-text`, `_tr-block-content-button`, `_tr-block-content-image`, `_tr-block-content-icon` | Content |
| `_tr-block-content-countdown` | Countdown to an end date (`YYYY-MM-DD`) and time in the store's, the shopper's or a named time zone; hides the block or shows a message at the end. Also accepted by Product main and the group blocks |
| `_tr-block-layout-simple-group`, `_tr-block-layout-simple-grid-group`, `_tr-block-layout-group` | Rows, grids and advanced flex groups (nest other blocks) |
| `_tr-block-layout-slider` | Carousel of nested content blocks |
| `_tr-block-layout-product-slider` | Carousel of product cards from a collection (all products when empty) or recommendations for the current product; one static Product card styles every card |
| `_tr-block-layout-spacer`, `_tr-block-layout-divider` | Spacing and separators |
| `_tr-block-product-card-root`, `_tr-block-product-card-mini` | Product cards (already emit standard events). Product card buttons follow Theme settings > Product cards > **Enable quick shop**: off removes them; on, products with options open quick shop, which the layout renders on every page (don't add a quick shop section yourself). Mini cards and upsell cards (cart drawer, Pairs well with) show one button: add to cart for a product without options, View options for one with options, which opens quick shop (the product page when quick shop is off) |
| `_tr-block-disclosure-dropdown`, `_tr-block-disclosure-dropdown-item` | Accordion / disclosure |
| `_tr-block-contact-form`, `_tr-block-email-signup` | Forms |
| `_tr-block-hotspot-root` | Image hotspots |
| `_tr-block-collection-links` (holds `_tr-block-collection-box`) | Collection tiles; the current collection's box is outlined |
| `@app` | App blocks |

Product detail blocks for the product page and the Featured product section
(they read the surrounding product, so they don't work elsewhere):
`_tr-block-product-form` (buy box), `_tr-block-product-vendor`,
`_tr-block-product-description`, `_tr-block-product-sku`,
`_tr-block-product-share`. Inside an accordion
(`_tr-block-disclosure-dropdown-item`), show the description with a Text
block connected to `{{ closest.product.description }}`; the item also takes
`_tr-block-product-sku`.

Product galleries are variant-aware: files in a variant's `tr_theme.assets`
metafield (list of files) show first and only for that variant; product media
that no variant lists are shared by every variant.

Theme data lives in the `tr_theme` metafield namespace and the
`tr_color_pattern` metaobject; connect dynamic sources to these, not to
`custom.*`. Variant `tr_theme.assets` (list of images and videos), product
`tr_theme.details_care` (rich text, the Details & care accordion), article
`tr_theme.author_image` (image). Active `tr_color_pattern` entries (key, color,
image, aliases; up to 250) are read from the definition itself and give
option values without a native swatch their color or image.

Cart drawer blocks: `_tr-block-cart-threshold` (spend progress bar), which
holds `_tr-block-cart-threshold-tier` blocks. Tier amounts are in the store's
default currency; the bar follows the live cart. They only work inside the
Cart drawer section.

Snippets you can render: `tr-snippet-picture` (responsive image),
`tr-snippet-money`, and the `tr-snippet-icon-*` icons (`arrow`, `bag`, `check`,
`chevron`, `cross`, `plus`, `search`, `star`, `truck`, …). Check a snippet's
`{% doc %}` header for its parameters before rendering it.

## Styling

- Write CSS in the file's `{% stylesheet %}` tag, scoped by a BEM block class
  named after your section (`.promo-strip`, `.promo-strip__title`,
  `.promo-strip--dark`). Keep nesting shallow.
- Use the Theme Settings tokens, which are CSS custom properties on `:root`:
  - Layout: `--theme-container` (page max width), `--theme-gutter` /
    `--theme-gutter-mob` (page margin), `--theme-option-radius` (size and
    other text option corners), `--theme-card-image-ratio`
    and `--theme-card-radius` (product card image shape),
    `--theme-card-image-fit` and `--theme-card-image-padding` (cover, or
    contain with padding for cut-outs),
    `--theme-badge-radius` (product card badge corners),
    `--theme-input-radius` (form field corners)
  - Fonts: `--font-heading`, `--font-body`, and for headings
    `--font-heading-transform`, `--font-heading-letter-spacing`,
    `--font-heading-line-height`
  - Labels (menus, prices, badges, breadcrumbs, article meta): `--font-label`,
    `--font-label-transform`, `--font-label-letter-spacing`
  - Colors: `--color-bg-default`, `--color-text-primary`, `--color-text-subdued`,
    `--color-border-default`, `--color-focus`, `--color-link`,
    `--color-link-hover`, `--color-error`, `--color-success`,
    `--color-card-background`, `--color-card-image-background`,
    `--color-card-text`, `--color-card-action-bg`, `--color-card-action-text`,
    `--color-card-action-bg-hover`, `--color-card-action-text-hover`,
    `--color-placeholder-bg`, `--color-placeholder-fill`,
    `--color-option-bg`, `--color-option-text`, `--color-option-border`,
    `--color-option-bg-hover`, `--color-option-text-hover`,
    `--color-option-bg-selected`, `--color-option-text-selected`,
    `--color-swatch-selected-border`,
    `--color-badge-sale-bg`, `--color-badge-sale-text`,
    `--color-badge-sold-out-bg`, `--color-badge-sold-out-text`,
    `--color-pagination-active-bg`, `--color-pagination-active-text`,
    `--color-input-border`, `--color-input-background`,
    `--color-input-placeholder`, `--color-input-text`,
    `--color-drawer-background`, `--color-drawer-overlay`
  - Buttons: use the global classes `btn btn--primary`, `btn--secondary`,
    `btn--text` or `btn--special` instead of styling buttons yourself
- Other global classes: `visually-hidden`, `o-rte` (rich text), `skeleton`
  (loading placeholder), `placeholder-svg` (add it to every
  `placeholder_svg_tag` so the drawing follows the placeholder colors).
- Shared layouts: `o-stack` (vertical), `o-row` (centered row), `o-cluster`
  (wrapping row), `o-list-reset` (list without markers or spacing). Set gaps
  with `--stack-gap`, `--row-gap` or `--cluster-gap` in your own CSS; each
  defaults to zero and inherits into nested objects unless overridden.
  Keep presentation in your own BEM classes. Atomic classes such as
  `flex-col`, `gap-xs` and `w-full` are unavailable.
- Per-setting values: set a CSS custom property inline
  (`style="--promo-gap: {{ section.settings.gap }}px"`) and read it in the
  stylesheet.
- Mobile first: base styles for small screens, then
  `@media screen and (min-width: 1024px)` for desktop.
- Every focusable element shows a visible focus style using `--color-focus`.

## JavaScript

- Put code in the file's `{% javascript %}` tag. It runs as a classic script,
  so there are no imports: use `window.StandardEvents` and `Shopify.actions`.
- No external libraries or CDN scripts.
- Prefer a custom element named after your section (`promo-strip-…`) with
  `connectedCallback` / `disconnectedCallback`. It initializes and cleans up
  automatically when the Theme Editor re-renders the section. Otherwise
  initialize on `DOMContentLoaded` and `shopify:section:load`, and clean up on
  `shopify:section:unload`.
- Liquid isn't rendered inside `{% javascript %}`: pass data through `data-*`
  attributes or a `<script type="application/json">` element.

## Translations

- Storefront text: `{{ 'section_key.string_key' | t }}`, with the key added
  to `locales/en.default.json` **and** `locales/es.json` (translate it; never
  leave one locale without the key). Keys are snake_case, at most three levels
  deep. Reuse existing keys such as `products.form.add_to_cart` when they
  fit.
- Schema labels: `t:` keys in `locales/en.default.schema.json` and
  `locales/es.schema.json`.

## Accessibility

- Semantic elements first (`<button>`, `<a href>`, `<details>`, `<dialog>`,
  headings in order). Images need `alt` text (empty only when decorative).
- Interactive patterns follow the WAI-ARIA Authoring Practices: keyboard
  operable, visible focus, correct roles and states (`aria-expanded`,
  `aria-controls`, `aria-live` for cart messages).
- Text meets WCAG 2.1 AA contrast against its background tokens.
