---
name: update-intelligence
description: Update the project intelligence docs (docs/project-intelligence.md index, docs/intelligence/*.md, docs/patterns/*.md) from recent, directly observed repository changes. Use after a significant feature or architectural change, when recording new patterns, or when updating the decision log, anti-patterns, and known issues without rewriting existing project knowledge.
---

# Update Project Intelligence

Update the project intelligence docs conservatively from direct evidence.

| File | Holds |
|---|---|
| `docs/project-intelligence.md` | Index: Quick Reference, file map, Pattern Library table (one row per topic). Keep it short. |
| `docs/intelligence/decisions.md` | Standing decisions, one table per area |
| `docs/intelligence/anti-patterns.md` | Anti-Patterns, one table per area |
| `docs/intelligence/known-issues.md` | Known Issues bullets |
| `docs/patterns/<topic>.md` | One file per topic (overlays, block settings, …), one `##` section per pattern |

## Gather context

1. Inspect `git log --oneline -10`.
2. Inspect the names in `git diff HEAD~5..HEAD` when that revision range
   exists; otherwise use the available recent history and working-tree diff.
3. Read `docs/project-intelligence.md`. Read the other files only for the
   sections that apply. Learn what a feature consists of from the theme graph
   (`pnpm graph <name>` or the `themeroot` MCP `theme_lookup`).
4. Read changed files under `src/sections/`, `src/core/`, and `src/blocks/`.
5. Never inspect `examples/` unless explicitly requested.

## Update eligible sections

### Decision Log

The log holds the decisions that still bind the code, grouped by area, without
dates. Record only non-obvious architectural decisions not already present, as
a row (Decision, Why, Rejected) in the table of their area. When a decision
replaces an entry, rewrite or remove that entry; history lives in Git. Do not
record routine compliance with existing rules.

### Pattern Library

Add a pattern only when recent code introduces a reusable approach not already
documented: add a `## <Name>` section (purpose, when to use, canonical path,
short example) to the topic file it belongs to. Create a new
`docs/patterns/<topic>.md` only when no topic fits, and add it to the Pattern
Library table in `docs/project-intelligence.md`. Check every link and path you
write exists.

### Anti-Patterns

Prefer a check over a row: if the mistake can be detected mechanically,
propose an ESLint rule or a `devops/checks/` check. Otherwise add a row to the
matching area table in `anti-patterns.md` for newly observed recurring mistake
risks or mistakes corrected by the recent work, stating briefly why it is
wrong and the correct alternative, without history. Platform limits and
tooling false positives go to Known Issues instead.

### Known Issues

Add specific, observed quirks or limitations to `known-issues.md` and name the
affected file, function, or behavior. Remove bullets the recent work fixed.

## Write safely

- Update the `Last updated` line in the index only when substantive content
  changes.
- Add a Quick Reference bullet only for a gotcha that applies to almost every
  task.
- Add or update entries without removing existing knowledge, except
  superseded decisions and fixed Known Issues.
- Preserve headings, tables, and formatting.
- Avoid duplicates and unsupported inference.
- If nothing warrants an update, do not modify any file and say so explicitly.
