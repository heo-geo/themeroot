# Dialog (Modal)

> A window overlaid on the primary content that requires the user to interact with it before returning to the main page. Common for quick view, cart drawer, size guides.

Source: https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/

## Roles & Attributes

| Element | Role / Attribute | Notes |
|---------|-----------------|-------|
| Dialog container | `role="dialog"` | **Must** |
| Dialog container | `aria-modal="true"` | **Must** — signals to AT that content outside is inert |
| Dialog container | `aria-labelledby="titleId"` | **Must** — points to visible dialog title |
| Dialog container | `aria-label` | Alternative when no visible title |
| Dialog container | `aria-describedby` | **Should** — points to brief description; avoid for complex/structured content |

Only set `aria-modal="true"` when the implementation also makes outside content inert (via `inert` attribute or equivalent).

## Keyboard Interactions

| Key | Action |
|-----|--------|
| `Tab` | Move to next focusable element; **wraps** from last to first |
| `Shift+Tab` | Move to previous focusable element; **wraps** from first to last |
| `Escape` | Close the dialog |

## Focus Management

### On open

- Focus **must** move inside the dialog immediately.
- Default: first focusable element.
- Prefer a static element (`tabindex="-1"`) as the initial focus target when:
  - Dialog content is large or has a complex structure (headings, lists)
  - The first actionable element is a destructive action
  - Context requires reading before acting (e.g. a warning)

### On close

- Focus **must** return to the element that triggered the dialog.
- If the trigger no longer exists, move focus to the element that best supports the user's next logical action.

### Focus trap

- `Tab` and `Shift+Tab` **must not** leave the dialog while it is open.
- Implement focus trapping manually or via the `inert` attribute on the background.

## Screen Reader Behavior

- On open: screen reader announces the dialog title (via `aria-labelledby`), then the description (via `aria-describedby`), then the initially focused element — all as a unit.
- `aria-describedby` should only reference simple, flat text; avoid pointing to elements with structural markup (lists, headings).
- `aria-modal="true"` prevents some screen readers from reading content outside the dialog.

## Implementation Checklist

- [ ] Container has `role="dialog"`, `aria-modal="true"`, and either `aria-labelledby` or `aria-label`
- [ ] Visible title element `id` matches `aria-labelledby` value
- [ ] Focus moves into dialog on open
- [ ] Focus trap is active (`Tab` wraps within dialog)
- [ ] `Escape` closes the dialog
- [ ] Focus returns to trigger element on close
- [ ] Background content is made inert (via `inert` attribute or JS equivalent)
- [ ] If using `aria-describedby`, the referenced element contains only plain text
