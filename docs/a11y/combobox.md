# Combobox

> An input widget with an associated popup that helps users set a value. Common for search with suggestions, country selectors, and filtered dropdowns.

Source: https://www.w3.org/WAI/ARIA/apg/patterns/combobox/

## Roles & Attributes

### Input element

| Attribute | Value | Notes |
|-----------|-------|-------|
| `role` | `combobox` | **Must** |
| `aria-expanded` | `"true"` / `"false"` | **Must** — reflects popup visibility |
| `aria-controls` | popup element `id` | **Must** — valid even when popup is hidden |
| `aria-autocomplete` | `"none"` / `"list"` / `"both"` | **Must** — reflects autocomplete type |
| `aria-haspopup` | `"listbox"` / `"grid"` / `"tree"` / `"dialog"` | Required only for non-listbox popups |
| `aria-activedescendant` | focused option `id` | **Must** when popup is open and focus stays on input |
| `aria-label` or `aria-labelledby` | — | **Must** |

### Popup (listbox)

| Attribute | Value | Notes |
|-----------|-------|-------|
| `role` | `listbox` | Most common popup type |
| Options | `role="option"` | Each suggestion |
| Selected option | `aria-selected="true"` | Active suggestion |

## Keyboard Interactions

### Input focus

| Key | Action |
|-----|--------|
| `Down Arrow` | Open popup; move focus into it |
| `Up Arrow` | Open popup; focus last option (optional) |
| `Alt+Down Arrow` | Open popup without moving focus |
| `Alt+Up Arrow` | Close popup or return focus to input |
| `Escape` | Close popup; optionally clear input |
| `Enter` | Accept selected suggestion |
| Printable characters | Type to filter suggestions |

### Listbox popup focus

| Key | Action |
|-----|--------|
| `Enter` | Accept focused option; close popup |
| `Escape` | Close popup; return focus to input |
| `Down Arrow` | Move to next option |
| `Up Arrow` | Move to previous option |
| `Home` / `End` | Move to first / last option (optional) |
| Printable character | Type-ahead to matching option |

## Focus Management

- **DOM focus stays on the input** at all times when popup is a listbox, grid, or tree.
- `aria-activedescendant` on the input tracks the highlighted popup option for assistive technology.
- Focus moves into the popup only when popup type is `dialog`.
- When popup closes (via `Escape` or selection), focus returns to the input.
- The popup trigger button (if any) must not be in the page tab sequence.

## Screen Reader Behavior

- On focus: announces input name and current value.
- On popup open: announces popup role and number of available options (if set).
- On option change: announces the highlighted option's label.
- `aria-autocomplete="both"` inline completion string is announced as it appears.

## Implementation Checklist

- [ ] Input has `role="combobox"`, `aria-expanded`, `aria-controls`, and `aria-autocomplete`
- [ ] `aria-activedescendant` on the input references the currently highlighted option `id`
- [ ] Popup element has `role="listbox"` (or appropriate popup role)
- [ ] Each option has `role="option"` and a unique `id`
- [ ] `aria-selected="true"` is set on the active option
- [ ] DOM focus remains on the input during listbox navigation
- [ ] Keyboard interactions for both input and popup are fully implemented
- [ ] Popup is dismissed on `Escape` and focus returns to input
