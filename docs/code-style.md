# Code style

General coding conventions for TypeScript/JavaScript and SCSS projects.

---

## Core Philosophy

- **Prefer functions over classes**
- **Use functional style** (map/filter/reduce) over imperative iteration
- **Replace type assertions with type guards** or schema validation
- **Strict TypeScript** - leverage the type system fully

---

## TypeScript Configuration

- **Strict mode** enabled
- **No unchecked index access** - handle potentially undefined values when accessing arrays/objects by index
- **Explicit override** - use the `override` keyword when overriding class methods
- **Verbatim module syntax** - use explicit `import type` for type-only imports
- **ES2022** features available (includes `at()`, `Object.hasOwn()`, top-level await)

---

## Code Formatting

| Rule              | Setting                           |
| ----------------- | --------------------------------- |
| Semicolons        | None                              |
| Quotes            | Single (double in JSX attributes) |
| Trailing commas   | ES5 (objects, arrays)             |
| Indentation       | 2 spaces                          |
| Max line width    | 80 characters                     |
| Arrow parens      | Always: `(x) => x`                |
| Bracket spacing   | Yes: `{ foo }`                    |

---

## Function Style

**Use arrow function expressions over function declarations:**

```typescript
// Good - arrow function expression
export const fetchUser = async (id: number): Promise<User> => {
  // ...
}

// Good - for non-exported functions too
const processData = (items: Item[]): Result[] => {
  return items.map((item) => transform(item))
}

// Avoid - function declaration
export async function fetchUser(id: number): Promise<User> {
  // ...
}
```

**Exception:** Use function declarations when hoisting is intentionally needed.

---

## Import/Export Patterns

```typescript
// Use named exports - avoid default exports
export { myFunction }
export type { MyType }

// Use type imports for types only
import type { Config } from './types'
import { processData } from './utils'
```

---

## Type System

**Use `type` over `interface`:**

```typescript
// Good
type UserConfig = {
  id: number
  name: string
}

// Avoid
interface UserConfig {
  id: number
  name: string
}
```

**No type assertions - use type guards instead:**

```typescript
// Good - type guard
if (target instanceof HTMLElement) {
  target.classList.add('active')
}

// Good - custom type guard
const isHTMLElement = (el: unknown): el is HTMLElement => {
  return el instanceof HTMLElement
}

// Bad - type assertion
;(target as HTMLElement).classList.add('active')
```

**Explicit return types on exported functions:**

```typescript
// Good
export const fetchUser = async (id: number): Promise<User> => {
  // ...
}

// Bad - implicit return type
export const fetchUser = async (id: number) => {
  // ...
}
```

---

## Schema Validation

> **Note:** Before implementing this pattern, check if the project already uses a schema validation library (Zod, Valibot, Yup, io-ts, etc.). If so, follow the existing patterns. If not, consider whether runtime validation is needed for your use case.

**When runtime validation is needed, use schema libraries for type inference:**

```typescript
import { z } from 'zod'

const UserSchema = z.object({
  id: z.number(),
  email: z.string().email()
})

// Infer type from schema - single source of truth
export type User = z.infer<typeof UserSchema>

// Validate at runtime boundaries (API responses, form data, etc.)
const parseUser = (data: unknown): User | null => {
  const result = UserSchema.safeParse(data)
  return result.success ? result.data : null
}
```

**When runtime validation is NOT needed** (internal data, already validated):

```typescript
// Simple type definition is sufficient
type InternalConfig = {
  timeout: number
  retries: number
}
```

---

## Error Handling

**Use structured errors with context:**

```typescript
// Good - custom error with context
class AppError extends Error {
  constructor(
    message: string,
    public readonly context?: Record<string, unknown>
  ) {
    super(message)
    this.name = 'AppError'
  }
}

throw new AppError('Cart operation failed', {
  productId: 123,
  quantity: 2
})

// Bad - generic error without context
throw new Error('Something went wrong')
```

**Consider tuple pattern for async error handling:**

```typescript
// Option A - tuple pattern (Go-style)
type Result<T, E = Error> = [E, null] | [null, T]

const safeAsync = async <T>(
  promise: Promise<T>
): Promise<Result<T>> => {
  try {
    return [null, await promise]
  } catch (err) {
    return [err instanceof Error ? err : new Error(String(err)), null]
  }
}

const [error, result] = await safeAsync(fetchData())
if (error) {
  return handleError(error)
}

// Option B - traditional try/catch (also acceptable)
try {
  const result = await fetchData()
} catch (err) {
  handleError(err)
}
```

---

## Control Flow

**Always use curly braces:**

```typescript
// Good
if (condition) {
  doSomething()
}

// Bad
if (condition) doSomething()
```

**Prefer `for...of` over indexed loops:**

```typescript
// Good
for (const item of items) {
  process(item)
}

// Avoid
for (let i = 0; i < items.length; i++) {
  process(items[i])
}
```

---

## Promise Handling

- **No floating promises** - always `await` or handle with `.then()/.catch()`
- **Reject with Error objects**: `Promise.reject(new Error('message'))`

```typescript
// Good
await saveData()
void logAnalytics() // Explicitly ignore if intentional

// Bad - floating promise
saveData()
```

---

## Naming Conventions

| Context        | Convention                              |
| -------------- | --------------------------------------- |
| Catch variable | `err` (or `_err` if unused)             |
| Symbol         | Always with description: `Symbol('id')` |
| Large numbers  | Use separators: `1_000_000`             |

---

## Console Usage

```typescript
// Allowed
console.warn('Warning message')
console.error('Error message')

// Avoid in production code
console.log('Debug info')
```

