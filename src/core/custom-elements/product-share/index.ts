import { getLocaleString } from '../../utils/locale/getLocaleString'

const RESET_DELAY = 3000

// Opens the system share sheet where there is one, otherwise copies the link
// and announces it in [data-share-status]
class ProductShare extends HTMLElement {
  private abort: AbortController | null = null
  private resetTimer: number | null = null

  connectedCallback(): void {
    this.abort = new AbortController()
    this.querySelector('button')?.addEventListener(
      'click',
      () => void this.share(),
      { signal: this.abort.signal }
    )
  }

  disconnectedCallback(): void {
    this.abort?.abort()
    this.abort = null
    if (this.resetTimer != null) window.clearTimeout(this.resetTimer)
  }

  private async share(): Promise<void> {
    const url = this.dataset.shareUrl ?? window.location.href
    const title = this.dataset.shareTitle ?? document.title
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, url })
      } catch {
        // Closing the share sheet rejects; nothing to report.
      }
      return
    }
    try {
      await navigator.clipboard.writeText(url)
      this.announce(getLocaleString('general.copy.success'))
    } catch {
      this.announce(getLocaleString('general.copy.error'))
    }
  }

  private announce(message: string): void {
    const status = this.querySelector('[data-share-status]')
    if (!status) return
    status.textContent = message
    if (this.resetTimer != null) window.clearTimeout(this.resetTimer)
    this.resetTimer = window.setTimeout(() => {
      status.textContent = ''
    }, RESET_DELAY)
  }
}

export const registerProductShare = (): void => {
  if (customElements.get('tr-product-share')) return
  customElements.define('tr-product-share', ProductShare)
}
