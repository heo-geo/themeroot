# Accordion

> Vertically stacked set of interactive headings that each control a collapsible content panel.

Source: https://www.w3.org/WAI/ARIA/apg/patterns/accordion/

## Roles & Attributes

| Element | Role / Attribute | Notes |
|---------|-----------------|-------|
| Header button | `role="button"` | Native `<button>` preferred |
| Header wrapper | `role="heading"` + `aria-level` | Reflect document hierarchy |
| Button | `aria-expanded="true\|false"` | **Must** — reflects panel state |
| Button | `aria-controls="panelId"` | **Must** — links button to panel |
| Button | `aria-disabled="true"` | When panel cannot be collapsed |
| Panel | `role="region"` | **Should** when panel contains headings or nested accordions |
| Panel | `aria-labelledby="buttonId"` | **Must** when `role="region"` is used |

## Keyboard Interactions

| Key | Action |
|-----|--------|
| `Enter` / `Space` | Toggle panel open/closed |
| `Tab` | Move to next focusable element in page order |
| `Shift+Tab` | Move to previous focusable element |
| `Down Arrow` | Move focus to next accordion header (optional) |
| `Up Arrow` | Move focus to previous accordion header (optional) |
| `Home` | Move focus to first accordion header (optional) |
| `End` | Move focus to last accordion header (optional) |

## Focus Management

- No focus trapping — all focusable elements remain in normal page tab sequence.
- Arrow key navigation is optional but recommended for keyboard-heavy UIs.

## Screen Reader Behavior

- `aria-expanded` state is announced on focus and on change.
- `role="region"` + `aria-labelledby` allows users to navigate panels as landmarks — limit use to ≤ 6 panels per page to avoid landmark overload.
- Panels present before page load are not announced; only dynamic state changes are.

## Implementation Checklist

- [ ] Each header uses a native `<button>` (or `role="button"` on a non-button element)
- [ ] Button has `aria-expanded` reflecting current state
- [ ] Button has `aria-controls` pointing to panel `id`
- [ ] Panel `id` matches `aria-controls` value
- [ ] Heading hierarchy (`h2`, `h3`, etc.) reflects page structure — button lives *inside* the heading
- [ ] If `role="region"` is used, panel has `aria-labelledby` pointing to the button
- [ ] Hidden panels are hidden via `hidden` attribute or `display: none` (not just `visibility: hidden`)
- [ ] Only one panel forced open? Add `aria-disabled="true"` to its button
