import { themeConfig } from '../../themeConfig'
import { dispatchCloseAll } from '../overlay/events'

export const QUICK_SHOP_PREFETCH_EVENT = 'quick-shop:prefetch'

export type QuickShopDetail = {
  productHandle: string
  trigger?: HTMLElement
}

export const isQuickShopDetail = (value: unknown): value is QuickShopDetail => {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  if (!('productHandle' in value)) {
    return false
  }

  if (typeof value.productHandle !== 'string') {
    return false
  }

  return !('trigger' in value) || value.trigger instanceof HTMLElement
}

// Theme settings > Product cards > Enable quick shop; the layout renders the
// drawer only when it's on.
export const isQuickShopEnabled = (): boolean =>
  document.documentElement.dataset.quickShop !== 'false'

export const prefetchQuickShop = (productHandle: string): void => {
  if (!isQuickShopEnabled()) return
  document.dispatchEvent(
    new CustomEvent<QuickShopDetail>(QUICK_SHOP_PREFETCH_EVENT, {
      detail: { productHandle },
    })
  )
}

export const openQuickShop = (
  productHandle: string,
  trigger: HTMLElement
): void => {
  if (!isQuickShopEnabled()) return
  dispatchCloseAll()
  document.dispatchEvent(
    new CustomEvent<QuickShopDetail>(themeConfig.overlayEvents.quickShopOpen, {
      detail: { productHandle, trigger },
    })
  )
}

export const closeQuickShop = (): void => {
  document.dispatchEvent(
    new CustomEvent(themeConfig.overlayEvents.quickShopClose)
  )
}
