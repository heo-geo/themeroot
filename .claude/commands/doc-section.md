Given a Shopify section `.liquid` file, generate documentation in the following markdown format.

If a file path is provided as an argument, read that file. Otherwise, use the currently open or selected file.

**Important:** When both a source file (`src/sections/<name>/section.liquid`) and a compiled file (`sections/tr-section-<name>.liquid`) exist for the same section, **always read the source file** — the compiled version is minified (inline CSS, build markers) and significantly harder to parse. The schema and settings are identical in both; the source is cleaner.

## Output Format

```md
# [Section Name]

<strong>Overview</strong>

[One or two sentences describing what the section does at a high level: layout type, key visual elements, and purpose.]

<strong>What It Does</strong>

- **Layout:** [Describe the structural layout — columns, blocks, containers, how items are arranged.]
- **Background:** [Describe background options — color, images, overlays, masks, gradients.]
- **[Other key feature]:** [Add additional bullet points for notable features like annotations, animations, blocks, etc.]

<strong>Customization (Theme Editor)</strong>

<strong>Section Settings</strong>

| Setting | Type | Description |
|---|---|---|
| [Label] | [Type] | [What it controls. Include default value if set, e.g. Default `"value"`.] |

<strong>Blocks — [Block Name]</strong>

| Setting | Type | Description |
|---|---|---|
| [Label] | [Type] | [What it controls.] |
```

## Rules

- Use the schema `"settings"` array for the settings table. Map each entry's `"label"` → Setting, `"type"` → Type, and infer Description from context + `"default"` value.
- Only include a **Blocks** table if the schema contains a `"blocks"` array.
- Group settings under their `"header"` content labels when writing the Overview/What It Does bullets.
- Keep descriptions short and factual — one sentence per row.
- Use inline code (backticks) for default values and CSS class names.
- Use `<strong>` tags (not `##`) for sub-headings, exactly as shown above.
