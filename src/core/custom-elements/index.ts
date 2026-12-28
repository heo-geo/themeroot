import { registerSlider } from './slider/index'
import { registerProductCard } from './product-card/index'
import { registerDropdownItem } from './dropdown-item/index'
import { registerPagination } from './pagination/index'
import { registerProductCardForm } from './product-card-form'
import { registerProductCardMiniAction } from './product-card-mini-action'
import { registerShopifyForm } from './shopify-form/index'
import { registerKlaviyoForm } from './klaviyo-form/index'
import { registerHotspot } from './hotspot/index'
import { registerCopyButton } from './copy-button/index'
import { registerProductForm } from './product-form/index'
import { registerScrollRail } from './scroll-rail/index'
import { registerProductMedia } from './product-media/index'
import { registerProductSku } from './product-sku/index'
import { registerProductShare } from './product-share/index'
import { registerUpsellCard } from './upsell-card/index'
import { registerCartThreshold } from './cart-threshold/index'
import { registerTabs } from './tabs/index'
import { registerTabMedia } from './tab-media/index'
import { registerStickyBuyBar } from './sticky-buy-bar/index'
import { registerCountdown } from './countdown/index'
import { registerFilterSwatches } from './filter-swatches/index'

export const customElementsLoader = (): void => {
  registerSlider()
  registerProductCard()
  registerDropdownItem()
  registerProductCardForm()
  registerProductCardMiniAction()
  registerPagination()
  registerShopifyForm()
  registerKlaviyoForm()
  registerHotspot()
  registerCopyButton()
  registerProductForm()
  registerScrollRail()
  registerProductMedia()
  registerProductSku()
  registerProductShare()
  registerUpsellCard()
  registerCartThreshold()
  registerTabs()
  registerTabMedia()
  registerStickyBuyBar()
  registerCountdown()
  registerFilterSwatches()
}
