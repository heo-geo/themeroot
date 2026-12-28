import { getLocaleString } from '../../utils/locale/getLocaleString'

const BUTTON = 'button'
const STATUS = '[data-copy-status]'
const RESET_DELAY = 3000

// Copies its `data-copy-text` to the clipboard when its button is pressed and
// announces the result in its [data-copy-status] live region
class CopyButton extends HTMLElement {
  private abort: AbortController | null = null
  private resetTimer: number | null = null

  connectedCallback(): void {
    this.abort = new AbortController()
    this.querySelector(BUTTON)?.addEventListener(
      'click',
      () => void this.copy(),
      { signal: this.abort.signal }
    )
    this.classList.add('is-ready')
  }

  disconnectedCallback(): void {
    this.abort?.abort()
    this.abort = null
    if (this.resetTimer != null) window.clearTimeout(this.resetTimer)
    this.classList.remove('is-ready')
  }

  private async copy(): Promise<void> {
    const text = this.getAttribute('data-copy-text') ?? ''
    try {
      await navigator.clipboard.writeText(text)
      this.announce(getLocaleString('general.copy.success'))
    } catch {
      this.announce(getLocaleString('general.copy.error'))
    }
  }

  private announce(message: string): void {
    const status = this.querySelector(STATUS)
    if (!status) return
    status.textContent = message
    if (this.resetTimer != null) window.clearTimeout(this.resetTimer)
    this.resetTimer = window.setTimeout(() => {
      status.textContent = ''
    }, RESET_DELAY)
  }
}

export const registerCopyButton = (): void => {
  if (customElements.get('tr-copy-button')) return
  customElements.define('tr-copy-button', CopyButton)
}
