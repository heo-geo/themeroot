# Menu Button

> A button that opens a menu. Combines the [Button](button.md) and [Menu](menu.md) patterns.

Source: https://www.w3.org/WAI/ARIA/apg/patterns/menubutton/

## Roles & Attributes

### Button

| Attribute | Value | Notes |
|-----------|-------|-------|
| Element | Native `<button>` | **Must** |
| `aria-haspopup` | `"menu"` or `"true"` | **Must** — signals a menu will appear |
| `aria-expanded` | `"true"` / `"false"` | **Must** — reflects menu visibility |
| `aria-controls` | menu element `id` | **Should** |

### Menu container

| Attribute | Value | Notes |
|-----------|-------|-------|
| `role` | `menu` | **Must** |

Menu items follow the [menu.md](menu.md) pattern (`role="menuitem"` etc.).

## Keyboard Interactions

### On the button (menu closed)

| Key | Action |
|-----|--------|
| `Enter` | Open menu; focus **first** item |
| `Space` | Open menu; focus **first** item |
| `Down Arrow` | Open menu; focus **first** item (optional) |
| `Up Arrow` | Open menu; focus **last** item (optional) |

### Once menu is open

All keyboard interactions follow the [menu.md](menu.md) pattern, including `Escape` to close and return focus to the button.

## Focus Management

- Button activation (`Enter` / `Space`) immediately moves focus to the **first menu item**.
- `Escape` closes the menu and returns focus to the button.
- When a menu item is activated, focus returns to the button (or navigates away if the action changes the page).

## Screen Reader Behavior

- `aria-haspopup="menu"` causes screen reader to announce "has popup, menu".
- `aria-expanded="false"` is announced as "collapsed".
- `aria-expanded="true"` is announced as "expanded".
- The button accessible name should describe what the menu does, not just "menu".

## Implementation Checklist

- [ ] Trigger is a native `<button>`
- [ ] Button has `aria-haspopup="menu"` and `aria-expanded`
- [ ] `aria-expanded` toggles between `"true"` and `"false"` on open/close
- [ ] Menu container has `role="menu"` and is owned by or referenced from the button
- [ ] `Enter` and `Space` open the menu and focus the first item
- [ ] Optional: `Down Arrow` opens to first item, `Up Arrow` opens to last item
- [ ] `Escape` closes menu and returns focus to button
- [ ] Menu items follow the [menu.md](menu.md) keyboard pattern
