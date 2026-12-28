import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { initHoverImage } from './hoverImage'

const SRCSET = '/a.jpg 240w, /a-480.jpg 480w'

const makeCard = (): { card: HTMLElement; img: HTMLImageElement } => {
  const card = document.createElement('div')
  const img = document.createElement('img')
  img.className = 'js-product-card-hover-image'
  img.dataset.srcset = SRCSET
  card.append(img)
  document.body.append(card)
  return { card, img }
}

const mockHover = (matches: boolean): void => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches }))
  )
}

const setReadyState = (state: DocumentReadyState): void => {
  Object.defineProperty(document, 'readyState', {
    configurable: true,
    get: () => state,
  })
}

describe('initHoverImage', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('requestIdleCallback', undefined)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    document.body.replaceChildren()
  })

  it('waits for the page load event before loading', () => {
    mockHover(true)
    setReadyState('interactive')
    const { card, img } = makeCard()
    initHoverImage(card)

    vi.runAllTimers()
    expect(img.hasAttribute('srcset')).toBe(false)

    window.dispatchEvent(new Event('load'))
    vi.runAllTimers()
    expect(img.getAttribute('srcset')).toBe(SRCSET)
  })

  it('loads on the first hover before the page has loaded', () => {
    mockHover(true)
    setReadyState('loading')
    const { card, img } = makeCard()
    initHoverImage(card)

    card.dispatchEvent(new Event('pointerenter'))
    expect(img.getAttribute('srcset')).toBe(SRCSET)
    img.dispatchEvent(new Event('load'))
    expect(img.hasAttribute('data-loaded')).toBe(true)
  })

  it('never loads on devices that cannot hover', () => {
    mockHover(false)
    setReadyState('complete')
    const { card, img } = makeCard()
    initHoverImage(card)

    card.dispatchEvent(new Event('pointerenter'))
    vi.runAllTimers()
    expect(img.hasAttribute('srcset')).toBe(false)
  })

  it('cancels the pending load on cleanup', () => {
    mockHover(true)
    setReadyState('complete')
    const { card, img } = makeCard()
    initHoverImage(card)()

    vi.runAllTimers()
    expect(img.hasAttribute('srcset')).toBe(false)
  })
})
