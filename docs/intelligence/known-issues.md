# Known issues

Platform limits, open problems and gotchas that still apply. Remove an entry
once it is fixed; record a new one with the file or feature it affects.

## Shopify platform

- **Shopify rejects some things theme-check passes.** Only `shopify theme push`
  reports a literal `}` inside a `{{ … }}` output tag (build the string in a
  `liquid` tag first), a second `collection` setting in one section schema, and
  template settings off their range step or options. `pnpm check:conventions`
  (`template-settings`) catches the last kind before a push.
- **Read the push output, not just its exit code.** A push "completes" even when
  Shopify rejects files; each rejection is an error entry, and every template
  using a rejected section fails too.
- **`{% content_for 'blocks' %}` may appear once per compiled file**, even across
  mutually exclusive `{% if %}` branches ("Duplicate entries for content_for").
- **`| default: 'key' | t` translates merchant text too**, not only the
  fallback. Translate the fallback first, then apply `| default`.
- **Schema-local locale keys have section scope.** Use `{{ 'key' | t }}` only
  from the section that declares the key; blocks keep their strings in
  `locales/*.json`.
- **Tooling false positives to ignore, not "fix":** `visible_if` warnings on
  older theme-check versions; theme-check rejecting `"tag": null` in a block
  schema (it is the valid way to skip Shopify's wrapper element — keep it); and
  the IDE's "Missing property 'name'" on external block references
  (`{ "type": "_tr-block-…" }`) — Shopify rejects `"name"` there, so never add it.
- **The asset CDN caches by path and ignores query strings.** A cache-busting
  query param doesn't refresh an asset; production chunk names carry a hash for
  this reason.
- **Animate `<details>` content from the `[open]` selector**, never from the
  panel itself: Chrome keeps closed content unrendered, so an animation declared
  on the panel never plays.
- **Shopify CAPTCHA owns the final form submission.** `Shopify.captcha.protect`
  may navigate through a challenge page, so don't promise an AJAX submission
  without a custom backend. The challenge shell is styled in
  `src/scss/components/_captcha.scss`; the hCaptcha iframe can't be styled.
- **Some pages can't be previewed as a visitor.** A development store shows
  Shopify's own password screen (check the theme's password page in the Theme
  Editor), and the gift card page needs a real issued gift card. The Hotspot
  locator only renders in the Theme Editor (`request.design_mode`).

## Theme behaviour and limits

- **The spend threshold is a display goal only.** Threshold blocks don't create
  shipping rates or discounts; set up the matching rate or automatic discount.
  Gift tiers need an automatic discount for the gift's price. Other currencies
  use `Shopify.currency.rate`, which can differ slightly from market prices.
- **Cart drawer discount colors are three settings.** The discount tag's
  text and background and the totals line's amount ("Discount amount text",
  `--cart-discount-amount`) are set separately in the cart drawer section; a
  blank tag background uses a tint of the tag text, and a background equal to
  the text color makes the tag unreadable.
- **Recently viewed makes one request per product** (`card-feed` per stored
  handle, up to 12, cached per page). Deleted products 404 and are skipped.
- **Cart upsell lists render at page load** and are only filtered against the
  cart client-side; changing the collection's products needs a reload.
- **Swatch catalog matching is global and string-based.** Option values are
  normalized and compared with the `key` and `aliases` of up to 250
  `<prefix>_color_pattern` entries; renamed or translated values need an alias.
- **The standard events library loads from Shopify's CDN** through the import
  map; if that URL fails, the theme's JavaScript doesn't start.
- **An inbound `shopify:product:select` fetches `/products/<handle>.js`** once
  per handle, because apps and Sidekick send only ids.
- **Klaviyo signups bypass Shopify CAPTCHA**, and `KLAVIYO_REVISION`
  (`src/core/custom-elements/klaviyo-form/index.ts`) is pinned; bump it before
  Klaviyo retires that revision.
- **The hero layout can render two `<video>` elements**; CSS decides which is
  visible, and `getActiveVideo()` picks the one with a box.
- **`product-card/media`'s image size only applies inside Product card mini.**
- **Block setting shapes aren't uniform.** Older blocks differ in padding
  (quad or pair), radius bounds and icon settings; new blocks follow
  `docs/patterns/block-settings.md`. The
  `content/icon` border can't move to the `border` fragment without a
  data-breaking type change, so its `fragment-candidate` warning is allowed
  in place.
- **Slider slide state must refresh on `transitionEnd`, not
  `slideChangeTransitionEnd`.** With `watchSlidesProgress` a drag moves the
  active index live, so Swiper reports the release as a reset and never fires
  `slideChangeTransitionEnd`; slides that came into view stayed `inert`, and
  touches, swipes and taps on them were dropped (on touch screens it looked
  like a stuck slider). Buttons, keys and the trackpad go through `slideTo`
  and never showed it.
