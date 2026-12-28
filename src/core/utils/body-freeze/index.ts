// Ref count lives on document.body: each section bundle has its own module
// scope.
//
// Locks scroll with `overflow: hidden` on <html> (.o-scroll-lock in
// _objects.scss). The page never moves: pinning <body> with position: fixed
// re-layered and repainted the whole page, which flashed behind every drawer.
// <body> is padded by the removed scrollbar's width instead of reserving a
// scrollbar gutter, which fixed drawers and backdrops can't cover.

const LOCK_CLASS = 'o-scroll-lock'
const GAP_PROPERTY = '--scroll-lock-gap'
const FREEZE_COUNT_ATTR = 'data-freeze-count'

const getFreezeCount = (): number =>
  Number(document.body.getAttribute(FREEZE_COUNT_ATTR)) || 0

export const freezeBody = (): void => {
  const count = getFreezeCount() + 1
  document.body.setAttribute(FREEZE_COUNT_ATTR, String(count))
  if (count === 1) {
    const root = document.documentElement
    const gap = Math.max(0, window.innerWidth - root.clientWidth)
    root.style.setProperty(GAP_PROPERTY, `${gap}px`)
    root.classList.add(LOCK_CLASS)
  }
}

export const isBodyFrozen = (): boolean => getFreezeCount() > 0

export const unfreezeBody = (): void => {
  const count = getFreezeCount()
  if (count <= 0) {
    return
  }

  const next = count - 1
  if (next > 0) {
    document.body.setAttribute(FREEZE_COUNT_ATTR, String(next))
    return
  }

  document.body.removeAttribute(FREEZE_COUNT_ATTR)
  document.documentElement.classList.remove(LOCK_CLASS)
  document.documentElement.style.removeProperty(GAP_PROPERTY)
}
