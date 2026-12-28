---
name: doc-section
description: Generate concise Markdown documentation from a Shopify section Liquid schema. Use when documenting a section.liquid file, explaining Theme Editor settings and blocks, or producing a standardized section reference from an existing Shopify section.
---

# Document a Shopify Section

## Resolve the source

Use the path supplied by the user. When both
`src/sections/<name>/section.liquid` and the compiled
`sections/tr-section-<name>.liquid` exist, always read the source file. Never
use files under `examples/` unless explicitly requested.

If no source can be inferred, ask for the section path.

## Generate the document

Use this exact structure, omitting the Blocks section when the schema has no
`blocks` array:

```md
# [Section Name]

<strong>Overview</strong>

[One or two factual sentences describing the layout and purpose.]

<strong>What It Does</strong>

- **Layout:** [Structural layout.]
- **Background:** [Background options.]
- **[Other feature]:** [Other notable behavior.]

<strong>Customization (Theme Editor)</strong>

<strong>Section Settings</strong>

| Setting | Type | Description |
|---|---|---|
| [Label] | [Type] | [Control and default value.] |

<strong>Blocks — [Block Name]</strong>

| Setting | Type | Description |
|---|---|---|
| [Label] | [Type] | [What it controls.] |
```

Map each schema setting's `label` to Setting and `type` to Type. Infer a short
description from its context and include its default when present. Use schema
headers to organize the overview and feature bullets. Keep each table
description to one sentence, use inline code for defaults and CSS classes, and
use `<strong>` rather than Markdown headings for subsections.
