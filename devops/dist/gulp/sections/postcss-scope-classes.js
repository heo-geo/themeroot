import selectorParser from 'postcss-selector-parser';
/**
 * PostCSS plugin that scopes all CSS class names to a section-specific prefix.
 *
 * Replaces the previous regex-based approach in sectionScssModules.ts with a
 * proper AST walk so only actual class selectors are prefixed — never values,
 * pseudo-functions, url() paths, or other substrings that happen to contain a dot.
 *
 * Usage in SCSS:
 *   .Container { ... }           → .tr-section-hero-section-Container { ... }
 *   :global(.active) { ... }     → .active { ... }  (unprefixed, :global wrapper removed)
 *
 * The :global() escape matches the CSS Modules convention: wrap any class that
 * should remain as-is (e.g. Shopify utility classes, JS hooks) with :global().
 *
 * @param prefix - Section prefix, e.g. "tr-section-hero-section"
 * @returns PostCSS plugin instance
 */
export const scopeClasses = (prefix, classMap) => ({
    postcssPlugin: 'scope-classes',
    Rule(rule) {
        const transform = selectorParser((selectors) => {
            // First pass: collect all class names inside :global() so we can skip them
            const globalClasses = new Set();
            selectors.walkPseudos((pseudo) => {
                if (pseudo.value !== ':global')
                    return;
                pseudo.walk((node) => {
                    if (node.type === 'class') {
                        globalClasses.add(node.value);
                    }
                });
                // Strip the :global() wrapper, leaving its children in place
                pseudo.replaceWith(...pseudo.nodes);
            });
            // Second pass: prefix every class that was not inside :global()
            selectors.walkClasses((cls) => {
                if (!globalClasses.has(cls.value)) {
                    const prefixed = `${prefix}-${cls.value}`;
                    classMap?.set(cls.value, prefixed);
                    cls.value = prefixed;
                }
            });
        });
        rule.selector = transform.processSync(rule.selector);
    },
});
