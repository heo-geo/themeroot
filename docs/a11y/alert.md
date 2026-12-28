# Alert

> A live region that displays brief, important messages without interrupting the user's current task.

Source: https://www.w3.org/WAI/ARIA/apg/patterns/alert/

## Roles & Attributes

| Element | Role / Attribute | Notes |
|---------|-----------------|-------|
| Alert container | `role="alert"` | **Must** — implies `aria-live="assertive"` and `aria-atomic="true"` |

No keyboard interactions or special attributes beyond the role itself.

## Keyboard Interactions

None — alerts are passive and must not affect keyboard focus.

Use the [Dialog](dialog.md) pattern instead when user action is required.

## Focus Management

- **Must not** move focus to the alert.
- The user's current focus position must remain unchanged when an alert appears.

## Screen Reader Behavior

- `role="alert"` triggers an immediate announcement on most screen readers (equivalent to `aria-live="assertive"`).
- The entire content of the alert container is read aloud when it changes.
- Alerts that exist in the DOM before the page finishes loading are **not** announced — inject alert content dynamically.
- Some operating systems may also trigger a system alert sound.

## Critical Design Rules

- **Do not** auto-dismiss alerts — violates WCAG 2.2.3 (No Timing).
- Minimize alert frequency — excessive alerts cause cognitive overload (WCAG 2.2.4).
- Keep alert text concise; `aria-atomic="true"` means the full container is re-read on any change.

## Implementation Checklist

- [ ] Alert container has `role="alert"` in the DOM before content is injected
- [ ] Alert content is injected dynamically (not rendered on page load)
- [ ] Alert does not steal focus
- [ ] Alert does not auto-dismiss
- [ ] Alert text is short and self-contained (the entire container is re-read on update)
- [ ] Critical/destructive messages that require a response use [dialog.md](dialog.md) instead
