# Checkbox

> A dual-state (or tri-state) widget that allows the user to toggle a selection on or off.

Source: https://www.w3.org/WAI/ARIA/apg/patterns/checkbox/

## Roles & Attributes

### Single checkbox

| Element | Role / Attribute | Notes |
|---------|-----------------|-------|
| Checkbox | Native `<input type="checkbox">` | **Strongly preferred** |
| Custom element | `role="checkbox"` | Only when native input is not possible |
| Checkbox | `aria-checked="true\|false"` | **Must** for custom; native `checked` attribute handles this automatically |
| Checkbox | `aria-checked="mixed"` | Tri-state only — partially checked parent |
| Checkbox | `aria-label` or `aria-labelledby` | **Must** when no visible `<label>` |
| Checkbox | `aria-describedby` | For supplementary description |

### Grouped checkboxes

| Element | Role / Attribute | Notes |
|---------|-----------------|-------|
| Group container | `role="group"` | Or use native `<fieldset>` |
| Group | `aria-labelledby` or `aria-label` | **Must** — names the group |

## Keyboard Interactions

| Key | Action |
|-----|--------|
| `Space` | Toggle checkbox state |

Standard `Tab` / `Shift+Tab` moves between checkboxes.

## Focus Management

Each checkbox is individually focusable. No roving tabindex needed — each item is reachable via `Tab`.

## Screen Reader Behavior

- State is announced as "checked", "not checked", or "mixed" based on `aria-checked` (or native `checked`).
- Grouped checkboxes: screen readers announce the group label when entering the group, then each individual checkbox label.

## Implementation Checklist

- [ ] Use native `<input type="checkbox">` with a `<label>` whenever possible
- [ ] Custom checkbox has `role="checkbox"` and `aria-checked` updated on every toggle
- [ ] Tri-state parent checkbox uses `aria-checked="mixed"` correctly
- [ ] Related checkboxes are wrapped in `<fieldset>` + `<legend>` (or `role="group"` + `aria-labelledby`)
- [ ] Hidden state uses `display: none` or `hidden` — not CSS visibility tricks that keep the element in the tab order
