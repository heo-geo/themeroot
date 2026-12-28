import { themeConfig } from '../../themeConfig'

// closeAll is only dispatched right before another overlay opens: close
// instantly, its backdrop takes over.
export type OverlayCloseAllDetail = { handoff?: boolean }

export const dispatchCloseAll = (): void => {
  document.dispatchEvent(
    new CustomEvent<OverlayCloseAllDetail>(themeConfig.overlayEvents.closeAll, {
      detail: { handoff: true },
    })
  )
}

const isOverlayCloseAllDetail = (
  value: unknown
): value is OverlayCloseAllDetail => {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  return !('handoff' in value) || typeof value.handoff === 'boolean'
}

// Applies an overlay's open/close class change without its backdrop fade, so
// two backdrops never cross-fade during a handoff. Reading the backdrop's
// (::before) computed style commits the change while `.no-fade` is on; a rAF
// alone can run before the browser recalculates styles, and the fade plays.
export const withoutBackdropFade = (
  overlay: HTMLElement,
  change: () => void
): void => {
  overlay.classList.add('no-fade')
  change()
  void getComputedStyle(overlay, '::before').opacity
  window.requestAnimationFrame(() => overlay.classList.remove('no-fade'))
}

export const isHandoffCloseAll = (event: Event): boolean => {
  if (!(event instanceof CustomEvent)) {
    return false
  }
  const detail: unknown = event.detail
  return isOverlayCloseAllDetail(detail) && detail.handoff === true
}
