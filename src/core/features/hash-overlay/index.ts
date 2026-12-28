import {
  OVERLAY_HASH_PREFIXES,
  parseOverlayHash,
  openOverlay,
  closeOverlay,
} from './events'

const ANY_PREFIX_SELECTOR = Object.values(OVERLAY_HASH_PREFIXES)
  .map((prefix) => `a[href^="#${prefix}"]`)
  .join(', ')

// Delegated on document: triggers and dialogs live in different sections, each
// its own bundle.
const handleClick = (event: MouseEvent): void => {
  if (!(event.target instanceof Element)) return

  const anchor = event.target.closest<HTMLAnchorElement>(ANY_PREFIX_SELECTOR)
  if (!anchor) return

  const parsed = parseOverlayHash(new URL(anchor.href).hash)
  if (!parsed) return

  // pushState doesn't fire hashchange, so open explicitly.
  event.preventDefault()
  history.pushState(
    null,
    '',
    `#${OVERLAY_HASH_PREFIXES[parsed.kind]}${parsed.id}`
  )
  openOverlay(parsed.kind, parsed.id, anchor)
}

const handleHashState = (): void => {
  const parsed = parseOverlayHash(location.hash)
  if (parsed) {
    openOverlay(parsed.kind, parsed.id)
    return
  }
  closeOverlay('drawer')
  closeOverlay('modal')
}

export const registerHashOverlayListeners = (): void => {
  document.addEventListener('click', handleClick)
  window.addEventListener('popstate', handleHashState)
  window.addEventListener('hashchange', handleHashState)
}

// Must run after the Drawers/Modals scripts register their listeners
// (js-hp-section order in core/index.ts); events aren't replayed.
export const handleInitialOverlayHash = (): void => {
  const parsed = parseOverlayHash(location.hash)
  if (parsed) {
    openOverlay(parsed.kind, parsed.id)
  }
}
