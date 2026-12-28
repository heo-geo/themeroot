class DropdownItem extends HTMLElement {
  private trigger: HTMLButtonElement | null = null
  private panel: HTMLElement | null = null
  private handleClick = () => this.toggle()
  private openRaf: number | null = null
  private closeRaf: number | null = null
  private closeTransitionHandler: (() => void) | null = null

  connectedCallback(): void {
    this.trigger = this.querySelector<HTMLButtonElement>(
      '.js-accordion-trigger'
    )
    this.panel = this.querySelector<HTMLElement>('.js-accordion-panel')
    if (!this.trigger || !this.panel) return
    this.trigger.addEventListener('click', this.handleClick)
  }

  disconnectedCallback(): void {
    this.trigger?.removeEventListener('click', this.handleClick)
    this.cancelPending()
  }

  private cancelPending(): void {
    if (this.openRaf !== null) {
      cancelAnimationFrame(this.openRaf)
      this.openRaf = null
    }
    if (this.closeRaf !== null) {
      cancelAnimationFrame(this.closeRaf)
      this.closeRaf = null
    }
    if (this.closeTransitionHandler && this.panel) {
      this.panel.removeEventListener(
        'transitionend',
        this.closeTransitionHandler
      )
      this.closeTransitionHandler = null
    }
  }

  private toggle(): void {
    const expanded = this.trigger?.getAttribute('aria-expanded') === 'true'
    if (expanded) {
      this.close()
    } else {
      this.open()
    }
  }

  private open(): void {
    if (!this.trigger || !this.panel) return
    this.cancelPending()
    this.trigger.setAttribute('aria-expanded', 'true')
    this.panel.removeAttribute('hidden')
    this.openRaf = requestAnimationFrame(() => {
      this.openRaf = null
      if (this.panel) {
        this.panel.style.height = `${this.panel.scrollHeight}px`
      }
    })
  }

  private close(): void {
    if (!this.trigger || !this.panel) return
    this.cancelPending()
    this.trigger.setAttribute('aria-expanded', 'false')
    const panel = this.panel
    // Pin the rendered height so the close transition always has a start value.
    panel.style.height = `${panel.scrollHeight}px`
    this.closeRaf = requestAnimationFrame(() => {
      this.closeRaf = null
      panel.style.height = '0'
      const onEnd = () => {
        panel.removeEventListener('transitionend', onEnd)
        panel.setAttribute('hidden', '')
        this.closeTransitionHandler = null
      }
      this.closeTransitionHandler = onEnd
      panel.addEventListener('transitionend', onEnd)
    })
  }
}

export const registerDropdownItem = (): void => {
  if (customElements.get('tr-dropdown-item')) return
  customElements.define('tr-dropdown-item', DropdownItem)
}
