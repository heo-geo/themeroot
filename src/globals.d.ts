import type { ShopifyActions } from './core/shopify-standard/connector/shopify-actions'

declare global {
  interface Window {
    Shopify?: {
      currency?: { active?: string; rate?: string }
      routes?: { root?: string }
      captcha?: {
        protect: (form: HTMLFormElement, callback?: () => void) => void
      }
      actions?: ShopifyActions
      PaymentButton?: { init?: () => void }
      loadFeatures?: (
        features: Array<{
          name: string
          version: string
          onLoad: (errors?: unknown) => void
        }>
      ) => void
      ModelViewerUI?: new (element: Element) => unknown
    }
    // Validated by formatMoney() (src/core/utils/money).
    themeMoney?: unknown
    // Cart mutation queue shared by every bundle (src/core/cart/api).
    trCartQueue?: Promise<unknown>
  }
}
