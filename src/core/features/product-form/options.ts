// Shopify's default option name is localized ("Título"), so test the flag;
// one variant ("Size: One size") leaves nothing to choose either.
export const hasRealOptions = (data: {
  has_only_default_variant: boolean
  variants: readonly unknown[]
}): boolean => !data.has_only_default_variant && data.variants.length > 1
