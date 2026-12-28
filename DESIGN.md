# Design

The design contract for this store: what the look is, why, and which Theme
Settings tokens express it. Values live in Theme Settings; this file names the
tokens so changes follow the merchant's choices. Agents may update it when the
merchant changes direction, and should record the new decision here.

## Thesis

**Paper.** A light, editorial storefront: warm paper background, ink text
and one rust accent for hover, focus and sale. Serif headings in sentence
case with tight tracking, a plain sans for body copy and buttons, small
uppercase tracked labels for kickers, and square shapes: 0px cards and
badges, 2px buttons and fields. Product images sit at 4:5 on a slightly
darker paper tint, and the photography carries the color. One Theme style,
**Paper**, carries it. Every value below is a Theme Setting, so changing one
restyles the whole store.

Paper replaced the dark Rootstock look (forest background, amber accent,
uppercase grotesk headings) in December 2026; its Forest, Ink and Bone
styles were removed.

## Colors

The palette is the **Colors → Palette** setting. Every surface reads a role
token, never a palette entry or a hex value.

| Token | Role | Paper |
|---|---|---|
| `--color-bg-default` | Page background (paper) | `#F3EFE6` |
| `--color-text-primary` | Body text, headings, icons (ink) | `#1B1A17` |
| `--color-text-subdued` | Help text, captions, secondary metadata | `#5E594F` |
| `--color-border-default` | Dividers, card and option outlines | `#D9D2C3` |
| `--color-link` / `--color-link-hover` | Inline links | `#1B1A17` / `#A0441F` |
| `--color-primary` / `--color-primary-text` | Primary button fill and its text | `#1B1A17` / `#F3EFE6` |
| `--color-primary-hover-bg` / `--color-primary-hover-text` | Primary button hover (rust) | `#A0441F` / `#F3EFE6` |
| `--color-secondary-*` | Secondary buttons: ink outline on transparent, filled on hover | `#1B1A17` |
| `--color-card-background`, `--color-card-image-background`, `--color-card-text` | Product cards | `#F3EFE6`, `#E8E2D5`, `#1B1A17` |
| `--color-placeholder-bg` / `--color-placeholder-fill` | Stand-in drawing shown until an image is picked | `#f2f2f2` / `#a3a3a3` |
| `--color-badge-sale-bg` / `--color-badge-sale-text` | Sale badge | `#A0441F` / `#F3EFE6` |
| `--color-badge-sold-out-bg` / `--color-badge-sold-out-text` | Sold out badge | `#1B1A17` / `#F3EFE6` |
| `--color-badge-low-stock-bg` / `--color-badge-low-stock-text` | Low stock badge | `#E8E2D5` / `#1B1A17` |
| `--color-pagination-active-bg` / `--color-pagination-active-text` | Current page number and Load more | `#1B1A17` / `#F3EFE6` |
| `--color-input-*` | Form fields: fill, border, placeholder, text | `#FBF9F4`, `#8A8171`, `#5E594F`, `#1B1A17` |
| `--color-error`, `--color-success` | Validation and cart messages only | `#b3261e`, `#067647` |
| `--color-focus` | Focus outlines on every interactive element | `#A0441F` |
| `--color-drawer-background`, `--color-drawer-overlay` | Drawers and modals over an ink backdrop at 40% | `#F3EFE6`, `#1B1A17` |

Rules:

- Section colors (bands, overlays) are set on each section, not as tokens.
  Paper's bands are ink with paper text; text over photos is white.
- Rust is the only accent: hover, focus, sale and special links. Don't add a
  second accent color.
- `--color-error` and `--color-success` carry meaning; don't use them for
  decoration.
- Text and its background meet WCAG 2.1 AA contrast (4.5:1 for body text,
  3:1 for large text and control outlines).

## Typography

