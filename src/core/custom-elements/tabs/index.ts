import { tabIndexForKey } from './keyboard'

const FOCUSABLE =
  'a[href], button, input, select, textarea, summary, iframe, [tabindex]:not([tabindex="-1"])'

// Fired on every selection (including the first, on build) with the active
// tab's panel, e.g. for <tr-tab-media> to show that tab's image.
export const TABS_CHANGE_EVENT = 'tr-tabs:change'

export type TabsChangeDetail = { index: number; panel: HTMLElement }

type Tab = {
  button: HTMLButtonElement
  heading: HTMLElement
  panel: HTMLElement
}

/**
 * Upgrades Tab blocks (heading + panel, readable as stacked sections without
 * JS) into an APG tablist with automatic activation.
 */
class Tabs extends HTMLElement {
  private list: HTMLElement | null = null
  private tabs: Tab[] = []
  private selected = 0
  private observer: MutationObserver | null = null
  private rebuildFrame: number | null = null

  private handleClick = (event: Event): void => {
    const target = event.target
    if (!(target instanceof Element)) return
    const button = target.closest('[role="tab"]')
    const index = this.tabs.findIndex((tab) => tab.button === button)
    if (index >= 0) this.select(index, false)
  }

  private handleKeydown = (event: KeyboardEvent): void => {
    const next = tabIndexForKey(event.key, this.selected, this.tabs.length)
    if (next === null) return
    event.preventDefault()
    this.select(next, true)
  }

  // The Theme Editor fires this on the selected block's element; it bubbles here
  private handleBlockSelect = (event: Event): void => {
    const target = event.target
    if (!(target instanceof Element)) return
    const index = this.tabs.findIndex((tab) =>
      tab.panel.parentElement?.contains(target)
    )
    if (index >= 0) this.select(index, false)
  }

  connectedCallback(): void {
    this.list = this.querySelector<HTMLElement>(':scope > .js-tabs-list')
    if (!this.list) return
    this.list.addEventListener('click', this.handleClick)
    this.list.addEventListener('keydown', this.handleKeydown)
    this.addEventListener('shopify:block:select', this.handleBlockSelect)
    // The Theme Editor re-renders a single Tab block in place
    this.observer = new MutationObserver(() => this.scheduleRebuild())
    this.observer.observe(this, { childList: true })
    this.build()
  }

  disconnectedCallback(): void {
    this.list?.removeEventListener('click', this.handleClick)
    this.list?.removeEventListener('keydown', this.handleKeydown)
    this.removeEventListener('shopify:block:select', this.handleBlockSelect)
    this.observer?.disconnect()
    this.observer = null
    if (this.rebuildFrame !== null) cancelAnimationFrame(this.rebuildFrame)
    this.rebuildFrame = null
  }

  private scheduleRebuild(): void {
    if (this.rebuildFrame !== null) return
    this.rebuildFrame = requestAnimationFrame(() => {
      this.rebuildFrame = null
      this.build()
    })
  }

  private build(): void {
    const list = this.list
    if (!list) return
    const tabs: Tab[] = []
    for (const block of this.querySelectorAll<HTMLElement>(
      ':scope > .js-tab'
    )) {
      const heading = block.querySelector<HTMLElement>(
        ':scope > .js-tab-heading'
      )
      const panel = block.querySelector<HTMLElement>(':scope > .js-tab-panel')
      if (!heading || !panel || !panel.id) continue
      const button = document.createElement('button')
      button.type = 'button'
      button.id = `${panel.id}-tab`
      button.setAttribute('role', 'tab')
      button.setAttribute('aria-controls', panel.id)
      button.textContent = heading.textContent?.trim() ?? ''
      heading.hidden = true
      panel.setAttribute('role', 'tabpanel')
      panel.setAttribute('aria-labelledby', button.id)
      // APG: a panel is a Tab stop only when nothing inside it is.
      if (!panel.querySelector(FOCUSABLE)) panel.tabIndex = 0
      else panel.removeAttribute('tabindex')
      tabs.push({ button, heading, panel })
    }
    this.tabs = tabs
    list.replaceChildren(...tabs.map((tab) => tab.button))
    list.hidden = tabs.length === 0
    this.select(Math.min(this.selected, Math.max(tabs.length - 1, 0)), false)
  }

  private select(index: number, focus: boolean): void {
    this.selected = index
    this.tabs.forEach((tab, i) => {
      const active = i === index
      tab.button.setAttribute('aria-selected', String(active))
      tab.button.tabIndex = active ? 0 : -1
      tab.panel.hidden = !active
    })
    if (focus) this.tabs[index]?.button.focus()
    const panel = this.tabs[index]?.panel
    if (panel) {
      this.dispatchEvent(
        new CustomEvent<TabsChangeDetail>(TABS_CHANGE_EVENT, {
          bubbles: true,
          detail: { index, panel },
        })
      )
    }
  }
}

export const registerTabs = (): void => {
  if (customElements.get('tr-tabs')) return
  customElements.define('tr-tabs', Tabs)
}