---

## Comments

Comment only when the code cannot say it. A comment must explain **why** something
non-obvious is done — never restate **what** the code does.

**Write one when** removing the code (or "simplifying" it) would reintroduce a real
problem that is invisible from the code itself:

- a browser or platform quirk (Safari focus, `<details>` animation, WebKit wheel latching)
- a Shopify constraint (`content_for 'blocks'` once per file, cart events re-dispatched without detail)
- an ordering, race or timing requirement (listeners must exist before an event fires)
- a contract with another file (a value mirrored elsewhere, a class toggled by JS and read by CSS)
- a tool requirement: `eslint-disable`, `@ts-expect-error`, an intentionally empty `catch`

**Don't write:**

- what a line/function does, or a name restated as a sentence
- section dividers (`// ── Search panel ──`), group labels, `Usage:` / `@example` blocks
- history ("changed on…", "previously…") — that belongs in git and the Decision Log
- commented-out code

**Form:** one short line (two at most), max 80 characters, at the line it explains.
Snippet parameters go in a single comment (or LiquidDoc `{% doc %}`), not prose.
Vendored files (e.g. `src/scss/base/_normalize.scss`) keep their original comments
and license header.

## TS Directive Comments

```typescript
// Good - with explanation (min 7 chars)
// @ts-expect-error - legacy API returns untyped response
const data = legacyFetch()

// Bad - no explanation
// @ts-ignore
const data = legacyFetch()
```

---

## React/TSX

```typescript
import { type FC } from 'react'

type Props = {
  children: React.ReactNode
  className?: string
}

export const MyComponent: FC<Props> = ({ children, className }) => {
  return <div className={className}>{children}</div>
}
```

---

## SCSS/CSS

### Naming

- **BEM methodology**: `block__element--modifier`
- **Kebab-case** for element/modifier names and variables: `$color-primary-brand`,
  `&__arrow-icon`, `&--fade-left`. Blocks in a scoped `style.scss` are
  PascalCase (`.Root`, `.Card`); global partials use kebab-case blocks
  (`.product-card`). Enforced by `check:conventions` rule `bem-case`
- **Nest elements and modifiers** under their block using `&`: `&__element`,
  `&--modifier`. Enforced by rule `flat-bem`, which accepts a selector list that
  mixes blocks (`.swatch, .buttons__item`), since it can't be nested unchanged

### Structure

- **Maximum nesting depth**: 3 levels, counting the block rule as the first;
  `@media` / `@include` blocks don't count. `.Root { &__item { &:hover {} } }`
  is the limit; one more level joins its parent's selector (`&--icon:hover`,
  `&__image img`). Enforced by rule `scss-depth`
- **Maximum compound selectors**: 4
- **Single class selectors** - minimize specificity
- **Avoid `!important`**

### Modern Sass

- Use `@use` and `@forward` over `@import`
- Use mixins over `@extend`

### Variables

- Sass variables for compile-time values (breakpoints, grid columns)
- CSS custom properties for runtime theming

```scss
// Good - BEM with CSS custom properties
.product-card {
  padding: var(--spacing-md);

  &__title {
    font-size: var(--font-size-lg);

    &--featured {
      color: var(--color-primary);
    }
  }
}

// Good - compound element names nested with &- inside their parent element
// Compiles to .cart-app__item-image, .cart-app__item-title, etc.
.cart-app {
  &__item {
    display: flex;

    &-image { flex-shrink: 0; }
    &-title { font-weight: 500; }
    &-controls { display: flex; }
  }
}

// Bad - deep nesting, magic numbers
.section .container .card .body .title {
  padding: 24px;
  color: #333;
}

// Bad - BEM elements written as separate top-level rules instead of nested
.product-card { … }
.product-card__title { … }
.product-card--featured { … }

// Bad - flat siblings when they share a parent element prefix
.cart-app__item { … }
.cart-app__item-image { … }
.cart-app__item-title { … }
```

### Accessibility

```scss
.button {
  &:focus-visible {
    outline: 3px solid var(--color-focus);
    outline-offset: 2px;
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

---

## Complete Example

```typescript
import type { ApiResponse } from './types'

type User = {
  id: number
  email: string
  role: 'admin' | 'user'
}

type FetchResult<T> = { data: T } | { error: Error }

const fetchJson = async <T>(url: string): Promise<FetchResult<T>> => {
  try {
    const response = await fetch(url)
    if (!response.ok) {
      return { error: new Error(`HTTP ${response.status}`) }
    }
    const data: T = await response.json()
    return { data }
  } catch (err) {
    return { error: err instanceof Error ? err : new Error(String(err)) }
  }
}

export const getUser = async (id: number): Promise<User | null> => {
  const result = await fetchJson<User>(`/api/users/${id}`)

  if ('error' in result) {
    console.error('Failed to fetch user:', result.error)
    return null
  }

  return result.data
}
```

---

## Quick Reference

- **Comments:** only the non-obvious *why* (platform quirk, constraint, ordering, cross-file contract) — one line, never a restatement of the code. See [Comments](#comments).

| Category       | Preference                                |
| -------------- | ----------------------------------------- |
| Functions      | Arrow expressions over declarations       |
| Exports        | Named over default                        |
| Types          | `type` over `interface`                   |
| Type narrowing | Type guards over assertions               |
| Loops          | `for...of` over indexed                   |
| Errors         | Structured with context                   |
| Promises       | Always awaited or explicitly voided       |
| SCSS nesting   | Max 3 levels                              |
| SCSS naming    | BEM methodology                           |
| Specificity    | Single class selectors                    |
