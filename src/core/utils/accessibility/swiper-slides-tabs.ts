// Needs watchSlidesProgress. Off-screen slides are inert; partly visible ones
// stay tappable but leave the Tab order.

import type Swiper from 'swiper'

const FOCUSABLE = [
  'a[href]',
  'area[href]',
  'button',
  'input',
  'select',
  'textarea',
  'summary',
  'iframe',
  'audio[controls]',
  'video[controls]',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]',
].join(', ')

const ORIGINAL_TABINDEX = 'data-slide-original-tabindex'

const removeFromTabOrder = (element: Element): void => {
  if (!element.hasAttribute(ORIGINAL_TABINDEX)) {
    element.setAttribute(
      ORIGINAL_TABINDEX,
      element.getAttribute('tabindex') ?? ''
    )
  }
  element.setAttribute('tabindex', '-1')
}

const restoreTabOrder = (element: Element): void => {
  const original = element.getAttribute(ORIGINAL_TABINDEX)
  if (original === null) {
    return
  }
  element.removeAttribute(ORIGINAL_TABINDEX)
  if (original === '') {
    element.removeAttribute('tabindex')
  } else {
    element.setAttribute('tabindex', original)
  }
}

export const updateSlideTabIndexes = (
  swiper: Swiper,
  fullyVisibleMode = true
): void => {
  for (const slide of swiper.slides) {
    const isPartlyVisible = slide.classList.contains('swiper-slide-visible')
    const isAccessible = fullyVisibleMode
      ? slide.classList.contains('swiper-slide-fully-visible')
      : isPartlyVisible

    slide.inert = !isPartlyVisible

    const focusables = slide.querySelectorAll(FOCUSABLE)

    if (isAccessible) {
      slide.removeAttribute('aria-hidden')
      focusables.forEach(restoreTabOrder)
      if (slide.hasAttribute(ORIGINAL_TABINDEX)) {
        restoreTabOrder(slide)
      }
    } else {
      slide.setAttribute('aria-hidden', 'true')
      focusables.forEach(removeFromTabOrder)
      if (slide.hasAttribute('tabindex')) {
        removeFromTabOrder(slide)
      }
    }
  }
}
