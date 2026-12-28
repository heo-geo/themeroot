# Slider

> A widget that allows the user to select a value from a range by moving a thumb along a track. Common for price range filters.

Source: https://www.w3.org/WAI/ARIA/apg/patterns/slider/

## Roles & Attributes

| Attribute | Value | Notes |
|-----------|-------|-------|
| `role` | `slider` | **Must** on the focusable thumb element |
| `aria-valuenow` | current numeric value | **Must** — updated on every change |
| `aria-valuemin` | minimum allowed value | **Must** |
| `aria-valuemax` | maximum allowed value | **Must** |
| `aria-valuetext` | human-readable value | **Should** when number alone is ambiguous (e.g. `"$25"`, `"50%"`) |
| `aria-label` or `aria-labelledby` | — | **Must** |
| `aria-orientation` | `"vertical"` | Only for vertical sliders; default is horizontal |

## Keyboard Interactions

| Key | Action |
|-----|--------|
| `Right Arrow` / `Up Arrow` | Increase value by one step |
| `Left Arrow` / `Down Arrow` | Decrease value by one step |
| `Home` | Set to minimum value |
| `End` | Set to maximum value |
| `Page Up` | Increase by a larger step (optional, e.g. 10%) |
| `Page Down` | Decrease by a larger step (optional, e.g. 10%) |

## Focus Management

- Focus is placed on the **thumb** — the visual element the user drags.
- For multi-thumb sliders, each thumb is independently focusable.
- The track itself is not focusable.

## Screen Reader Behavior

- `aria-valuenow` is announced on focus and after each change.
- Use `aria-valuetext` when the raw number is not meaningful alone:
  - Price: `aria-valuetext="$25"`
  - Rating: `aria-valuetext="4 out of 5 stars"`
  - Percentage: `aria-valuetext="75%"`
- Without `aria-valuetext`, screen readers read the number from `aria-valuenow`.

## Multi-thumb (range) slider

For a price range slider with two thumbs:

- Each thumb has its own `role="slider"` with individual `aria-valuenow`, `aria-valuemin`, `aria-valuemax`.
- Label each thumb distinctly: `aria-label="Minimum price"` / `aria-label="Maximum price"`.
- The lower thumb's `aria-valuemax` should not exceed the upper thumb's current value (and vice versa).

## Implementation Checklist

- [ ] Thumb element has `role="slider"`, `aria-valuenow`, `aria-valuemin`, `aria-valuemax`
- [ ] `aria-valuenow` is updated in real time as the thumb moves
- [ ] `aria-valuetext` is set for any non-obvious value (currency, units, labels)
- [ ] `aria-label` or `aria-labelledby` provides a meaningful name
- [ ] All keyboard interactions are implemented
- [ ] `Home` / `End` jump to min / max
- [ ] Multi-thumb sliders label each thumb distinctly and constrain each thumb's range to prevent overlap
