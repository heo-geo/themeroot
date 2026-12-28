import { afterEach, describe, expect, it, vi } from 'vitest'
import { fitImageSizes, renderedWidth, shopifySrcset } from './index'

describe('renderedWidth', () => {
  const square = { width: 300, height: 300 }

  it('is the box width when the image has the same shape', () => {
    expect(renderedWidth(square, { width: 1000, height: 1000 }, 'cover')).toBe(
      300
    )
  })

  it('grows past the box when cover crops a wider image', () => {
    expect(renderedWidth(square, { width: 1500, height: 1000 }, 'cover')).toBe(
      450
    )
  })

  it('keeps the box width when cover crops a taller image', () => {
    expect(renderedWidth(square, { width: 1000, height: 1500 }, 'cover')).toBe(
      300
    )
  })

  it('shrinks when contain letterboxes a taller image', () => {
    expect(
      renderedWidth(square, { width: 1000, height: 1500 }, 'contain')
    ).toBe(200)
  })

  it('falls back to the box width without image dimensions', () => {
    expect(renderedWidth(square, { width: 0, height: 0 }, 'cover')).toBe(300)
  })
})

describe('fitImageSizes', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    document.body.replaceChildren()
  })

  const makeImage = (box: { width: number; height: number }) => {
    const picture = document.createElement('picture')
    const source = document.createElement('source')
    const img = document.createElement('img')
    img.setAttribute('width', '1500')
    img.setAttribute('height', '1000')
    img.style.objectFit = 'cover'
    img.sizes = '20vw'
    picture.append(source, img)
    document.body.append(picture)
    vi.spyOn(img, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ x: 0, y: 0, ...box })
    )
    return { img, source }
  }

  it('sets the measured, crop-aware width on the image and its sources', () => {
    const { img, source } = makeImage({ width: 280, height: 280 })
    fitImageSizes(img)
    expect(img.sizes).toBe('420px')
    expect(source.sizes).toBe('420px')
  })

  it('leaves sizes alone while the image has no box', () => {
    const { img } = makeImage({ width: 0, height: 0 })
    fitImageSizes(img)
    expect(img.sizes).toBe('20vw')
  })

  it('keeps a loaded file that is already sharp enough', () => {
    const { img } = makeImage({ width: 280, height: 280 })
    vi.stubGlobal('devicePixelRatio', 2)
    vi.spyOn(img, 'complete', 'get').mockReturnValue(true)
    vi.spyOn(img, 'naturalWidth', 'get').mockReturnValue(1080)
    fitImageSizes(img)
    expect(img.sizes).toBe('20vw')
  })
})

describe('shopifySrcset', () => {
  const src = '//shop.example/cdn/files/a.jpg?v=1'

  it('lists each width up to the original, then the original', () => {
    expect(shopifySrcset(src, [240, 480, 960], 700)).toBe(
      [
        `${window.location.protocol}//shop.example/cdn/files/a.jpg?v=1&width=240 240w`,
        `${window.location.protocol}//shop.example/cdn/files/a.jpg?v=1&width=480 480w`,
        `${window.location.protocol}//shop.example/cdn/files/a.jpg?v=1 700w`,
      ].join(', ')
    )
  })

  it('lists every width when the original size is unknown', () => {
    expect(shopifySrcset(src, [240, 480]).split(', ')).toHaveLength(2)
  })
})
