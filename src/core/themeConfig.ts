export const themeConfig = {
  themeName: '[Themeroot]',
  attrInitialized: 'data-tr-initialized',
  overlayEvents: {
    closeAll: 'overlay:close-all',
    cartOpen: 'cart-drawer:open',
    cartClose: 'cart-drawer:close',
    navOpen: 'nav-drawer:open',
    quickShopOpen: 'quick-shop:open',
    quickShopClose: 'quick-shop:close',
    drawerOpen: 'theme-drawer:open',
    drawerClose: 'theme-drawer:close',
    modalOpen: 'theme-modal:open',
    modalClose: 'theme-modal:close',
  },
  productCard: {
    ATTR_INITIALIZED: 'data-initialized',
  },
  paginationEvents: {
    navigate: 'tr-pagination:navigate',
  },
  // Internal bus; src/core/shopify-standard/connector/ maps it to and from
  // Shopify's standard shopify:* events.
  themeEvents: {
    cartMutation: 'tr:cart:mutation',
    productSelect: 'tr:product:select',
  },
} as const
