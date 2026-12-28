import { getLocaleString } from '../../utils/locale/getLocaleString'

export const RAIL_CHANGE_EVENT = 'tr-scroll-rail:change'

const TRACK = '[data-rail-track]'
const FOCUSABLE =
  'a[href], button:not([disabled]), input, select, textarea, iframe, [tabindex]:not([tabindex="-1"])'
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

// A CSS scroll-snap carousel: [data-rail-track] scrolls, [data-rail-prev] and
// [data-rail-next] page it. Content can be inserted at any time, so rails
// filled by fetch work like server-rendered ones. With data-stack-from the
// CSS stacks it vertically and the buttons hide themselves.
export class ScrollRail extends HTMLElement {
  private abort: AbortController | null = null
  private items: HTMLElement[] = []
  private visibility: IntersectionObserver | null = null
  private mutations: MutationObserver | null = null
  private resize: ResizeObserver | null = null
  private frame: number | null = null
  private index = 0

  connectedCallback(): void {
    const track = this.track()
    if (!track) return
    this.abort = new AbortController()
    const { signal } = this.abort

    this.setAttribute('role', 'region')
    this.setAttribute('aria-roledescription', 'carousel')
    if (!this.hasAttribute('aria-label')) {
      this.setAttribute(
        'aria-label',
        this.dataset.label ??
          getLocaleString('accessibility.carousel.label', {
            fallback: 'Carousel',
          })
      )
    }

    this.querySelector('[data-rail-prev]')?.addEventListener(
      'click',
      () => this.page(-1),
      { signal }
    )
    this.querySelector('[data-rail-next]')?.addEventListener(
      'click',
      () => this.page(1),
      { signal }
    )
    track.addEventListener('scroll', () => this.schedule(), {
      passive: true,
      signal,
    })

    this.visibility = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target instanceof HTMLElement) {
            // Fully off-screen slides leave the Tab order (docs/a11y/carousel.md).
            entry.target.inert = entry.intersectionRatio === 0
          }
        }
      },
      { root: track, threshold: [0, 0.01] }
    )
    this.mutations = new MutationObserver(() => this.refresh())
    this.mutations.observe(track, { childList: true })
    this.resize = new ResizeObserver(() => this.schedule())
    this.resize.observe(track)
    this.refresh()
    this.classList.add('is-ready')
  }

  disconnectedCallback(): void {
    this.abort?.abort()
    this.visibility?.disconnect()
    this.mutations?.disconnect()
    this.resize?.disconnect()
    if (this.frame !== null) cancelAnimationFrame(this.frame)
    this.classList.remove('is-ready')
  }

  get length(): number {
    return this.items.length
  }

  scrollToIndex(index: number): void {
    const item = this.items[Math.max(0, Math.min(index, this.length - 1))]
    if (item) this.scrollToItem(item)
  }

  scrollToItem(item: HTMLElement): void {
    const track = this.track()
    if (!track || !track.contains(item)) return
    track.scrollTo({
      left: item.offsetLeft,
      behavior: this.behavior(),
    })
  }

  private track(): HTMLElement | null {
    return this.querySelector<HTMLElement>(TRACK)
  }

  private behavior(): ScrollBehavior {
    return window.matchMedia(REDUCED_MOTION).matches ? 'auto' : 'smooth'
  }

  private page(direction: 1 | -1): void {
    const track = this.track()
    if (!track) return
    track.scrollBy({
      left: direction * track.clientWidth * 0.9,
      behavior: this.behavior(),
    })
  }

  private refresh(): void {
    const track = this.track()
    if (!track || !this.visibility) return
    this.visibility.disconnect()
    // Slides take the carousel's group role, so a <ul> track can't stay a list.
    if (
      (track instanceof HTMLUListElement ||
        track instanceof HTMLOListElement) &&
      !track.hasAttribute('data-rail-focus')
    ) {
      track.setAttribute('role', 'none')
    }
    this.items = Array.from(track.children).filter(
      (child): child is HTMLElement => child instanceof HTMLElement
    )
    const template = getLocaleString('accessibility.carousel.slide', {
      fallback: 'Slide {{ index }} of {{ total }}',
    })
    this.items.forEach((item, i) => {
      item.setAttribute('role', 'group')
      item.setAttribute('aria-roledescription', 'slide')
      item.setAttribute(
        'aria-label',
        template
          .replace(/{{\s*index\s*}}/, String(i + 1))
          .replace(/{{\s*total\s*}}/, String(this.length))
      )
      this.visibility?.observe(item)
    })
    this.schedule()
  }

  // Images-only rails have nothing to Tab to, so the track takes focus and
  // scrolls with the arrow keys (axe scrollable-region-focusable).
  private updateTrackFocus(track: HTMLElement, scrollable: boolean): void {
    const ownsFocus = track.hasAttribute('data-rail-focus')
    const needsFocus =
      scrollable && (ownsFocus || !track.querySelector(FOCUSABLE))
    if (needsFocus === ownsFocus) return
    track.toggleAttribute('data-rail-focus', needsFocus)
    if (needsFocus) {
      track.tabIndex = 0
      track.setAttribute('role', 'group')
      track.setAttribute('aria-label', this.getAttribute('aria-label') ?? '')
      return
    }
    track.removeAttribute('tabindex')
    track.removeAttribute('aria-label')
    track.setAttribute('role', 'none')
  }

  private schedule(): void {
    if (this.frame !== null) return
    this.frame = requestAnimationFrame(() => {
      this.frame = null
      this.update()
    })
  }

  private update(): void {
    const track = this.track()
    if (!track) return
    const max = track.scrollWidth - track.clientWidth
    const scrollable = max > 1
    this.toggleAttribute('data-scrollable', scrollable)
    this.updateTrackFocus(track, scrollable)
    const prev = this.querySelector<HTMLButtonElement>('[data-rail-prev]')
    const next = this.querySelector<HTMLButtonElement>('[data-rail-next]')
    if (prev) prev.disabled = track.scrollLeft <= 1
    if (next) next.disabled = track.scrollLeft >= max - 1

    // The track is the items' offset parent (position: relative in CSS).
    const start = track.scrollLeft
    const index = this.items.reduce(
      (best, item, i) =>
        Math.abs(item.offsetLeft - start) <
        Math.abs((this.items[best]?.offsetLeft ?? 0) - start)
          ? i
          : best,
      0
    )
    if (index !== this.index) {
      this.index = index
      this.dispatchEvent(
        new CustomEvent(RAIL_CHANGE_EVENT, { detail: { index } })
      )
    }
  }
}

export const registerScrollRail = (): void => {
  if (customElements.get('tr-scroll-rail')) return
  customElements.define('tr-scroll-rail', ScrollRail)
}