- **Swiper's base CSS is hand-picked in `src/scss/objects/_objects.scss`**,
  not imported. Keep `.swiper-horizontal { touch-action: pan-y }` so the
  browser leaves sideways drags to Swiper.

## Development workflow

- **Tool versions come from mise.** If `node -v`, `pnpm -v` or `shopify version`
  don't match `mise.toml`, the shell isn't using mise's shims (non-interactive
  shells need them on `PATH`, see the README); run `mise exec -- <cmd>` until
  then. To bump a tool: edit `mise.toml`, `mise install`, then
  `mise lock --platform linux-x64,linux-arm64,macos-x64,macos-arm64,windows-x64`,
  and keep `.node-version` and `packageManager` in `package.json` in sync. A
  plain `mise lock` can leave only the local platform, and CI's
  `mise install --locked` then fails with "No lockfile URL found".
- **A global `npm i -g` overrides mise's pinned tool.** It lands in mise's Node
  `bin/`, which comes first on `PATH`, so even `mise exec -- shopify` runs it
  and `pnpm dev`/`sync` use it. Check `shopify version` against `mise.toml`;
  fix with `npm uninstall -g @shopify/cli`. Updating mise doesn't help.
- **`pnpm dev` pushes every local file on startup**, including
  `templates/*.json`, section groups and `settings_data.json`, and deletes
  remote-only files unless started with `--nodelete`. Pull Theme Editor and
  Sidekick work first with `pnpm sync` (in a non-interactive shell:
  `pnpm sync --development`).
- **Don't run `pnpm build` while `pnpm dev` is running.** The watcher pushes the
  production churn and the dev theme ends up with missing chunks. Stop the
  watcher, build, commit, restart it.
- **A diff-only push (`--only`) can leave the theme without chunk files**
  whose names didn't change; push `assets/tr-chunk-*.js` and
  `snippets/tr-chunk-preloads.liquid` with it.
- **Run `pnpm build:packages` after adding a runtime dependency**, or the
  browser gets a 404 for the module.
- **A sparse `style.ts` means the build hasn't run.** It is generated; never
  commit placeholder content.
- **A `<% style.X %>` token needs a class with its own declarations.** cssnano
  drops a bare BEM root used only for nesting, and its token then fails.
- **A snippet's `-styles` companion isn't self-included**: the section or block
  that uses the snippet renders `tr-snippet-<name>-styles`.
- **Shared keyframes such as `skeleton-shimmer` live in the global stylesheet**
  (`src/scss/objects/_skeleton.scss`); scoped styles rely on them.
- **`tr-pagination:navigate` listeners must call `preventDefault()`**, or the
  pagination element keeps retrying ([section-scripts.md](../patterns/section-scripts.md#cancelable-acknowledge-or-retry-event)).
- **The quick shop response depends on its alternate template**:
  `product.quick-shop.liquid` keeps `{% layout none %}` and renders the quick
  shop section, and the fetch injects that wrapper's `innerHTML`.
- **`listenForNewSections()` loads a new section's script but doesn't call its
  `onInit`**; the section's own `sectionInit` must register.
- **`pnpm dev:inspect` can answer 401 on Shopify's product and search JSON.**
  With Shopify CLI 5.2.9 (December 2026), `/products.json`,
  `/products/<handle>.js` and `/search/suggest.json` on `127.0.0.1:9292`
  returned "The access token provided is expired, revoked, malformed, or
  invalid": the CLI proxy adds its own token to them. The inspector's product
  list then shows "Error: HTTP 401" and predictive search fails, while the cart
  works. It isn't a theme bug. To use the inspector, open the theme's share
  preview link and run this in the console (again after each reload):

  ```js
  document.head.append(
    Object.assign(document.createElement('script'), {
      src: 'https://cdn.shopify.com/storefront/standard-events-inspector.js',
    })
  )
  ```
- **Chrome DevTools MCP needs a running Chrome on port 9222**; run
  `/chrome-preview` (Codex: `.agents/skills/chrome-preview/SKILL.md`) first.
- **The library pages need two store pages.** A new store needs pages with the
  handles `library` and `faq`, assigned the `library` and `faq` templates, or
  those tiles lead to the default page template.
- **The docs site pins Astro to Starlight's markdown stack.** Starlight 0.43
  depends on `@astrojs/markdown-satteri` 0.4, which Astro 7.5 and
  `@astrojs/mdx` 8.2 have moved past; `site/package.json` pins Astro 7.4 and
  overrides mdx to 8.1. Bump them together once a Starlight release accepts
  Astro 7.5, and check that `pnpm --dir site install` prints no peer warnings.