| Token | Role | Paper |
|---|---|---|
| `--font-heading` | Headings and product titles (**Heading font**) | Fraunces, regular |
| `--font-heading-transform` | Heading case (**Heading case**) | As typed (sentence case) |
| `--font-heading-letter-spacing` | Heading tracking (**Heading letter spacing**) | -2% |
| `--font-heading-line-height` | Rich-text headings and page titles (**Heading line height**) | 1.1 |
| `--font-body` | Everything else (**Body font**) | Inter, regular |
| `--font-label` | Menus set to Label, prices, badges, breadcrumbs, article meta (**Label font**: Body font or Custom) | Body font |
| `--font-label-transform` / `--font-label-letter-spacing` | Label case and tracking (**Label case**, **Label letter spacing**) | Uppercase / 8% |

- Small kickers above headings ("Shop the look", "Help") are Heading blocks
  with the **Label** text style, so they follow the label font.
- Three families at most: heading, body and label. Button fonts, case and
  letter spacing are set per button style under Theme settings > Typography
  (`--button-*-font-family`, `--button-*-text-transform`,
  `--button-*-letter-spacing`).
- Body copy is 15–18px with a comfortable line length (roughly 60–75
  characters).

## Buttons

Use the global classes; never restyle a button per section.

| Class | Use | Tokens |
|---|---|---|
| `btn btn--primary` | The one main action in a view (add to cart, subscribe) | `--button-primary-*`, `--color-primary*` |
| `btn btn--secondary` | Alternative actions | `--button-secondary-*`, `--color-secondary-*` |
| `btn btn--text` | Low-emphasis actions inside content ("Shop all") | `--button-text-*` |
| `btn btn--special` | Editorial calls to action; optional [brackets] with **Show brackets** | `--button-special-*`, `--color-special-text*` |

- Primary and secondary buttons are Inter Medium, 15px, as typed, with 2px
  corners: an ink fill that turns rust on hover, and an ink outline.
- One primary button per view; a second action is secondary or text.

## Layout and spacing

- Content width is capped by `--theme-container` (**Content container width**).
- Every page shares one side margin, `--theme-gutter` (desktop) and
  `--theme-gutter-mob` (**Page margin**): header, footer, hero content,
  collection, blog, article and product sections all start on the same line.
  Full-bleed media and colored bands may span the viewport; text never does.
- Mobile first; the desktop layout starts at 1024px.
- Spacing comes from section and block padding/margin settings, so merchants
  can tune it.
- Corners come from Theme Settings: cards, product gallery images and cart
  upsell cards (`--theme-card-radius`, 0px),
  form fields (`--theme-input-radius`, 2px), size options
  (`--theme-option-radius`, **Option button corners**, 2px) and badges
  (`--theme-badge-radius`, 0px). Paper keeps blocks square too: leave
  per-block corner settings at 0.

## Components

- **Product cards**: a 4:5 image (`--theme-card-image-ratio`,
  **Card image ratio**) on `--color-card-image-background`. Badges sit on
  the image (Theme settings > Badges sets which show, their text, position
  and corners). With **Enable quick shop** off, product cards have no add or
  choose options button. Hover states never shift layout.
- **Small card** (recommendation rows, hotspot cards, cart upsell): a
  thumbnail, the title over the price and one button: add to cart for a
  product without options, View options (opens quick shop) for one with.
- **Footer logo**: **Tint logo with the text color** recolors a one-color
  logo image to the footer text, so it reads on dark and light styles.
- **Wordmark**: with no logo image, the header, footer, password and gift
  card pages print **Logo text**, or the store name, in the heading font.
  Paper uses the text wordmark; the footer sets it large across the page.
- **Drawers and modals**: slide over a dimmed `--color-drawer-overlay`; the
  cart opens as a drawer after adding a product.
- **Forms**: labels always visible, one field per line on mobile, errors
  under the field in `--color-error`.

## Voice

- Not set yet. Until the merchant defines one, write short, plain, concrete
  copy. Shoppers "add to cart" and "check out".

## Motion

- Short and functional: 200–400 ms ease-out for drawers, hovers and image
  swaps. No parallax or autoplaying motion without a pause control.
- Respect `prefers-reduced-motion`: drop non-essential transitions.

## Don'ts

- No hardcoded colors, fonts or button sizes; use the tokens above.
- No text over images without the overlay settings that keep it readable.
- No icon-only control without an accessible name.
