import { getLocaleString } from '../../utils/locale/getLocaleString.js'

const HOTSPOT_BOUNDARY_MARGIN_PX = 8

class Hotspot extends HTMLElement {
  private points: HTMLElement[] = []
  private singleOpen = true
  private locatorArmed = false
  private locatorToggle: HTMLButtonElement | null = null
  private locatorReadout: HTMLElement | null = null
  private locatorImage: HTMLImageElement | null = null
  private locatorJsonDisplay: HTMLElement | null = null

  connectedCallback(): void {
    this.singleOpen = this.dataset.singleOpen !== 'false'
    this.points = Array.from(
      this.querySelectorAll<HTMLElement>('.js-hotspot-point')
    )

    this.addEventListener('click', this.onTriggerClick)
    document.addEventListener('shopify:block:select', this.onBlockSelect)
    document.addEventListener('shopify:block:deselect', this.onBlockDeselect)
    window.addEventListener('resize', this.onWindowResize)

    this.applyJsonPositionOverrides()
    this.initLocator()
    this.applyInitialOpenState()
  }

  disconnectedCallback(): void {
    this.removeEventListener('click', this.onTriggerClick)
    document.removeEventListener('shopify:block:select', this.onBlockSelect)
    document.removeEventListener('shopify:block:deselect', this.onBlockDeselect)
    window.removeEventListener('resize', this.onWindowResize)

    this.locatorToggle?.removeEventListener('click', this.onLocatorToggleClick)
    this.locatorImage?.removeEventListener('click', this.onLocatorImageClick)
  }

  // Liquid can't parse a JSON text setting, so pos_json overrides the
  // pos_x/pos_y custom properties here.
  private applyJsonPositionOverrides(): void {
    for (const point of this.points) {
      this.applyJsonPosition(
        point,
        point.dataset.posJson,
        '--point-x',
        '--point-y'
      )
      this.applyJsonPosition(
        point,
        point.dataset.posJsonMobile,
        '--point-x-mob',
        '--point-y-mob'
      )
    }
  }

  private applyJsonPosition(
    point: HTMLElement,
    raw: string | undefined,
    xProperty: string,
    yProperty: string
  ): void {
    if (!raw || raw.trim() === '') return

    try {
      const parsed: unknown = JSON.parse(raw)
      if (!this.isPositionJson(parsed)) {
        console.warn('Hotspot pos_json has an invalid shape', { raw })
        return
      }

      const x = Math.min(100, Math.max(0, parsed.x))
      const y = Math.min(100, Math.max(0, parsed.y))
      point.style.setProperty(xProperty, `${x}%`)
      point.style.setProperty(yProperty, `${y}%`)
    } catch (err) {
      console.warn('Failed to parse hotspot pos_json', { raw, err })
    }
  }

  private isPositionJson(value: unknown): value is { x: number; y: number } {
    return (
      typeof value === 'object' &&
      value !== null &&
      'x' in value &&
      'y' in value &&
      typeof value.x === 'number' &&
      typeof value.y === 'number' &&
      Number.isFinite(value.x) &&
      Number.isFinite(value.y)
    )
  }

  private isPointOpen(point: HTMLElement): boolean {
    const trigger = point.querySelector<HTMLButtonElement>(
      '.js-hotspot-point-trigger'
    )
    return trigger?.getAttribute('aria-expanded') === 'true'
  }

  private openPoint(point: HTMLElement): void {
    const trigger = point.querySelector<HTMLButtonElement>(
      '.js-hotspot-point-trigger'
    )
    const panel = point.querySelector<HTMLElement>('.js-hotspot-point-panel')
    if (!trigger || !panel) return

    panel.hidden = false
    trigger.setAttribute('aria-expanded', 'true')
    this.correctOverflow(point)
  }

  private closePoint(point: HTMLElement): void {
    const trigger = point.querySelector<HTMLButtonElement>(
      '.js-hotspot-point-trigger'
    )
    const panel = point.querySelector<HTMLElement>('.js-hotspot-point-panel')
    if (!trigger || !panel) return

    panel.hidden = true
    trigger.setAttribute('aria-expanded', 'false')
    panel.style.removeProperty('--stl-panel-offset-x')
    panel.style.removeProperty('--stl-panel-offset-y')
  }

  private closeAllExcept(except?: HTMLElement): void {
    for (const point of this.points) {
      if (point !== except) {
        this.closePoint(point)
      }
    }
  }

  private toggle(point: HTMLElement): void {
    const isOpen = this.isPointOpen(point)

    if (this.singleOpen) {
      this.closeAllExcept(point)
    }

    if (isOpen) {
      this.closePoint(point)
    } else {
      this.openPoint(point)
    }
  }

