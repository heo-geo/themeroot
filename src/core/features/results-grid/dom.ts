const FILTERS = '[data-results-filters]'
const COUNT = '[data-results-count]'
const CHIPS = '[data-results-chips]'
const FILTERS_TOGGLE = '[data-filters-toggle]'
const GRID = '[data-results-grid]'
const TAIL = '[data-results-tail]'
const RESULTS = '[data-results]'
const LOADING = '[data-results-loading]'
const ITEM_KEY = 'data-result-key'

const DRAWER_CLOSE = '.js-drawer-close'

const REPLACE_SELECTORS = [FILTERS, COUNT, CHIPS, FILTERS_TOGGLE, TAIL]

const replaceContent = (
  section: Element,
  doc: Document,
  selector: string
): void => {
  const current = section.querySelector(selector)
  const next = doc.querySelector(selector)
  if (current != null && next != null) {
    current.replaceChildren(...next.childNodes)
  }
}

const getCardKey = (card: Element): string => {
  const form = card.querySelector('tr-product-card-form')
  return [
    form?.getAttribute('data-preselected-variant') ?? '',
    form?.getAttribute('data-preselected-available') ?? '',
  ].join('::')
}

const reconcileGrid = (section: Element, doc: Document): void => {
  const grid = section.querySelector(GRID)
  const nextGrid = doc.querySelector(GRID)
  if (grid == null || nextGrid == null) {
    return
  }

  const existing = new Map<string, Element>()
  for (const card of grid.children) {
    const id = card.getAttribute(ITEM_KEY)
    if (id != null) {
      existing.set(id, card)
    }
  }

  const nextCards = [...nextGrid.children]
  const nextIds = new Set(nextCards.map((card) => card.getAttribute(ITEM_KEY)))

  for (const [id, card] of existing) {
    if (!nextIds.has(id)) {
      card.remove()
    }
  }

  nextCards.forEach((nextCard, index) => {
    const id = nextCard.getAttribute(ITEM_KEY)
    const existingCard = id != null ? existing.get(id) : null

    const preselectionChanged =
      existingCard != null && getCardKey(existingCard) !== getCardKey(nextCard)

    let node: Element
    if (existingCard != null && !preselectionChanged) {
      node = existingCard
    } else {
      if (existingCard != null) existingCard.remove()
      node = nextCard
    }

    if (grid.children[index] !== node) {
      grid.insertBefore(node, grid.children[index] ?? null)
    }
  })
}

export const swapResults = (section: Element, doc: Document): void => {
  for (const selector of REPLACE_SELECTORS) {
    replaceContent(section, doc, selector)
  }
  reconcileGrid(section, doc)
}

export const appendToGrid = (section: Element, doc: Document): void => {
  const grid = section.querySelector(GRID)
  const nextGrid = doc.querySelector(GRID)
  if (grid == null || nextGrid == null) {
    return
  }
  grid.append(...nextGrid.childNodes)
  replaceContent(section, doc, TAIL)
}

export const mergeGridPages = (
  last: Document,
  earlier: Document[]
): Document => {
  const nodes: Element[] = []
  for (const doc of earlier) {
    nodes.push(...(doc.querySelector(GRID)?.children ?? []))
  }
  last.querySelector(GRID)?.prepend(...nodes)
  return last
}

export const setBusy = (section: Element, busy: boolean): void => {
  const results = section.querySelector(RESULTS)
  if (results != null) {
    results.setAttribute('aria-busy', String(busy))
  }

  const loading = section.querySelector(LOADING)
  if (loading != null) {
    if (busy) {
      loading.setAttribute('data-active', '')
    } else {
      loading.removeAttribute('data-active')
    }
  }
}

const getFocusSelector = (focused: HTMLElement): string | null => {
  if (focused.id !== '') {
    return `#${CSS.escape(focused.id)}`
  }
  const name = focused.getAttribute('name')
  if (name == null) {
    return null
  }
  const value = focused.getAttribute('value')
  const valuePart = value == null ? '' : `[value="${CSS.escape(value)}"]`
  return `[name="${CSS.escape(name)}"]${valuePart}`
}

// Swapped regions drop the focused control, which strands keyboard users in
// the open drawer; refocus its replacement, or the drawer's close button when
// it is gone (a removed filter chip).
export const preserveFocus = (section: Element, swap: () => void): void => {
  const focused = document.activeElement
  if (!(focused instanceof HTMLElement) || !section.contains(focused)) {
    swap()
    return
  }
  const selector = getFocusSelector(focused)
  const inFilters = focused.closest(FILTERS) != null
  swap()
  if (focused.isConnected) {
    return
  }
  const replacement =
    selector == null ? null : section.querySelector<HTMLElement>(selector)
  const fallback = inFilters
    ? section
        .querySelector(FILTERS)
        ?.closest('[role="dialog"]')
        ?.querySelector<HTMLElement>(DRAWER_CLOSE)
    : null
  ;(replacement ?? fallback)?.focus()
}
