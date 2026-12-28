Update the project intelligence docs based on recent changes to this project.

The knowledge is split so agents only load what they need:

| File | Holds |
|---|---|
| `docs/project-intelligence.md` | Index: Quick Reference, file map, Pattern Library table (one row per topic). Keep it short. |
| `docs/intelligence/decisions.md` | Standing decisions, one table per area |
| `docs/intelligence/anti-patterns.md` | Anti-Patterns, one table per area |
| `docs/intelligence/known-issues.md` | Known Issues bullets |
| `docs/patterns/<topic>.md` | One file per topic (overlays, block settings, …), one `##` section per pattern |

## Step 1 — Gather context

Run the following commands to understand what has changed:
```
git log --oneline -10
git diff HEAD~5..HEAD --name-only
```

Read `docs/project-intelligence.md`. Read the other files only for the steps
that apply. What a feature consists of comes from the theme graph
(`pnpm graph <name>` or the `themeroot` MCP `theme_lookup`), not from a registry.

For each file listed in the diff that lives under `src/sections/`, `src/core/`, or `src/blocks/`, read it.

## Step 2 — Decision Log (`docs/intelligence/decisions.md`)

The log holds the decisions that still bind the code, grouped by area, without
dates. For each architectural decision in the recent changes that is NOT
already recorded:
- Add a row to the table of its area: Decision | Why | Rejected
- Only record non-obvious decisions — skip things that simply follow existing patterns
- If it replaces an entry, rewrite or remove that entry instead of keeping both;
  history lives in Git

## Step 3 — Pattern Library (`docs/patterns/`)

If a new pattern was introduced that is NOT covered by existing entries:
- Add a `## <Name>` section to the topic file it belongs to: a short description, when to use it, the canonical file path, and a short code snippet
- Create a new `docs/patterns/<topic>.md` only when no topic fits, and add it to the Pattern Library table in `docs/project-intelligence.md`
- Do not duplicate existing patterns; check every link and path you write exists

## Step 4 — Anti-Patterns (`docs/intelligence/anti-patterns.md`)

If the recent changes corrected a mistake, or if a new recurring mistake risk is evident from reading the code:
- Prefer a check over a row: if it can be detected mechanically, propose an ESLint rule or a `devops/checks/` check and mention it in the summary
- Otherwise add a row to the table of its area: Anti-Pattern | Why It's Wrong | Correct Approach — one or two sentences per cell, no history
- Platform limits and tooling false positives go to Known Issues instead
- Do not add rows for things already in the table

## Step 5 — Known Issues (`docs/intelligence/known-issues.md`)

If a new quirk, gotcha, or known limitation was discovered in the recent changes:
- Add a bullet with a brief description, naming the file, function, or behavior
- Remove bullets the recent changes fixed

## Step 6 — Write the update

- Update the "Last updated:" line in `docs/project-intelligence.md` to today's date and a short summary
- Add a Quick Reference bullet only for a gotcha that applies to almost every task
- Do NOT remove or overwrite existing entries except as described above (superseded decisions, fixed issues)
- Do NOT reformat existing table structures or rename headings

## Rules

- Be specific: include file paths, function names, and concrete code examples where helpful
- Be concise: one row per decision, one bullet per issue
- Be accurate: only record things you directly observed in the code, not assumptions
- If nothing in the recent diff warrants new entries, say so explicitly and do not modify any file
