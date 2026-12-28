# Server-rendered updates

Update the page with HTML Shopify renders, not client templates: facets,
counts and prices stay server-computed.

## Section Rendering API + DOM swap

Fetch the section re-rendered with `?section_id=` and swap only the changed
regions into the live DOM. Keep anything that must survive (the loading
overlay) outside the swapped containers.

**Canonical:** [`src/core/features/results-grid/`](../../src/core/features/results-grid/)
(`fetch.ts`, `dom.ts`, `index.ts`), shared by `collection-main` and
`search-main`.

```ts
const doc = await fetchSectionDocument(url, sectionId, signal)
swapCollection(section, doc) // replace filters/count/tail; reconcile the grid
window.history.pushState({}, '', url)
```

**Second example:** `<tr-product-form>` swaps only its form's
`[data-product-region]` elements for `?option_values=&selling_plan=`
([`src/core/features/product-form/regions.ts`](../../src/core/features/product-form/regions.ts)),
so the recipient fields and `payment_button` are never replaced. It reveals
late swatches before restoring focus (a hidden element can't take focus).

## Keyed list reconciliation

To animate a server re-rendered list per item, keep the container and diff its
children by a stable key — reuse, move, insert and remove only what changed.
AutoAnimate bound to the container then animates items in, out and on reorder.

**Canonical:** `reconcileGrid` in [`src/core/features/results-grid/dom.ts`](../../src/core/features/results-grid/dom.ts)
(keyed by `data-result-key`).

The container is a stable anchor: always render it, even empty, and put
conditional siblings (empty state, pagination) in a separately swapped
wrapper. The infinite-scroll trigger must keep a box — a `display: none`
IntersectionObserver target never fires.

## Fetched section feed

A section never placed in a template, only requested by file name
(`?section_id=tr-section-card-feed`). It renders with the context of the URL
it is requested on, so one file serves several sources. Static theme blocks
render nothing outside their template, so feeds render snippets. The feed has
no settings and no presets; per-instance settings stay in the requesting
markup.

**Canonical:** [`src/sections/card-feed/section.liquid`](../../src/sections/card-feed/section.liquid)
→ [`src/core/features/card-feed/index.ts`](../../src/core/features/card-feed/index.ts)

```ts
fetchProductCards(['tee', 'cap']) // /products/<handle>?section_id=tr-section-card-feed
fetchRecommendationCards(id, 6, 'related') // /recommendations/products?…
```
