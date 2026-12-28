import { getConsoleLogColors } from './getConsoleLogColors.js'

/**
 * Replaces <% style.ClassName %> tokens in a Liquid template with the actual
 * scoped class name from the compiled classMap.
 *
 * @param liquidContent - Raw source liquid string
 * @param classMap      - Map of original → scoped class name (from scopeClasses plugin)
 * @param name          - Section or snippet name (used in warnings)
 * @param prefix        - Full prefix, e.g. "tr-section-hero" (used as fallback)
 */
export const processLiquidStyleTags = (
  liquidContent: string,
  classMap: Map<string, string>,
  name: string,
  prefix: string
): string => {
  const styleTagRegex = /<%\s*style\.([a-zA-Z][a-zA-Z0-9_-]*)\s*%>/g

  return liquidContent.replace(styleTagRegex, (_match, className: string) => {
    const prefixedClass = classMap.get(className)

    if (!prefixedClass) {
      console.warn(
        getConsoleLogColors('warn'),
        `Warning: Class "${className}" not found in style.scss for "${name}"`
      )
      return `${prefix}-${className}`
    }

    return prefixedClass
  })
}
