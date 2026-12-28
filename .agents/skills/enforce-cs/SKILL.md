---
name: enforce-cs
description: Review TypeScript, JavaScript, React, Liquid, or SCSS against this repository's code style and recorded anti-patterns. Use for code-style audits, convention checks, pre-commit reviews, or requests to find and optionally fix project-specific consistency violations.
---

# Enforce Project Code Style

Review the requested code without changing it until the user asks for fixes.

## Resolve the target

Use the file path, code excerpt, selection, or diff supplied by the user. If no
target can be inferred, ask for one. Never inspect `examples/` unless the user
explicitly requests it.

## Load canonical rules

Read these sources before reviewing:

1. `docs/code-style.md`
2. `docs/intelligence/anti-patterns.md`
3. `AGENTS.override.md`

Treat those files as canonical when this skill and project documentation ever
diverge.

## Review categories

Check every applicable rule and group findings under:

- Formatting and syntax
- Logic and asynchronous behavior
- Types and external-data validation
- SCSS
- Project-specific patterns

Pay particular attention to exported return types, floating promises,
structured errors, Zod validation of external data, generated `style.ts`
files, event cleanup, React loader placement, and overlay coordination.
Rows marked **[enforced: …]** are also caught by `pnpm check:conventions` and
ESLint — run them instead of checking those by eye.

## Report

For each violation:

1. Quote the smallest relevant snippet.
2. Name the exact rule and its source.
3. Explain the practical consequence.
4. Show a focused corrected version.

Say explicitly when no violations are found. Do not manufacture style findings
that a formatter or linter disproves.

## Apply fixes

If the user requested only a review, ask whether they want the fixes applied.
If fixes were requested from the start, apply all confirmed corrections in one
coherent pass per file and run the relevant checks.
