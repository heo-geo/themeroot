// Shopify's locale/market-aware root: '/', '/es/', '/en-ca/'. Storefront
// endpoints requested under it (cart, search, sections) return content in the
// shopper's language; bare '/cart.js' always answers in the default one.
export const getRootUrl = (): string => window.Shopify?.routes?.root ?? '/'

// '/checkout' → '/es/checkout' on a localized storefront. Leaves paths that
// already carry the root, and non-root-relative URLs, untouched.
export const localizeUrl = (url: string): string => {
  const root = getRootUrl()
  if (
    root === '/' ||
    !url.startsWith('/') ||
    url.startsWith('//') ||
    url.startsWith(root)
  ) {
    return url
  }
  return `${root}${url.slice(1)}`
}
