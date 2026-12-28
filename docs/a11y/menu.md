# Menu and Menubar

> A list of choices, actions, or functions presented as a persistent bar (menubar) or a popup (menu). Used for site navigation and action menus.

Source: https://www.w3.org/WAI/ARIA/apg/patterns/menu/

## Roles & Attributes

### Containers

| Element | Role | Notes |
|---------|------|-------|
| Persistent horizontal bar | `menubar` | Typically the primary nav |
| Popup / submenu | `menu` | Child of a `menuitem` with `aria-haspopup` |
| Menu / menubar | `aria-label` or `aria-labelledby` | **Must** |
| Menu / menubar | `aria-orientation` | `"horizontal"` (menubar) / `"vertical"` (menu, default) |

### Items

| Element | Role | Use when |
|---------|------|----------|
| Standard action | `menuitem` | Default choice |
| Toggleable item | `menuitemcheckbox` | On/off setting |
| Mutually exclusive item | `menuitemradio` | One-of-many setting |

### Item attributes

| Attribute | Value | Notes |
|-----------|-------|-------|
| `aria-haspopup` | `"menu"` or `"true"` | **Must** on items with submenus |
| `aria-expanded` | `"true"` / `"false"` | **Must** on items with submenus |
| `aria-checked` | `"true"` / `"false"` | **Must** for `menuitemcheckbox` / `menuitemradio` |
| `aria-disabled` | `"true"` | When item is inactive — keep it focusable |

## Keyboard Interactions

| Key | Action |
|-----|--------|
| `Enter` | Activate menuitem; open submenu |
| `Space` | Activate; toggle checkbox/radio state |
| `Down Arrow` | Next item (wraps); open submenu from menubar |
| `Up Arrow` | Previous item (wraps); open submenu from last item (optional) |
| `Right Arrow` | Next menubar item; open submenu; move right in submenus |
| `Left Arrow` | Previous menubar item; close submenu; move left in submenus |
| `Home` / `End` | First / last item (when wrapping is not supported) |
| Printable character | Move focus to next item starting with that character |
| `Escape` | Close menu; return focus to invoking element |
| `Tab` / `Shift+Tab` | Exit menu entirely; move to next/previous page element |

## Focus Management

- When a menu opens or menubar receives focus → focus **must** move to the **first** `menuitem`.
- `Tab` / `Shift+Tab` exit the menu entirely — they do not cycle through items.
- Arrow keys cycle through items within the menu (composite widget).
- Disabled items remain focusable but cannot be activated.
- Separator elements (`role="separator"`) are not focusable.
- Use either `tabindex` management (roving tabindex) or `aria-activedescendant` for internal focus control.

## Screen Reader Behavior

- Menubar role and orientation are announced on entry.
- `aria-haspopup` causes screen reader to announce "has submenu".
- `aria-expanded` state is announced with the parent item.
- `aria-checked` state is announced for checkbox and radio items.

## Implementation Checklist

- [ ] Navigation uses `role="menubar"` (horizontal) or `role="menu"` (popup)
- [ ] Each item uses the correct role: `menuitem`, `menuitemcheckbox`, or `menuitemradio`
- [ ] Items with submenus have `aria-haspopup="menu"` and `aria-expanded`
- [ ] `aria-expanded` is updated to `"true"` when submenu is open, `"false"` when closed
- [ ] All keyboard interactions are implemented (arrow keys, `Home/End`, `Escape`, printable characters)
- [ ] Focus moves to first item when menu opens
- [ ] `Tab` exits the menu, not cycles through it
- [ ] Separators use `role="separator"` and are excluded from focus
