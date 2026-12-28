/**
 * SCSS Modules utilities for section Liquid templates.
 *
 * CSS class scoping is now handled by the PostCSS plugin in
 * postcss-scope-classes.ts. This file retains only the Liquid template
 * validator, which checks that every <% style.ClassName %> token in a
 * section.liquid has a corresponding entry in the compiled class map.
 *
 * Usage in section.liquid:
 *   <div class="<% style.Container %>">
 *     <h1 class="<% style.Header__title %>">Hello</h1>
 *   </div>
 *
 * To EXCLUDE a class from prefixing, wrap it with :global() in your SCSS:
 *
 *   .Container {
 *     :global(.active) { color: blue; }
 *     :global(.js-toggle) { display: none; }
 *   }
 *
 * The :global() wrapper is removed by the PostCSS plugin and the class is
 * left unprefixed in the compiled output.
 */

/**
 * Validates that all <% style.X %> tokens in a Liquid template have a
 * corresponding entry in the section's compiled class map.
 *
 * @param liquidContent - The raw section.liquid source
 * @param classMap - Map of original class name → prefixed class name
 * @returns Array of class names referenced in the template but missing from SCSS
 */
export const validateLiquidStyleTags = (
  liquidContent: string,
  classMap: Map<string, string>
): string[] => {
  const missingClasses: string[] = []
  const styleTagRegex = /<%\s*style\.([a-zA-Z][a-zA-Z0-9_-]*)\s*%>/g

  let match: RegExpExecArray | null
  while ((match = styleTagRegex.exec(liquidContent)) !== null) {
    const className = match[1]
    if (!className) continue
    if (!classMap.has(className)) {
      missingClasses.push(className)
    }
  }

  return [...new Set(missingClasses)]
}
