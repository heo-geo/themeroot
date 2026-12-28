# Tabs

> A set of layered sections of content, known as tab panels, where only one panel is displayed at a time. Common for product description / reviews / shipping info.

Source: https://www.w3.org/WAI/ARIA/apg/patterns/tabs/

## Roles & Attributes

### Tab list container

| Attribute | Value | Notes |
|-----------|-------|-------|
| `role` | `tablist` | **Must** |
| `aria-label` or `aria-labelledby` | e.g. `"Product information"` | **Should** |
| `aria-orientation` | `"vertical"` | Only for vertical tab lists; default is horizontal |

### Individual tabs

| Attribute | Value | Notes |
|-----------|-------|-------|
| `role` | `tab` | **Must** — contained within `tablist` |
| `aria-selected` | `"true"` / `"false"` | **Must** |
| `aria-controls` | tabpanel `id` | **Must** — references the controlled panel |
| `tabindex` | `"0"` (active) / `"-1"` (inactive) | **Must** — roving tabindex pattern |

### Tab panels

| Attribute | Value | Notes |
|-----------|-------|-------|
| `role` | `tabpanel` | **Must** |
| `aria-labelledby` | tab `id` | **Must** — references the controlling tab |
| `tabindex` | `"0"` | **Must** when panel has no focusable content |

## Keyboard Interactions

| Key | Action |
|-----|--------|
| `Tab` | Enter tablist on active tab; exit tablist to next page element |
| `Left Arrow` (horizontal) | Focus previous tab; wraps to last |
| `Right Arrow` (horizontal) | Focus next tab; wraps to first |
| `Up Arrow` (vertical) | Focus previous tab |
| `Down Arrow` (vertical) | Focus next tab |
| `Space` or `Enter` | Activate focused tab (when not auto-activated) |
| `Home` | Focus first tab |
| `End` | Focus last tab |
| `Delete` | Close tab (optional feature) |

## Focus Management

### Activation modes

**Automatic (recommended):** Tab panel activates as focus moves between tabs (no `Space`/`Enter` needed). Use when panel content loads without latency.

**Manual:** Focus moves without activating. User presses `Space`/`Enter` to activate. Use when panel loading has noticeable delay.

### Roving tabindex

- Active tab: `tabindex="0"` — in the page tab sequence.
- Inactive tabs: `tabindex="-1"` — reachable only via arrow keys.
- Tab panel: `tabindex="0"` when it has no focusable content (makes panel reachable).

### On delete

- Focus moves to the next tab; if last tab was deleted, focus moves to the previous tab.

## Screen Reader Behavior

- Entering the tablist announces the tab list label, the active tab, and its position (e.g. "Product information tabs, Description tab, 1 of 3").
- `aria-selected="true"` announces the active tab.
- Tab panel label is derived from `aria-labelledby` pointing to the tab.

## Implementation Checklist

- [ ] `role="tablist"` wrapper with an accessible label
- [ ] Each tab has `role="tab"`, `aria-selected`, `aria-controls`, and roving `tabindex`
- [ ] Each panel has `role="tabpanel"`, `aria-labelledby`, and `tabindex="0"` (if no inner focusable element)
- [ ] Arrow keys cycle through tabs (with wrapping)
- [ ] `Home` / `End` jump to first / last tab
- [ ] `Tab` exits the tablist (not cycles through tabs)
- [ ] Inactive panels are hidden (`hidden` attribute or `display: none`)
- [ ] Activation mode (automatic vs manual) chosen based on panel load time
