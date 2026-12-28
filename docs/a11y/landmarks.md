# Landmarks

> Eight ARIA roles that identify the major sections of a page, enabling screen reader users to navigate directly to areas of interest.

Source: https://www.w3.org/WAI/ARIA/apg/patterns/landmarks/

## The 8 Landmark Roles

| Role | HTML equivalent | Purpose | Labeling required |
|------|----------------|---------|------------------|
| `banner` | `<header>` (top-level) | Site header, logo, primary nav | No (unless multiple) |
| `navigation` | `<nav>` | Group of navigation links | **Yes** — always |
| `main` | `<main>` | Primary page content | No |
| `complementary` | `<aside>` | Supporting content (sidebars) | Yes if multiple |
| `contentinfo` | `<footer>` (top-level) | Site footer, copyright, links | No (unless multiple) |
| `search` | `<search>` | Search functionality | Yes if multiple |
| `form` | `<form>` (with label) | Form region | **Yes** — always |
| `region` | `<section>` (with label) | Notable section not covered above | **Yes** — always |

## Labeling Rules

- Use `aria-label` for a short text label: `<nav aria-label="Main">`
- Use `aria-labelledby` to reference a visible heading: `<nav aria-labelledby="navHeadingId">`
- `role="navigation"`, `role="form"`, and `role="region"` **require** a label — without one they are not announced as landmarks.
- `role="region"` without a label is treated as a generic `<section>` — not a landmark.

## Usage Rules

- **Must** — all visible page content must be contained within a landmark.
- **Should** — limit total landmarks to **7 or fewer** per page; landmark value diminishes with overuse.
- Use `<main>` only once per page.
- Use `<header>` and `<footer>` as top-level elements to automatically create `banner` and `contentinfo`; nested inside articles/sections they have generic semantics.
- Do not use `role="region"` for every `<section>` — only for sections that users genuinely need to navigate to.

## Navigation Labels — Shopify Examples

When a page has multiple `<nav>` elements, each needs a distinct label:

```html
<nav aria-label="Main">...</nav>
<nav aria-label="Breadcrumb">...</nav>
<nav aria-label="Footer">...</nav>
<nav aria-label="Collection filters">...</nav>
```

## Implementation Checklist

- [ ] Page has exactly one `<main>` / `role="main"`
- [ ] Site header uses top-level `<header>` (creates `banner`)
- [ ] Site footer uses top-level `<footer>` (creates `contentinfo`)
- [ ] Every `<nav>` has a unique `aria-label`
- [ ] Search widget is wrapped in `<search>` or `role="search"` with label
- [ ] `role="region"` is only used with a label (otherwise it is not a landmark)
- [ ] All page content (including sidebars, utility bars) lives inside a landmark
- [ ] Total landmark count is ≤ 7 unless genuinely necessary
