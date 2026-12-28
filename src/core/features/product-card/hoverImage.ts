import { makeEventNamespace } from '../../utils/events/makeEventNamespace'
import { measuredSizes } from '../../utils/images'

const HOVER_IMAGE = '.js-product-card-hover-image'
const CAN_HOVER = '(hover: hover) and (pointer: fine)'

const loadHoverImage = (img: HTMLImageElement): void => {
  const srcset = img.dataset.srcset
  if (!srcset || img.hasAttribute('srcset')) return

  img.addEventListener('load', () => img.setAttribute('data-loaded', ''), {
    once: true,
  })
  img.sizes = measuredSizes(img) ?? '50vw'
  img.srcset = srcset
}

const whenIdle = (callback: () => void): (() => void) => {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(callback, { timeout: 2000 })
    return () => window.cancelIdleCallback(id)
  }
  // Safari before 18.4 has no requestIdleCallback.
  const id = setTimeout(callback, 200)
  return () => clearTimeout(id)
}

/**
 * Hover images stay unloaded until the page has finished loading, so they
 * never compete with the visible images. A first hover loads one sooner.
 */
export const initHoverImage = (card: HTMLElement): (() => void) => {
  const img = card.querySelector<HTMLImageElement>(HOVER_IMAGE)
  if (!img || !window.matchMedia(CAN_HOVER).matches) return () => {}

  const ns = makeEventNamespace()
  let cancelIdle = (): void => {}
  const load = (): void => loadHoverImage(img)
  const schedule = (): void => {
    cancelIdle = whenIdle(load)
  }

  ns.addEventListener(card, 'pointerenter', load, { once: true })
  if (document.readyState === 'complete') {
    schedule()
  } else {
    ns.addEventListener(window, 'load', schedule, { once: true })
  }

  return () => {
    cancelIdle()
    ns.destroy()
  }
}
