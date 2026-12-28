# Breadcrumb

> Ordered list of links showing the current page's position in the site hierarchy.

Source: https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/

## Roles & Attributes

| Element | Role / Attribute | Notes |
|---------|-----------------|-------|
| Wrapper element | `<nav>` | **Must** — creates a navigation landmark |
| `<nav>` | `aria-label` | **Must** — distinguishes from other `<nav>` elements, e.g. `"Breadcrumb"` |
| Current page link | `aria-current="page"` | **Must** — marks the active page in the trail |

## Keyboard Interactions

None — standard link keyboard behavior applies (`Tab` / `Enter`).

## Focus Management

Standard link focus. No custom focus management needed.

## Screen Reader Behavior

- The `<nav aria-label="Breadcrumb">` wrapper is announced as a navigation landmark with its label, allowing users to jump to it via landmark navigation.
- `aria-current="page"` causes screen readers to announce "current page" or equivalent alongside the link text.
- If the last breadcrumb item is not a link (just text), `aria-current` is optional but still recommended for consistency.

## Implementation Checklist

- [ ] Breadcrumb is wrapped in `<nav aria-label="Breadcrumb">` (or another meaningful label)
- [ ] Items are in an ordered list `<ol>` to convey hierarchy
- [ ] Current page item has `aria-current="page"`
- [ ] Current page item is either a link or plain text (both are valid)
- [ ] Label on `<nav>` is unique — does not conflict with main navigation or other `<nav>` elements on the page
