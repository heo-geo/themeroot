Audit the selected code for accessibility issues using the project's a11y pattern docs.

## Step 1 — Detect patterns

Scan the selected code (HTML, Liquid, TSX, or JS) and identify which UI patterns from the list below are present. Look for semantic clues: element types, role attributes, class names, JS behavior, aria attributes.

Patterns to detect:
- **accordion** — collapsible panels, expand/collapse triggers
- **alert** — status messages, notifications, form errors
- **breadcrumb** — navigation trail, ordered links
- **button** — `<button>`, `role="button"`, icon-only triggers, toggles, menu triggers
- **carousel** — slideshows, product galleries, rotating content
- **checkbox** — checkboxes, multi-select filters
- **combobox** — search inputs with autocomplete, predictive search
- **dialog** — modals, drawers, overlays, quick view panels
- **disclosure** — show/hide toggles, expandable sections
- **landmarks** — `<header>`, `<main>`, `<nav>`, `<footer>`, `<aside>`, `role="region"`
- **link** — `<a>` elements, navigation links
- **listbox** — custom dropdowns, variant selectors, sort options
- **menu** — navigation menus, menubars
- **menu-button** — buttons that open menus, account/nav triggers
- **radio-group** — size/color pickers, single-select option groups
- **slider** — range inputs, price filters
- **switch** — toggle switches (on/off state)
- **tabs** — tabbed interfaces, content switchers
- **tooltip** — hover/focus hints, icon labels

## Step 2 — Load pattern docs

For each detected pattern, read the corresponding file from `docs/a11y/<pattern>.md`.

## Step 3 — Audit

For each detected pattern, check the code against every item in the pattern's **Implementation Checklist**, **Roles & Attributes**, **Keyboard Interactions**, and **Focus Management** sections.

## Step 4 — Report

Output results grouped by pattern. For each pattern:

**[Pattern name]**
- ✅ or ❌ per checklist item
- For each ❌: quote the offending code snippet, name the specific rule violated, and show what the fix should look like.

Use **Must** / **Should** / **May** severity labels (from docs/a11y/README.md) when describing violations.

At the end, show a summary line: `X issues found across Y patterns (Z Must, W Should)`.

If the same violation type appears across multiple files or sections in this codebase (e.g., missing `aria-expanded` on every disclosure trigger, or every modal lacking `aria-modal`), add it as a new row in `docs/intelligence/anti-patterns.md` so it is caught in future reviews.

If no patterns are detected, say so and ask the user to clarify what to check.