  private goToPoint(currentPoint: HTMLElement, targetId: string): void {
    if (!targetId) return

    const target = this.points.find((p) => p.dataset.pointId === targetId)
    if (!target || target === currentPoint) {
      console.warn('Hotspot arrow target point not found', { targetId })
      return
    }

    if (this.singleOpen) {
      this.closeAllExcept(target)
    } else {
      this.closePoint(currentPoint)
    }
    this.openPoint(target)
  }

  private getClippingRect(el: HTMLElement): {
    top: number
    right: number
    bottom: number
    left: number
  } {
    const ownRect = this.getBoundingClientRect()
    let rect = {
      top: Math.max(0, ownRect.top + HOTSPOT_BOUNDARY_MARGIN_PX),
      left: Math.max(0, ownRect.left + HOTSPOT_BOUNDARY_MARGIN_PX),
      right: Math.min(
        document.documentElement.clientWidth,
        ownRect.right - HOTSPOT_BOUNDARY_MARGIN_PX
      ),
      bottom: Math.min(
        document.documentElement.clientHeight,
        ownRect.bottom - HOTSPOT_BOUNDARY_MARGIN_PX
      ),
    }

    for (let node = el.parentElement; node; node = node.parentElement) {
      const style = getComputedStyle(node)
      if (style.overflowX === 'visible' && style.overflowY === 'visible') {
        continue
      }
      const nodeRect = node.getBoundingClientRect()
      rect = {
        top: Math.max(rect.top, nodeRect.top),
        left: Math.max(rect.left, nodeRect.left),
        right: Math.min(rect.right, nodeRect.right),
        bottom: Math.min(rect.bottom, nodeRect.bottom),
      }
    }

    return rect
  }

  // Refines the server-side anchor flip with a real measurement for cases the
  // 50% heuristic can't predict.
  private correctOverflow(point: HTMLElement): void {
    const trigger = point.querySelector<HTMLElement>(
      '.js-hotspot-point-trigger'
    )
    const panel = point.querySelector<HTMLElement>('.js-hotspot-point-panel')
    if (!trigger || !panel) return

    panel.style.removeProperty('--stl-panel-offset-x')
    panel.style.removeProperty('--stl-panel-offset-y')
    panel.style.removeProperty('--stl-panel-max-height')

    const boundary = this.getClippingRect(panel)
    const triggerRect = trigger.getBoundingClientRect()
    let panelRect = panel.getBoundingClientRect()

    let offsetX = 0
    if (panelRect.left < boundary.left) {
      offsetX = boundary.left - panelRect.left
    } else if (panelRect.right > boundary.right) {
      offsetX = boundary.right - panelRect.right
    }

    const naturallyBelow = panelRect.top >= triggerRect.bottom
    const gapY = naturallyBelow
      ? panelRect.top - triggerRect.bottom
      : triggerRect.top - panelRect.bottom
    const neededHeight = panelRect.height + gapY
    const spaceBelow = boundary.bottom - triggerRect.bottom
    const spaceAbove = triggerRect.top - boundary.top

    const flipY = naturallyBelow
      ? spaceBelow < neededHeight && spaceAbove > spaceBelow
      : spaceAbove < neededHeight && spaceBelow > spaceAbove
    const opensBelow = flipY ? !naturallyBelow : naturallyBelow

    const availableHeight = (opensBelow ? spaceBelow : spaceAbove) - gapY
    if (panelRect.height > availableHeight && availableHeight > 0) {
      panel.style.setProperty('--stl-panel-max-height', `${availableHeight}px`)
      panelRect = panel.getBoundingClientRect()
    }

    const targetTop = opensBelow
      ? triggerRect.bottom + gapY
      : triggerRect.top - gapY - panelRect.height
    const offsetY = targetTop - panelRect.top

    if (offsetX !== 0) {
      panel.style.setProperty('--stl-panel-offset-x', `${offsetX}px`)
    }
    if (offsetY !== 0) {
      panel.style.setProperty('--stl-panel-offset-y', `${offsetY}px`)
    }
  }

  private applyInitialOpenState(): void {
    const defaultOpenPoints = this.points.filter(
      (point) => point.dataset.openByDefault === 'true'
    )

    if (defaultOpenPoints.length === 0) return

    if (this.singleOpen) {
      const [first] = defaultOpenPoints
      if (first) this.openPoint(first)
      return
    }

    for (const point of defaultOpenPoints) {
      this.openPoint(point)
    }
  }

  private initLocator(): void {
    const toggle = this.querySelector<HTMLButtonElement>(
      '.js-hotspot-locator-toggle'
    )
    const readout = this.querySelector<HTMLElement>(
      '.js-hotspot-locator-readout'
    )
    const image = this.querySelector<HTMLImageElement>('.js-hotspot-image')
    const jsonDisplay = this.querySelector<HTMLElement>(
      '.js-hotspot-locator-json'
    )

    if (!toggle || !readout || !image) return

    this.locatorToggle = toggle
    this.locatorReadout = readout
    this.locatorImage = image
    this.locatorJsonDisplay = jsonDisplay

    toggle.addEventListener('click', this.onLocatorToggleClick)
    image.addEventListener('click', this.onLocatorImageClick)
  }

