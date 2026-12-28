# Switch

> A widget that allows the user to choose between two mutually exclusive states: on and off. Similar to a checkbox but semantically represents a power toggle rather than a selection.

Source: https://www.w3.org/WAI/ARIA/apg/patterns/switch/

## Roles & Attributes

| Element | Role / Attribute | Notes |
|---------|-----------------|-------|
| Switch element | `role="switch"` | **Must** |
| Switch | `aria-checked="true"` | **Must** when on |
| Switch | `aria-checked="false"` | **Must** when off |
| Switch | `aria-label` or `aria-labelledby` | **Must** — visible text content also acceptable |
| Switch | `aria-describedby` | For supplementary description |

### Grouped switches

| Element | Role / Attribute | Notes |
|---------|-----------------|-------|
| Group container | `role="group"` + `aria-labelledby` | Or native `<fieldset>` + `<legend>` |

### HTML alternative

Using `<input type="checkbox">` with `role="switch"` is valid and retains native keyboard behavior.

## Keyboard Interactions

| Key | Action |
|-----|--------|
| `Space` | Toggle switch state |
| `Enter` | Toggle switch state (optional) |

## Focus Management

- Standard focus — no roving tabindex needed.
- Focus remains on the switch after toggling.

## Screen Reader Behavior

- `role="switch"` causes screen readers to announce "on" / "off" instead of "checked" / "not checked".
- Provides a more natural reading than `role="checkbox"` for power-state toggles.
- State change is announced immediately on activation.

## Switch vs Checkbox

| Use **Switch** when | Use **[Checkbox](checkbox.md)** when |
|--------------------|--------------------------------------|
| Toggling a live system state (e.g. notifications on/off) | Selecting an item in a list |
| Effect is immediate without a "Save" step | State is submitted with a form |

## Implementation Checklist

- [ ] Element has `role="switch"` and `aria-checked` updated on every toggle
- [ ] Switch has an accessible name (label text, `aria-label`, or `aria-labelledby`)
- [ ] `Space` toggles the switch
- [ ] Visual state change (e.g. track color, thumb position) matches `aria-checked`
- [ ] If multiple related switches are grouped, wrap in `role="group"` with a group label
- [ ] Effect happens immediately (or clarify delay in the label)
