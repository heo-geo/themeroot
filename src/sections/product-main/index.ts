import autoAnimate from '@formkit/auto-animate'
import { sectionInit } from '../../core/sections-manager/section-initializer.js'
import { makeEventNamespace } from '../../core/utils/events/makeEventNamespace.js'
import { themeConfig } from '../../core/themeConfig.js'
import { readProductSelect } from '../../core/utils/events/themeEvents.js'
import { recordProduct } from '../../core/features/recently-viewed/storage.js'
import { renderBadge } from '../../core/features/product-card/initProductCard.js'

sectionInit('js-product-main-section', {
  onInit: (section) => {
    const ns = makeEventNamespace()
    const id = Number(section.dataset.productId)
    const handle = section.dataset.productHandle
    if (id && handle) recordProduct({ id, handle })

    // tr-product-media prepends the variant's media in a stacked gallery;
    // animate it like the results grid and the cart's line items
    const stackedTrack = section.querySelector<HTMLElement>(
      '.product-media--stacked [data-rail-track]'
    )
    const reorder = stackedTrack
      ? autoAnimate(stackedTrack, { duration: 500, easing: 'ease-in-out' })
      : null

    // The gallery (tr-product-media) follows the variant itself; the section
    // only keeps ?variant= in the URL shareable.
    ns.addEventListener(
      section,
      themeConfig.themeEvents.productSelect,
      (event) => {
        const detail = readProductSelect(event)
        // Cards inside the section (e.g. a "Pairs well with" slider) emit too.
        if (detail?.product.id !== id) return
        const badge = section.querySelector<HTMLElement>(
          '.product-media [data-card-badge]'
        )
        if (badge && detail.variant) renderBadge(badge, detail.variant)

        const variantId = detail.variant?.id
        if (
          variantId == null ||
          !window.location.pathname.includes('/products/')
        ) {
          return
        }
        const url = new URL(window.location.href)
        url.searchParams.set('variant', String(variantId))
        url.searchParams.delete('option_values')
        history.replaceState({}, '', url.toString())
      }
    )

    return () => {
      reorder?.destroy?.()
      ns.destroy()
    }
  },
})
