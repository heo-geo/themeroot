# Button

> An interactive control that triggers an action or event when activated.

Source: https://www.w3.org/WAI/ARIA/apg/patterns/button/

## Roles & Attributes

| Element | Role / Attribute | Notes |
|---------|-----------------|-------|
| Button element | Native `<button>` | **Strongly preferred** over `role="button"` |
| Non-button trigger | `role="button"` | Only when `<button>` is not possible |
| Button | `aria-label` | When button has no visible text (icon-only) |
| Button | `aria-labelledby` | When label comes from another element |
| Button | `aria-describedby` | Links to supplementary description |
| Button | `aria-disabled="true"` | When action is unavailable — keep focusable |
| Toggle button | `aria-pressed="true\|false"` | **Must** for toggle state |
| Menu trigger | `aria-haspopup="menu"` | When button opens a menu |

## Keyboard Interactions

| Key | Action |
|-----|--------|
| `Enter` | Activate button |
| `Space` | Activate button |

## Focus Management

Focus behavior after activation depends on context:

| Outcome | Focus destination |
|---------|-----------------|
| Opens a dialog | First focusable element inside dialog |
| Closes a dialog | The button that triggered the dialog (if still present) |
| No context change | Remains on the button |
| Navigates to a new step | Start of new content |
| Activated via keyboard shortcut | Stays in the user's original location |

## Screen Reader Behavior

- Native `<button>` announces role automatically.
- `role="button"` on a `<div>` or `<span>` requires manual `tabindex="0"` and keyboard event listeners.
- Toggle buttons: the label **must not change** when state toggles — change `aria-pressed` instead. Screen reader announces e.g. "Mute, toggle button, pressed."
- `aria-disabled="true"` keeps the button reachable but communicates it is inactive — do not use `disabled` attribute when you need focus to reach the button.

## Implementation Checklist

- [ ] Use native `<button type="button">` (or `type="submit"` / `type="reset"`)
- [ ] Icon-only buttons have `aria-label` describing the action
- [ ] Toggle buttons have `aria-pressed` updated on every state change
- [ ] Menu-trigger buttons have `aria-haspopup` and `aria-expanded`
- [ ] Disabled buttons use `aria-disabled="true"` (not `disabled`) if focus must be reachable
- [ ] Focus is moved correctly after activation (see table above)
- [ ] No `<div>` or `<a>` used as a button without full keyboard + ARIA implementation
