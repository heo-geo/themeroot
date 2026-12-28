import { themeConfig } from '../../themeConfig'

const CONTROL = 'a[href], button[data-pagination-next]'
const APPEND_MODES = new Set(['load-more', 'infinite'])
const OBSERVER_MARGIN = '200px'
const RETRY_DELAY = 100
const MAX_RETRIES = 30

class Pagination extends HTMLElement {
  private observer: IntersectionObserver | null = null
  private loading = false
  private retries = 0
  private retryTimer: number | null = null

  private get mode(): string {
    return this.getAttribute('data-mode') ?? ''
  }

  private controlUrl(control: HTMLElement): string | null {
    const url =
      control instanceof HTMLAnchorElement
        ? control.getAttribute('href')
        : control.getAttribute('data-pagination-next')
    return url != null && url !== '' ? url : null
  }

  private navigate(control: HTMLElement, url: string): boolean {
    const append = APPEND_MODES.has(this.mode)

    if (append && control instanceof HTMLButtonElement) {
      control.setAttribute('aria-busy', 'true')
      control.disabled = true
    }

    return !this.dispatchEvent(
      new CustomEvent(themeConfig.paginationEvents.navigate, {
        bubbles: true,
        cancelable: true,
        detail: { url, append },
      })
    )
  }

  private handleClick = (event: Event): void => {
    const target = event.target
    if (!(target instanceof Element)) {
      return
    }

    const control = target.closest(CONTROL)
    if (!(control instanceof HTMLElement) || !this.contains(control)) {
      return
    }

    const url = this.controlUrl(control)
    if (url == null) {
      return
    }

    event.preventDefault()
    this.navigate(control, url)
  }

  private handleIntersect(control: HTMLElement): void {
    if (this.loading) {
      return
    }

    const url = this.controlUrl(control)
    if (url == null) {
      this.observer?.disconnect()
      return
    }

    if (this.navigate(control, url)) {
      this.loading = true
      this.observer?.disconnect()
      return
    }

    if (this.retries >= MAX_RETRIES) {
      return
    }
    this.retries += 1
    this.observer?.unobserve(control)
    this.retryTimer = window.setTimeout(() => {
      this.retryTimer = null
      if (this.isConnected) {
        this.observer?.observe(control)
      }
    }, RETRY_DELAY)
  }

  private startObserving(): void {
    const control = this.querySelector(CONTROL)
    if (!(control instanceof HTMLElement)) {
      return
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            this.handleIntersect(control)
          }
        }
      },
      { rootMargin: OBSERVER_MARGIN }
    )
    this.observer.observe(control)
  }

  connectedCallback(): void {
    this.addEventListener('click', this.handleClick)
    if (this.mode === 'infinite') {
      this.startObserving()
    }
  }

  disconnectedCallback(): void {
    this.removeEventListener('click', this.handleClick)
    this.observer?.disconnect()
    this.observer = null
    if (this.retryTimer !== null) {
      window.clearTimeout(this.retryTimer)
      this.retryTimer = null
    }
  }
}

export const registerPagination = (): void => {
  if (customElements.get('tr-pagination')) {
    return
  }
  customElements.define('tr-pagination', Pagination)
}
