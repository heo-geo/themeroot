# Disclosure (Show/Hide)

> A button that controls the visibility of a section of content. Simpler than Accordion — a single toggle without the heading structure requirement.

Source: https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/

## Roles & Attributes

| Element | Role / Attribute | Notes |
|---------|-----------------|-------|
| Toggle button | Native `<button>` | **Strongly preferred** |
| Toggle button | `aria-expanded="true\|false"` | **Must** — reflects content visibility |
| Toggle button | `aria-controls="contentId"` | **Should** — links button to the controlled element |

## Keyboard Interactions

| Key | Action |
|-----|--------|
| `Enter` | Toggle content visibility |
| `Space` | Toggle content visibility |

Standard `Tab` / `Shift+Tab` for navigation between focusable elements.

## Focus Management

- Focus remains on the button after toggling.
- No focus trapping or movement required.

## Screen Reader Behavior

- `aria-expanded` state is announced with the button label, e.g. "Show shipping details, collapsed, button".
- State change is announced immediately when the button is activated.
- `aria-controls` allows some AT to navigate directly to the controlled content.

## Disclosure vs Accordion

Use **Disclosure** when:
- A single, standalone show/hide toggle is needed
- No heading structure is required

Use **[Accordion](accordion.md)** when:
- Multiple collapsible panels with heading elements are grouped together

## Implementation Checklist

- [ ] Control is a native `<button>` (or has `role="button"` with `tabindex="0"`)
- [ ] Button has `aria-expanded` updated on every state change
- [ ] Button has `aria-controls` pointing to the content element's `id`
- [ ] Hidden content uses `hidden` attribute or `display: none` (removes it from tab order)
- [ ] Button label clearly describes what will be revealed (e.g. "Show return policy")
- [ ] Visual indicator (arrow/chevron) complements the ARIA state — does not replace it
