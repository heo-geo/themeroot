import { themeConfig } from '../../themeConfig'
import { dispatchCloseAll } from '../overlay/events'

export type OverlayKind = 'drawer' | 'modal'

export const OVERLAY_HASH_PREFIXES: Record<OverlayKind, string> = {
  drawer: 'theme-drawer-',
  modal: 'theme-modal-',
}

const OPEN_EVENT: Record<OverlayKind, string> = {
  drawer: themeConfig.overlayEvents.drawerOpen,
  modal: themeConfig.overlayEvents.modalOpen,
}

const CLOSE_EVENT: Record<OverlayKind, string> = {
  drawer: themeConfig.overlayEvents.drawerClose,
  modal: themeConfig.overlayEvents.modalClose,
}

export type OverlayOpenDetail = {
  kind: OverlayKind
  id: string
  trigger?: HTMLElement
}

export const isOverlayOpenDetail = (
  value: unknown
): value is OverlayOpenDetail => {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  if (
    !('kind' in value) ||
    (value.kind !== 'drawer' && value.kind !== 'modal')
  ) {
    return false
  }

  if (!('id' in value) || typeof value.id !== 'string') {
    return false
  }

  return (
    !('trigger' in value) ||
    value.trigger === undefined ||
    value.trigger instanceof HTMLElement
  )
}

const OVERLAY_KINDS: OverlayKind[] = ['drawer', 'modal']

export const parseOverlayHash = (
  hash: string
): { kind: OverlayKind; id: string } | undefined => {
  const raw = hash.replace(/^#/, '')
  for (const kind of OVERLAY_KINDS) {
    const prefix = OVERLAY_HASH_PREFIXES[kind]
    if (raw.startsWith(prefix)) {
      return { kind, id: raw.slice(prefix.length) }
    }
  }
  return undefined
}

export const openOverlay = (
  kind: OverlayKind,
  id: string,
  trigger?: HTMLElement
): void => {
  dispatchCloseAll()
  document.dispatchEvent(
    new CustomEvent<OverlayOpenDetail>(OPEN_EVENT[kind], {
      detail: { kind, id, trigger },
    })
  )
}

export const closeOverlay = (kind: OverlayKind): void => {
  document.dispatchEvent(new CustomEvent(CLOSE_EVENT[kind]))
}

// Clear the hash on non-Back closes, or a reload would reopen this overlay.
export const clearOverlayHash = (kind: OverlayKind, id: string): void => {
  const parsed = parseOverlayHash(location.hash)
  if (!parsed || parsed.kind !== kind || parsed.id !== id) return
  history.replaceState(null, '', location.pathname + location.search)
}
