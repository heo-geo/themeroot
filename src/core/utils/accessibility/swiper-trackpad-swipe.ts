// Passive, never preventDefault: Swiper's Mousewheel module does, and WebKit
// then blocks vertical page scroll.
// One slide per swipe; re-arms after a quiet gap or a new impulse (momentum
// only decays).

const DELTA_THRESHOLD = 20
const HORIZONTAL_DOMINANCE = 2
const GESTURE_IDLE_MS = 150
// Covers a swipe's own acceleration so its rising deltas don't count as a new
// swipe.
const MIN_INTERVAL_MS = 400
const REARM_RATIO = 2
// Firefox may report wheel deltas in lines (deltaMode 1).
const LINE_HEIGHT_PX = 16

export type BindTrackpadSwipeOptions = {
  slideNext: () => void
  slidePrev: () => void
  isEnabled: () => boolean
  isRtl?: () => boolean
  now?: () => number
}

const toPixels = (
  delta: number,
  deltaMode: number,
  element: HTMLElement
): number => {
  if (deltaMode === WheelEvent.DOM_DELTA_LINE) {
    return delta * LINE_HEIGHT_PX
  }
  if (deltaMode === WheelEvent.DOM_DELTA_PAGE) {
    return delta * element.clientWidth
  }
  return delta
}

export const bindTrackpadSwipe = (
  element: HTMLElement,
  {
    slideNext,
    slidePrev,
    isEnabled,
    isRtl = () => false,
    now = Date.now,
  }: BindTrackpadSwipeOptions
): (() => void) => {
  let armed = true
  let lastWheelAt = Number.NEGATIVE_INFINITY
  let lastChangeAt = Number.NEGATIVE_INFINITY
  let peak = 0
  let floor = Number.POSITIVE_INFINITY

  const onWheel = (event: WheelEvent): void => {
    const timestamp = now()
    const deltaX = toPixels(event.deltaX, event.deltaMode, element)
    const deltaY = toPixels(event.deltaY, event.deltaMode, element)
    const magnitude = Math.abs(deltaX)

    if (timestamp - lastWheelAt > GESTURE_IDLE_MS) {
      armed = true
    } else if (!armed && magnitude >= Math.abs(deltaY)) {
      // A stray vertical event (deltaX ≈ 0) must not drop the floor to zero.
      if (magnitude > peak) {
        peak = magnitude
        floor = magnitude
      } else {
        floor = Math.min(floor, magnitude)
      }

      const decayed = floor * REARM_RATIO <= peak
      if (
        decayed &&
        timestamp - lastChangeAt >= MIN_INTERVAL_MS &&
        magnitude >= DELTA_THRESHOLD &&
        magnitude >= floor * REARM_RATIO
      ) {
        armed = true
      }
    }
    lastWheelAt = timestamp

    if (!armed || !isEnabled()) {
      return
    }

    if (Math.abs(deltaX) < Math.abs(deltaY) * HORIZONTAL_DOMINANCE) {
      return
    }

    if (magnitude < DELTA_THRESHOLD) {
      return
    }

    armed = false
    lastChangeAt = timestamp
    peak = magnitude
    floor = magnitude

    const forward = isRtl() ? deltaX < 0 : deltaX > 0
    if (forward) {
      slideNext()
      return
    }

    slidePrev()
  }

  element.addEventListener('wheel', onWheel, { passive: true })

  return () => {
    element.removeEventListener('wheel', onWheel)
  }
}
