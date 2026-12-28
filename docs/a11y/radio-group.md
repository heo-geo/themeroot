# Radio Group

> A set of checkable buttons where only one can be checked at a time. Common for variant selectors (size, color) and option pickers.

Source: https://www.w3.org/WAI/ARIA/apg/patterns/radio/

## Roles & Attributes

### Group container

| Attribute | Value | Notes |
|-----------|-------|-------|
| Element | `<fieldset>` + `<legend>` | **Strongly preferred** for native HTML |
| Custom | `role="radiogroup"` | When `<fieldset>` is not possible |
| `aria-labelledby` or `aria-label` | — | **Must** — names the group |
| `aria-describedby` | — | For supplementary information |

### Individual radio buttons

| Attribute | Value | Notes |
|-----------|-------|-------|
| Element | `<input type="radio">` | **Strongly preferred** |
| Custom | `role="radio"` | When native input is not possible |
| `aria-checked` | `"true"` / `"false"` | **Must** for custom; native `checked` handles this |
| Label | text content / `aria-labelledby` / `aria-label` | **Must** |
| `aria-describedby` | — | For per-option supplementary info |

## Keyboard Interactions

### Standard radio group (not inside a toolbar)

| Key | Action |
|-----|--------|
| `Tab` | Enter group — focus the **checked** button; if none checked, focus the **first** button |
| `Shift+Tab` | Leave group |
| `Space` | Check the focused button (if unchecked) |
| `Right Arrow` / `Down Arrow` | Move to next button, check it, uncheck previous; wraps to first |
| `Left Arrow` / `Up Arrow` | Move to previous button, check it, uncheck previous; wraps to last |

### Inside a toolbar

| Key | Action |
|-----|--------|
| `Space` / `Enter` | Check focused button only if currently unchecked |
| `Right Arrow` | Next button in group, or next toolbar element if last button |
| `Left Arrow` | Previous button in group, or previous toolbar element if first button |
| `Down Arrow` | Cycle to next button (optional, wraps) |
| `Up Arrow` | Cycle to previous button (optional, wraps) |

## Focus Management

- The entire group receives a **single tab stop** — only one button is in the tab sequence at a time (roving tabindex).
- Arrow keys change both focus and selection (standard mode).
- Arrow keys change focus without selection (toolbar mode, selection requires `Space`/`Enter`).
- Focus wraps at group boundaries.

## Screen Reader Behavior

- Group label is announced when entering the group.
- Each button's label and checked state are announced on focus.
- State change is announced immediately on activation.

## Implementation Checklist

- [ ] Use native `<input type="radio">` inside `<fieldset>` + `<legend>` whenever possible
- [ ] Custom radio group uses `role="radiogroup"` with a label
- [ ] Only one radio per group is in the tab sequence (roving tabindex via `tabindex="0"` / `tabindex="-1"`)
- [ ] Arrow keys move focus and check the new option
- [ ] Focus wraps at the first and last item
- [ ] Initially checked option (or first option) has `tabindex="0"`; all others have `tabindex="-1"`
- [ ] `aria-checked` is updated on every state change (custom implementation only)
