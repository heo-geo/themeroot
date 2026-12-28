import type { makeEventNamespace } from '../../utils/events/makeEventNamespace.js'

type EventNamespace = ReturnType<typeof makeEventNamespace>

type SortParts = {
  root: HTMLElement
  trigger: HTMLElement
  list: HTMLElement
  input: HTMLInputElement
  label: HTMLElement
}

const ROOT = '[data-results-sort-form]'
const TRIGGER = '[data-sort-trigger]'
const LIST = '[data-sort-list]'
const INPUT = '[data-sort-input]'
const LABEL = '[data-sort-label]'
const OPTION = '[role="option"]'
const ACTIVE_CLASS = 'is-active'

const getParts = (section: Element): SortParts | null => {
  const root = section.querySelector(ROOT)
  const trigger = root?.querySelector(TRIGGER)
  const list = root?.querySelector(LIST)
  const input = root?.querySelector(INPUT)
  const label = root?.querySelector(LABEL)
  if (
    !(root instanceof HTMLElement) ||
    !(trigger instanceof HTMLElement) ||
    !(list instanceof HTMLElement) ||
    !(input instanceof HTMLInputElement) ||
    !(label instanceof HTMLElement)
  ) {
    return null
  }
  return { root, trigger, list, input, label }
}

const getOptions = (list: HTMLElement): HTMLElement[] => [
  ...list.querySelectorAll<HTMLElement>(OPTION),
]

const getActive = (list: HTMLElement): HTMLElement | undefined =>
  getOptions(list).find((option) => option.classList.contains(ACTIVE_CLASS))

const setActive = (list: HTMLElement, active: HTMLElement): void => {
  for (const option of getOptions(list)) {
    option.classList.toggle(ACTIVE_CLASS, option === active)
  }
  list.setAttribute('aria-activedescendant', active.id)
  active.scrollIntoView({ block: 'nearest' })
}

const renderValue = (parts: SortParts, value: string): void => {
  parts.input.value = value
  for (const option of getOptions(parts.list)) {
    const selected = option.dataset.value === value
    option.setAttribute('aria-selected', String(selected))
    if (selected) {
      parts.label.textContent = option.textContent?.trim() ?? ''
    }
  }
}

const open = (parts: SortParts): void => {
  const options = getOptions(parts.list)
  const selected =
    options.find((option) => option.dataset.value === parts.input.value) ??
    options[0]
  parts.list.hidden = false
  parts.trigger.setAttribute('aria-expanded', 'true')
  if (selected) {
    setActive(parts.list, selected)
  }
  parts.list.focus()
}

const close = (parts: SortParts, restoreFocus: boolean): void => {
  if (parts.list.hidden) {
    return
  }
  parts.list.hidden = true
  parts.trigger.setAttribute('aria-expanded', 'false')
  parts.list.removeAttribute('aria-activedescendant')
  if (restoreFocus) {
    parts.trigger.focus()
  }
}

const select = (parts: SortParts, option: HTMLElement): void => {
  const value = option.dataset.value ?? ''
  close(parts, true)
  if (value === '' || value === parts.input.value) {
    return
  }
  renderValue(parts, value)
  // The sort form's change handler in index.ts runs the fetch.
  parts.input.dispatchEvent(new Event('change', { bubbles: true }))
}

const moveActive = (parts: SortParts, key: string): void => {
  const options = getOptions(parts.list)
  const current = getActive(parts.list)
  const index = current ? options.indexOf(current) : -1
  const last = options.length - 1
  const nextIndex =
    key === 'Home'
      ? 0
      : key === 'End'
        ? last
        : key === 'ArrowDown'
          ? Math.min(index + 1, last)
          : Math.max(index - 1, 0)
  const next = options[nextIndex]
  if (next) {
    setActive(parts.list, next)
  }
}

export const initSortDropdown = (
  section: HTMLElement,
  ns: EventNamespace
): void => {
  const parts = getParts(section)
  if (!parts) {
    return
  }

  // Keeps focus on the open list: Safari doesn't focus buttons on click, so
  // focusout would close the list and this click would reopen it.
  ns.addEventListener(parts.trigger, 'mousedown', (event) => {
    if (!parts.list.hidden) {
      event.preventDefault()
    }
  })

  ns.addEventListener(parts.trigger, 'click', () => {
    if (parts.list.hidden) {
      open(parts)
    } else {
      close(parts, false)
    }
  })

  ns.addEventListener(parts.trigger, 'keydown', (event) => {
    if (
      event instanceof KeyboardEvent &&
      (event.key === 'ArrowDown' || event.key === 'ArrowUp')
    ) {
      event.preventDefault()
      open(parts)
    }
  })

  ns.addEventListener(parts.list, 'keydown', (event) => {
    if (!(event instanceof KeyboardEvent)) {
      return
    }
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
      case 'Home':
      case 'End':
        event.preventDefault()
        moveActive(parts, event.key)
        break
      case 'Enter':
      case ' ': {
        event.preventDefault()
        const active = getActive(parts.list)
        if (active) {
          select(parts, active)
        }
        break
      }
      case 'Escape':
        event.preventDefault()
        close(parts, true)
        break
    }
  })

  ns.addEventListener(parts.list, 'click', (event) => {
    const option =
      event.target instanceof Element ? event.target.closest(OPTION) : null
    if (option instanceof HTMLElement) {
      select(parts, option)
    }
  })

  // Covers Tab and clicks elsewhere; clicking an option keeps focus on the
  // list, so it doesn't fire.
  ns.addEventListener(parts.list, 'focusout', (event) => {
    const next = event instanceof FocusEvent ? event.relatedTarget : null
    if (!(next instanceof Node) || !parts.root.contains(next)) {
      close(parts, false)
    }
  })
}

export const syncSortFromDocument = (section: Element, doc: Document): void => {
  const parts = getParts(section)
  const next = doc.querySelector(INPUT)
  if (parts && next instanceof HTMLInputElement) {
    renderValue(parts, next.value)
  }
}
