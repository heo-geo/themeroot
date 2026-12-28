# Listbox

> A widget that presents a list of options allowing single or multiple selection. Used for variant selectors, sort dropdowns, filter options.

Source: https://www.w3.org/WAI/ARIA/apg/patterns/listbox/

## Roles & Attributes

### Container

| Attribute | Value | Notes |
|-----------|-------|-------|
| `role` | `listbox` | **Must** |
| `aria-label` or `aria-labelledby` | — | **Must** |
| `aria-multiselectable` | `"true"` | **Must** for multi-select; defaults to single-select |
| `aria-orientation` | `"horizontal"` | Only for horizontal layout; default is vertical |
| `aria-activedescendant` | focused option `id` | Alternative to moving DOM focus into options |

### Options

| Attribute | Value | Notes |
|-----------|-------|-------|
| `role` | `option` | **Must** on each option |
| `aria-selected` | `"true"` / `"false"` | **Must** — reflects selection state |
| `aria-setsize` / `aria-posinset` | numbers | **Must** when loading options dynamically |

## Keyboard Interactions

### Single-select (selection follows focus)

| Key | Action |
|-----|--------|
| `Down Arrow` | Move focus to next option |
| `Up Arrow` | Move focus to previous option |
| `Home` | Move focus to first option |
| `End` | Move focus to last option |
| Printable character | Jump to next option starting with that character |

### Multi-select

| Key | Action |
|-----|--------|
| `Space` | Toggle selection of focused option |
| `Shift+Down/Up Arrow` | Move focus and extend selection (optional) |
| `Control+Down/Up Arrow` | Move focus without changing selection |
| `Control+A` | Select / deselect all options (optional) |

## Focus Management

- **Single-select**: focus first option on open; optionally auto-select it.
- **Multi-select**: focus first option on open; do not auto-select.
- DOM focus moves directly to `role="option"` elements, **or** stays on the `role="listbox"` with `aria-activedescendant` tracking the active option.
- Focus and selection are distinct — do not conflate them in multi-select mode.

## Screen Reader Behavior

- Each option name is read as a single unit — avoid embedding headings or links inside `role="option"`.
- Avoid repetitive option name prefixes (e.g. "Color: Red", "Color: Blue") — use a group label instead.
- For dynamic loading, `aria-setsize` and `aria-posinset` communicate total list size.

## Implementation Checklist

- [ ] Container has `role="listbox"` and an accessible label
- [ ] Each option has `role="option"` and `aria-selected`
- [ ] Multi-select listbox has `aria-multiselectable="true"`
- [ ] All keyboard interactions are implemented
- [ ] `Home` / `End` keys work (recommended when list has ≥ 5 options)
- [ ] No semantic elements (headings, links) inside `role="option"`
- [ ] For dynamic content: `aria-setsize` and `aria-posinset` are set correctly