  private onTriggerClick = (event: MouseEvent): void => {
    const eventTarget = event.target
    if (!(eventTarget instanceof Element)) return

    const trigger = eventTarget.closest('.js-hotspot-point-trigger')
    if (trigger instanceof HTMLButtonElement) {
      const point = trigger.closest('.js-hotspot-point')
      if (point instanceof HTMLElement) this.toggle(point)
      return
    }

    const arrow = eventTarget.closest('.js-hotspot-point-arrow')
    if (arrow instanceof HTMLButtonElement) {
      const point = arrow.closest('.js-hotspot-point')
      if (point instanceof HTMLElement) {
        this.goToPoint(point, arrow.dataset.hotspotArrowTarget ?? '')
      }
    }
  }

  private onWindowResize = (): void => {
    for (const point of this.points) {
      if (this.isPointOpen(point)) {
        this.correctOverflow(point)
      }
    }
  }

  private onBlockSelect = (event: Event): void => {
    if (!(event instanceof CustomEvent)) return

    const detail: unknown = event.detail
    if (
      typeof detail !== 'object' ||
      detail === null ||
      !('blockId' in detail)
    ) {
      return
    }

    const { blockId } = detail
    if (typeof blockId !== 'string') return

    const blockEl = this.querySelector<HTMLElement>(
      `[data-shopify-editor-block*="${blockId}"]`
    )
    const point = blockEl?.closest<HTMLElement>('.js-hotspot-point')
    if (!point) return

    if (this.singleOpen) {
      this.closeAllExcept(point)
    }
    this.openPoint(point)
  }

  private onBlockDeselect = (event: Event): void => {
    if (!(event instanceof CustomEvent)) return

    const detail: unknown = event.detail
    if (
      typeof detail !== 'object' ||
      detail === null ||
      !('blockId' in detail)
    ) {
      return
    }

    const { blockId } = detail
    if (typeof blockId !== 'string') return

    const blockEl = this.querySelector<HTMLElement>(
      `[data-shopify-editor-block*="${blockId}"]`
    )
    const point = blockEl?.closest<HTMLElement>('.js-hotspot-point')
    if (!point) return

    this.closePoint(point)
  }

  private onLocatorToggleClick = (): void => {
    this.locatorArmed = !this.locatorArmed
    const toggle = this.locatorToggle
    const readout = this.locatorReadout
    if (!toggle || !readout) return

    toggle.setAttribute('aria-pressed', String(this.locatorArmed))
    toggle.textContent = getLocaleString(
      this.locatorArmed
        ? 'general.hotspot_locator.toggle_label_active'
        : 'general.hotspot_locator.toggle_label',
      {
        fallback: this.locatorArmed
          ? 'Click the image to read its position'
          : 'Find hotspot position',
      }
    )

    if (!this.locatorArmed) {
      readout.hidden = true
      if (this.locatorJsonDisplay) {
        this.locatorJsonDisplay.hidden = true
        this.locatorJsonDisplay.textContent = ''
      }
    }
  }

  private onLocatorImageClick = (event: MouseEvent): void => {
    if (!this.locatorArmed) return

    const image = this.locatorImage
    const readout = this.locatorReadout
    if (!image || !readout) return

    const rect = image.getBoundingClientRect()
    const x = Math.min(
      100,
      Math.max(0, ((event.clientX - rect.left) / rect.width) * 100)
    )
    const y = Math.min(
      100,
      Math.max(0, ((event.clientY - rect.top) / rect.height) * 100)
    )

    readout.hidden = false
    readout.textContent = getLocaleString('general.hotspot_locator.readout', {
      replacements: { x: x.toFixed(1), y: y.toFixed(1) },
      fallback: `X: ${x.toFixed(1)}%, Y: ${y.toFixed(1)}% — enter these into the block's Position settings`,
    })

    if (this.locatorJsonDisplay) {
      const json = JSON.stringify({
        x: Number(x.toFixed(1)),
        y: Number(y.toFixed(1)),
      })
      this.locatorJsonDisplay.hidden = false
      this.locatorJsonDisplay.textContent = getLocaleString(
        'general.hotspot_locator.json_label',
        {
          replacements: { json },
          fallback: `JSON: ${json}`,
        }
      )
    }
  }
}

export const registerHotspot = (): void => {
  if (customElements.get('tr-hotspot')) return
  customElements.define('tr-hotspot', Hotspot)
}
