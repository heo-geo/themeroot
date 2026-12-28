# Carousel

> A widget that presents a set of items sequentially, showing one or more at a time, with controls to advance or reverse rotation.

Source: https://www.w3.org/WAI/ARIA/apg/patterns/carousel/

## Roles & Attributes

### Container

| Attribute | Value | Notes |
|-----------|-------|-------|
| `role` | `region` or `group` | **Must** |
| `aria-roledescription` | `"carousel"` | **Must** — announces widget type to screen readers |
| `aria-label` or `aria-labelledby` | e.g. `"Product images"` | **Must** |

### Slides

| Attribute | Value | Notes |
|-----------|-------|-------|
| `role` | `group` | Basic carousel |
| `aria-roledescription` | `"slide"` | **Must** for basic; omit for tabbed variant |
| `aria-label` | e.g. `"1 of 5"` or slide title | **Must** |

### Controls (rotation, prev, next)

| Attribute | Value | Notes |
|-----------|-------|-------|
| Element | Native `<button>` | **Must** |
| Rotation control label | Changes dynamically | e.g. `"Stop slide rotation"` / `"Start slide rotation"` |

### Live region (non-rotating)

```html
<div aria-live="polite" aria-atomic="true">...</div>
```

Auto-rotating carousels: use `aria-live="off"` — live announcements during auto-rotation are disorienting.

## Keyboard Interactions

| Key | Action |
|-----|--------|
| `Tab` / `Shift+Tab` | Navigate through carousel controls in page tab order |
| Button activation | Rotate slides or jump to a specific slide |

Controls follow the [button.md](button.md) pattern.

## Focus Management

- Rotation control **must** be the first control in tab sequence.
- Auto-rotation **must stop** when keyboard focus enters the carousel container.
- Auto-rotation **must not resume** unless the user explicitly re-activates it.

## Off-screen Slides & Pointer Input (this theme)

Implemented in `src/core/utils/accessibility/` and wired up by the `tr-slider`
custom element (`src/core/custom-elements/slider/index.ts`):

- **`swiper-slides-tabs.ts`** — slides entirely off-screen get `inert`; partially
  visible slides that aren't fully in view (e.g. a peeking card at 1.5 per view)
  keep pointer access but get `aria-hidden` and leave the Tab order. Original
  `tabindex` values are stored and restored. Runs on init, slide change, `resize`
  and `breakpoint` (visibility changes with `slidesPerView`).
- **`swiper-trackpad-swipe.ts`** — a horizontal two-finger trackpad swipe moves
  one slide. Passive listener, never `preventDefault` (Swiper's Mousewheel module
  latches the gesture in WebKit and blocks vertical page scroll); one slide per
  swipe. The momentum tail never counts again, but a quick follow-up swipe
  does — it's recognised by the delta rising again after decaying, since
  there is no pause between the two. Stops autoplay, like a drag.

## Screen Reader Behavior

- `aria-roledescription="carousel"` on the container causes screen readers to announce the widget type.
- `aria-roledescription="slide"` on each slide item provides context for position announcements.
- Slide position ("3 of 10") should be included in the slide label when slides have no unique names.
- Non-rotating carousels: use `aria-live="polite"` so slide changes are announced after the user finishes their current interaction.
- Auto-rotating carousels: use `aria-live="off"` to prevent continuous interruptions.

## Implementation Checklist

- [ ] Container has `role="region"` (or `group`), `aria-roledescription="carousel"`, and an accessible name
- [ ] Each slide has `role="group"`, `aria-roledescription="slide"`, and a label (e.g. "2 of 5")
- [ ] Rotation, previous, and next controls are native `<button>` elements
- [ ] Rotation button label updates dynamically to reflect current state
- [ ] Rotation control is first in the carousel's tab sequence
- [ ] Auto-rotation stops immediately when focus enters the carousel
- [ ] Auto-rotation only resumes on explicit user activation
- [ ] `aria-live` is set to `"polite"` (manual) or `"off"` (auto-rotating)
- [ ] Off-screen slides are `inert`; partially visible ones are out of the Tab order but still tappable
- [ ] A horizontal trackpad swipe changes slides without blocking vertical page scroll
