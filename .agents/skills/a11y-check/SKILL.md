---
name: a11y-check
description: Audit HTML, Liquid, TSX, or JavaScript UI code against this repository's accessibility pattern documentation. Use for accessibility reviews, WCAG checks, ARIA and keyboard-interaction audits, or when validating a section, component, or diff before release.
---

# Accessibility Audit

Audit the requested code against the canonical patterns in `docs/a11y/`.

## Resolve the target

1. Use a file path, code excerpt, or diff supplied by the user.
2. If multiple files are clearly in scope, audit all of them.
3. If no target can be inferred, ask for a path or code excerpt.
4. Never inspect `examples/` unless the user explicitly requests it.

## Detect patterns

Inspect semantic elements, roles, class names, behavior, and ARIA attributes.
Match the code to every applicable pattern listed in `docs/a11y/README.md`,
including nested patterns. A dialog containing buttons, for example, requires
both the dialog and button checks.

## Load the requirements

Read `docs/a11y/README.md`, then read `docs/a11y/<pattern>.md` for every
detected pattern. Check every requirement under:

- Implementation Checklist
- Roles & Attributes
- Keyboard Interactions
- Focus Management
- WCAG 2.1 AA checklist

## Report

Group findings by pattern. For each requirement:

- Mark it as passing or failing.
- Label failures with the Must, Should, or May severity defined by the docs.
- Quote the smallest relevant offending snippet.
- Name the exact violated rule.
- Show a focused corrected example.

End with:

`X issues found across Y patterns (Z Must, W Should)`

If no patterns are detected, say so and ask what UI behavior should be checked.

## Record recurring anti-patterns

If the same violation type occurs in multiple files or sections, add a concise,
non-duplicative row to the Anti-Patterns table in
`docs/intelligence/anti-patterns.md`. Do not modify project intelligence for a
one-off issue.
