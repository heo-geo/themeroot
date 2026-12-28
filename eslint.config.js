import js from "@eslint/js"
import typescript from "@typescript-eslint/eslint-plugin"
import typescriptParser from "@typescript-eslint/parser"
import react from "eslint-plugin-react"
import reactHooks from "eslint-plugin-react-hooks"
import prettier from "eslint-config-prettier"
import globals from "globals"

// Anti-patterns from docs/intelligence/anti-patterns.md that are checkable
// Standard storefront event names (not shopify:section:* editor events) belong
// to the connector; the rest of the theme talks over the tr:* bus.
const STANDARD_EVENT_RESTRICTION = {
  selector:
    "Literal[value=/^shopify:(page|product|collection|search|cart):/], TemplateElement[value.raw=/^shopify:(page|product|collection|search|cart):/]",
  message:
    "Standard storefront events live in src/core/shopify-standard/connector/ — use the tr:* theme events (src/core/utils/events/themeEvents.ts) or the connector emitters.",
}
const RESTRICTED_SYNTAX = [
  {
    // declare global augmentation only merges with an interface
    selector:
      "TSInterfaceDeclaration:not(TSModuleDeclaration[kind='global'] TSInterfaceDeclaration)",
    message: "Use `type` over `interface` (docs/code-style.md).",
  },
  {
    selector: "ExportDefaultDeclaration",
    message: "Use named exports (docs/code-style.md).",
  },
  {
    selector: "CallExpression[callee.property.name='passthrough']",
    message: "Zod v3 API — use z.looseObject().",
  },
  {
    selector:
      "CallExpression[callee.name='sectionInit'] CallExpression[callee.name='createReactLoader']",
    message:
      "Call createReactLoader at module top level, before sectionInit — onInit runs on every section:load.",
  },
]

export default [
  js.configs.recommended,
  {
    files: ["src/**/*.{js,jsx,ts,tsx}", "devops/**/*.ts"],
    languageOptions: {
      parser: typescriptParser,
      parserOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
        ecmaFeatures: {
          jsx: true,
        },
      },
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    plugins: {
      "@typescript-eslint": typescript,
      react: react,
      "react-hooks": reactHooks,
    },
    settings: {
      react: {
        version: "detect",
      },
    },
    rules: {
      ...typescript.configs.strict.rules,
      ...react.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      "@typescript-eslint/consistent-type-assertions": [
        "error",
        { assertionStyle: "never" },
      ],
      "@typescript-eslint/explicit-module-boundary-types": "off",
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-invalid-void-type": [
        "error",
        { allowAsThisParameter: true },
      ],
      "@typescript-eslint/no-unused-vars": "warn",
      "@typescript-eslint/no-use-before-define": "error",
      "@typescript-eslint/prefer-ts-expect-error": "error",
      curly: "error",
      eqeqeq: ["error", "smart"],
      "func-style": ["error", "expression"],
      "no-console": ["warn", { allow: ["warn", "error"] }],
      "no-irregular-whitespace": ["error", { skipTemplates: true }],
      "no-restricted-syntax": [
        "error",
        ...RESTRICTED_SYNTAX,
        STANDARD_EVENT_RESTRICTION,
      ],
      "no-unused-vars": "off",
      "no-use-before-define": "off",
      "one-var": ["error", "never"],
      "prefer-promise-reject-errors": "error",
      "react-hooks/exhaustive-deps": "error",
      "react/prop-types": "off",
      "react/react-in-jsx-scope": "off",
    },
  },
  {
    files: ["src/**/*.{ts,tsx}", "devops/**/*.ts"],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": "error",
    },
  },
  {
    files: ["devops/**/*.ts"],
    rules: {
      "no-console": "off",
    },
  },
  {
    files: ["src/core/shopify-standard/**/*.ts"],
    // The connector is the one place allowed to name standard events.
    rules: {
      "no-restricted-syntax": ["error", ...RESTRICTED_SYNTAX],
    },
  },

  {
    ignores: [
      "node_modules/",
      "assets/",
      "devops/dist/",
      "gulpfile.js",
      "examples/",
      "site/",
      ".claude/worktrees/",
      // Vendored by pnpm standard-events:types
      "src/core/shopify-standard/connector/standard-events.d.ts",
    ],
  },
  prettier,
]
