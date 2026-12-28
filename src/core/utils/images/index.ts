type Size = { width: number; height: number }

export const CARD_IMAGE_WIDTHS = [240, 360, 480, 640, 800, 1080, 1440, 1920]

// The CSS width the image is drawn at. `cover` scales an image whose aspect
// differs from its box past the box's width, so its sides are cropped off.
export const renderedWidth = (box: Size, image: Size, fit: string): number => {
  if (
    box.width <= 0 ||
    box.height <= 0 ||
    image.width <= 0 ||
    image.height <= 0
  )
    return box.width
  const scaledToHeight = (box.height * image.width) / image.height
  if (fit === 'cover') return Math.max(box.width, scaledToHeight)
  if (fit === 'contain' || fit === 'scale-down')
    return Math.min(box.width, scaledToHeight)
  return box.width
}

const attribute = (img: HTMLImageElement, name: string): number =>
  Number(img.getAttribute(name)) || 0

// The `sizes` value that matches how the image is laid out now, or null while
// it has no box (inside a closed drawer or a hidden tab).
export const measuredSizes = (img: HTMLImageElement): string | null => {
  const rect = img.getBoundingClientRect()
  if (rect.width <= 0) return null
  const width = renderedWidth(
    rect,
    { width: attribute(img, 'width'), height: attribute(img, 'height') },
    getComputedStyle(img).objectFit
  )
  return `${Math.ceil(width)}px`
}

// Server-rendered `sizes` can only guess a card's width, which depends on the
// rail or grid it lands in. Measuring it keeps the image sharp in every
// browser; `sizes="auto"` does the same natively but not in Safari.
export const fitImageSizes = (img: HTMLImageElement): void => {
  const sizes = measuredSizes(img)
  if (!sizes || sizes === img.getAttribute('sizes')) return
  // A file that is already sharp enough stays: a smaller one would be a
  // second download for nothing.
  if (img.complete && img.naturalWidth >= parseFloat(sizes) * devicePixelRatio)
    return
  img.sizes = sizes
  img
    .closest('picture')
    ?.querySelectorAll('source')
    .forEach((source) => {
      source.sizes = sizes
    })
}

// Refits whenever the image's box changes size (a rail reflowing, a drawer
// opening, the window turning).
export const observeImageSizes = (images: HTMLImageElement[]): (() => void) => {
  if (images.length === 0) return () => {}
  const observer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      if (entry.target instanceof HTMLImageElement) fitImageSizes(entry.target)
    }
  })
  images.forEach((img) => observer.observe(img))
  return () => observer.disconnect()
}

// A srcset for a Shopify CDN image URL, without widths past the original.
export const shopifySrcset = (
  src: string,
  widths: number[],
  originalWidth?: number
): string => {
  const usable = originalWidth
    ? widths.filter((width) => width <= originalWidth)
    : widths
  const candidates = usable.map((width) => {
    const url = new URL(src, window.location.origin)
    url.searchParams.set('width', String(width))
    return `${url.toString()} ${width}w`
  })
  const largest = usable[usable.length - 1] ?? 0
  if (originalWidth && originalWidth > largest) {
    const url = new URL(src, window.location.origin)
    url.searchParams.delete('width')
    candidates.push(`${url.toString()} ${originalWidth}w`)
  }
  return candidates.join(', ')
}
