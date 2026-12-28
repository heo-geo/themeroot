# Link

> An interactive reference to a resource — another page, a section of the current page, or an external document.

Source: https://www.w3.org/WAI/ARIA/apg/patterns/link/

## Roles & Attributes

| Element | Role / Attribute | Notes |
|---------|-----------------|-------|
| Link | Native `<a href="...">` | **Strongly preferred** — provides all link semantics automatically |
| Custom element | `role="link"` | Only when `<a>` is not possible |
| Icon-only link | `aria-label` | **Must** when link text is an icon with no visible label |
| Link | `aria-describedby` | For supplementary context (e.g. "opens in new tab") |

> Using `role="link"` on a non-`<a>` element does not grant browser link behaviors (right-click menu, middle-click, `href`-based navigation). All must be implemented manually.

## Keyboard Interactions

| Key | Action |
|-----|--------|
| `Enter` | Activate link; move focus to target |
| `Shift+F10` | Open context menu (optional, browser-native for `<a>`) |

## Focus Management

- Focus moves to the link target when activated.
- For same-page anchors, focus moves to the target element (which should have `tabindex="-1"` if it is not natively focusable).

## Screen Reader Behavior

- Role is announced as "link".
- Link text is the accessible name — keep it descriptive and unique within context.
- Avoid generic link text like "click here" or "read more" — use unique labels or `aria-label`.
- "Opens in new tab" should be communicated: either in visible text or via `aria-label` / `aria-describedby`.

## Link vs Button

| Use a link when | Use a button when |
|-----------------|------------------|
| Navigating to a URL | Triggering an action |
| Changing the current page location | Submitting a form |
| Opening a new tab | Opening a modal |

## Implementation Checklist

- [ ] Use `<a href="...">` for all navigation
- [ ] Every link has a meaningful, descriptive text label
- [ ] Icon-only links have `aria-label` with the link's purpose
- [ ] Links that open in a new tab include a visible or `aria-label` notice
- [ ] Custom `role="link"` elements implement keyboard activation (`Enter`) and navigation manually
- [ ] Same-page anchor targets are focusable (natively or via `tabindex="-1"`)
- [ ] No generic labels like "here", "click here", "learn more" without additional context
