import type { makeEventNamespace } from '../../utils/events/makeEventNamespace.js'

type EventNamespace = ReturnType<typeof makeEventNamespace>

const GROUP = '[data-filter-group]'
const TOGGLE = '[data-filter-group-toggle]'
const DURATION_MS = 250

const running = new WeakMap<HTMLElement, Animation>()
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

const animatePanel = (panel: HTMLElement, expanded: boolean): void => {
  // Measured before cancelling so a reversed toggle starts from where the
  // running animation is, not from its end state.
  const from = panel.hidden ? 0 : panel.getBoundingClientRect().height
  running.get(panel)?.cancel()
  panel.hidden = false
  const to = expanded ? panel.scrollHeight : 0

  const animation = panel.animate(
    [
      { height: `${from}px`, opacity: from === 0 ? 0 : 1, overflow: 'hidden' },
      { height: `${to}px`, opacity: expanded ? 1 : 0, overflow: 'hidden' },
    ],
    { duration: DURATION_MS, easing: 'ease' }
  )
  running.set(panel, animation)
  animation.onfinish = (): void => {
    running.delete(panel)
    panel.hidden = !expanded
  }
}

const setExpanded = (
  toggle: Element,
  expanded: boolean,
  animate = false
): void => {
  toggle.setAttribute('aria-expanded', String(expanded))
  const panelId = toggle.getAttribute('aria-controls')
  const panel = panelId ? document.getElementById(panelId) : null
  if (!panel) {
    return
  }
  if (animate && !reducedMotion.matches) {
    animatePanel(panel, expanded)
  } else {
    running.get(panel)?.cancel()
    panel.hidden = !expanded
  }
}

export const initFilterGroups = (
  section: HTMLElement,
  ns: EventNamespace
): void => {
  ns.addDelegatedEventListener(section, TOGGLE, 'click', (toggle) => {
    setExpanded(toggle, toggle.getAttribute('aria-expanded') !== 'true', true)
  })
}

export const captureGroupState = (section: Element): Map<string, boolean> => {
  const state = new Map<string, boolean>()
  for (const group of section.querySelectorAll(GROUP)) {
    const key = group.getAttribute('data-filter-group')
    const toggle = group.querySelector(TOGGLE)
    if (key != null && toggle != null) {
      state.set(key, toggle.getAttribute('aria-expanded') === 'true')
    }
  }
  return state
}

// The server opens only groups with selected values; keep what the shopper
// opened or closed instead.
export const applyGroupState = (
  section: Element,
  state: Map<string, boolean>
): void => {
  for (const group of section.querySelectorAll(GROUP)) {
    const expanded = state.get(group.getAttribute('data-filter-group') ?? '')
    const toggle = group.querySelector(TOGGLE)
    if (expanded !== undefined && toggle != null) {
      setExpanded(toggle, expanded)
    }
  }
}
