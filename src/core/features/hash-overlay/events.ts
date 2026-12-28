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

const decode = (value: string): string => {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

// Merchants type the ID and the link separately ("Size guide" and
// #theme-modal-size-guide), and links arrive percent-encoded: both sides are
// compared in this form.
export const normalizeOverlayId = (id: string): string =>
  decode(id)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

export const parseOverlayHash = (
  hash: string
): { kind: OverlayKind; id: string } | undefined => {
  const raw = hash.replace(/^#/, '')
  for (const kind of OVERLAY_KINDS) {
    const prefix = OVERLAY_HASH_PREFIXES[kind]
    if (raw.startsWith(prefix)) {
      const id = normalizeOverlayId(raw.slice(prefix.length))
      return id === '' ? undefined : { kind, id }
    }
  }
  return undefined
}

// The dialog of this kind whose merchant-typed ID matches, in normalized form.
export const findOverlayDialog = (
  root: ParentNode,
  kind: OverlayKind,
  id: string
): HTMLElement | null => {
  const target = normalizeOverlayId(id)
  const attribute = kind === 'modal' ? 'data-modal-id' : 'data-drawer-id'
  for (const dialog of root.querySelectorAll<HTMLElement>(`[${attribute}]`)) {
    if (normalizeOverlayId(dialog.getAttribute(attribute) ?? '') === target) {
      return dialog
    }
  }
  return null
}

// A link that opens this overlay, to return focus to when the opener is gone.
export const findOverlayTrigger = (
  kind: OverlayKind,
  id: string
): HTMLElement | undefined => {
  const target = normalizeOverlayId(id)
  const links = document.querySelectorAll<HTMLAnchorElement>(
    `a[href*="#${OVERLAY_HASH_PREFIXES[kind]}"]`
  )
  for (const link of links) {
    const parsed = parseOverlayHash(new URL(link.href, location.href).hash)
    if (parsed?.kind === kind && parsed.id === target) return link
  }
  return undefined
}

// The layout marks <html> in the Theme Editor (request.design_mode).
export const isThemeEditor = (): boolean =>
  document.documentElement.classList.contains('shopify-design-mode')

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
  if (!parsed || parsed.kind !== kind || parsed.id !== normalizeOverlayId(id))
    return
  history.replaceState(null, '', location.pathname + location.search)
}
