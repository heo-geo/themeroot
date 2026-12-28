/**
 * SCSS Modules utilities for snippet Liquid templates.
 *
 * CSS class scoping is handled by the PostCSS plugin in
 * ../sections/postcss-scope-classes.ts. This file retains only the Liquid
 * template validator, which checks that every <% style.ClassName %> token in a
 * snippet.liquid has a corresponding entry in the compiled class map.
 */
export { validateLiquidStyleTags } from '../sections/sectionScssModules.js';
