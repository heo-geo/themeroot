# Contributing

Thanks for helping improve Themeroot. Issues and pull requests are welcome.

## Set up

Follow [Requirements and Setup](README.md#requirements) in the README. A
development store with a Theme Access token is enough to run `pnpm dev`.

## Make a change

- Edit `src/`, never the compiled `sections/*.liquid`, `blocks/`, `snippets/`
  or `assets/`.
- Scaffold new sections, blocks, snippets and custom elements with `pnpm new`.
- The workflow, the repository map and the rules the build enforces are in
  [AGENTS.override.md](AGENTS.override.md); the step-by-step guide is
  [docs/feature-guide.md](docs/feature-guide.md). Read
  [docs/intelligence/anti-patterns.md](docs/intelligence/anti-patterns.md)
  before writing code and record any change of approach in
  [docs/intelligence/decisions.md](docs/intelligence/decisions.md).

## Before you open a pull request

1. Stop `pnpm dev`, then run `pnpm build`.
2. Run `pnpm schema-diff main` and `pnpm test`.
3. Stage the generated output with its source, then run `pnpm check:build`.

CI runs the same build, `check:build`, `schema-diff` and `test` on every pull
request. A schema change that would reset merchants' saved settings needs a
migration decision in the pull request description.

## Docs changes

The docs website is built from `README.md`, `CONTRIBUTING.md`, `SECURITY.md`
and `docs/`, so edit the markdown, never `site/src/content/` (generated). To
preview it:

```bash
pnpm --dir site install
pnpm --dir site dev     # http://localhost:4321/themeroot/
pnpm --dir site build   # fails on a broken link between docs
```

Link docs to each other with relative `.md` paths, as on GitHub; the build
turns them into site routes and points links to code at GitHub.

## Scope

Keep pull requests focused on one change, and describe what you checked in the
browser (`pnpm verify` writes screenshots to `.verify/`).

By contributing you agree that your work is released under the
[MIT License](LICENSE).
