# Tooltip

> A popup that displays supplementary information related to an element when it receives focus or is hovered. Used for form field hints and icon button labels.

Source: https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/

> **Note:** This pattern is marked as a work-in-progress by the APG task force. Treat these rules as best-current-practice.

## Roles & Attributes

| Element | Role / Attribute | Notes |
|---------|-----------------|-------|
| Tooltip container | `role="tooltip"` | **Must** |
| Tooltip container | unique `id` | **Must** — referenced by trigger |
| Trigger element | `aria-describedby="tooltipId"` | **Must** — links trigger to tooltip |

## Keyboard Interactions

| Key | Action |
|-----|--------|
| `Escape` | Dismiss the tooltip |

## Focus Management

- Focus **stays on the trigger element** while the tooltip is visible.
- When the trigger loses focus, the tooltip dismisses.
- When the trigger is hovered, the tooltip remains visible as long as the cursor is over the trigger or the tooltip itself.

## Screen Reader Behavior

- `aria-describedby` causes the tooltip content to be announced as a **description** of the trigger — after the trigger's own label.
- The tooltip does not interrupt the user; it supplements the focused element's label.
- Tooltip content should be concise text — not complex markup.

## Tooltip vs `aria-label`

| Use **tooltip** (`role="tooltip"` + `aria-describedby`) when | Use `aria-label` when |
|--------------------------------------------------------------|----------------------|
| Supplementary info beyond the button/field label | Replacing a missing or icon-only label |
| Content should be visible on hover/focus | No visible tooltip is needed |

## Design Rules

- Tooltip must be **dismissible** — `Escape` must always close it.
- Tooltip must not contain interactive elements (links, buttons) — use a [Dialog](dialog.md) instead.
- Tooltip should appear after a short delay (300–500 ms) to avoid noise during pointer movement.
- Tooltip content must remain accessible when zoom is ≥ 200% and must not disappear when the pointer moves from trigger to tooltip.

## Implementation Checklist

- [ ] Tooltip container has `role="tooltip"` and a unique `id`
- [ ] Trigger element has `aria-describedby` pointing to the tooltip `id`
- [ ] Tooltip is shown on both `focus` and `mouseenter`
- [ ] Tooltip is dismissed on `blur`, `mouseleave`, and `Escape`
- [ ] Focus remains on the trigger while tooltip is open
- [ ] Tooltip contains plain text only (no interactive elements)
- [ ] Tooltip does not disappear when pointer moves from trigger to tooltip
- [ ] Tooltip does not contain the only accessible name of the trigger — if it does, use `aria-label` instead
