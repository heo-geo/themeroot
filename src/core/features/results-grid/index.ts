import autoAnimate from '@formkit/auto-animate'
import { makeEventNamespace } from '../../utils/events/makeEventNamespace.js'
import { themeConfig } from '../../themeConfig.js'
import { initDrawerDialogs } from '../drawer-dialog/index.js'
import { openOverlay } from '../hash-overlay/events.js'
import { fetchSectionDocument } from '../../utils/sections/fetchSectionDocument.js'
import {
  swapResults,
  appendToGrid,
  mergeGridPages,
  setBusy,
  preserveFocus,
} from './dom.js'
import {
  initFilterGroups,
  captureGroupState,
  applyGroupState,
} from './filter-groups.js'
import { initSortDropdown, syncSortFromDocument } from './sort-dropdown.js'

const SECTION_ID = '[data-section-id]'
const FILTER_FORM = '[data-results-filter-form]'
const SORT_FORM = '[data-results-sort-form]'
const FILTER_REMOVE = '[data-filter-remove]'
const FILTERS_TOGGLE = '[data-filters-toggle]'
const RESULTS = '[data-results]'
const GRID = '[data-results-grid]'
const APPEND_MODES = ['load_more', 'infinite']

// Scrolls up to the top of the results section (its toolbar), below a sticky
// header; a visitor already above it stays where they are.
const scrollToResults = (section: HTMLElement): void => {
  const header = document.querySelector<HTMLElement>('.js-header-wrapper')
  const offset =
    header && header.dataset.sticky !== 'none' ? header.offsetHeight : 0
  const top = section.getBoundingClientRect().top + window.scrollY - offset
  if (window.scrollY > top) window.scrollTo({ top: Math.max(top, 0) })
}

type ApplyOptions = {
  append?: boolean
  push?: boolean
  replace?: boolean
  restore?: boolean
  scrollToTop?: boolean
}

type ResultsGridOptions = {
  // Runs when a filter, sort or page change the visitor makes starts; `done`
  // settles once the new results are in the DOM
  onRequest?: (url: string, done: Promise<void>) => void
}

// Hash changes (an overlay's Back) don't change the results.
const resultsKey = (url: string): string => {
  const { pathname, search } = new URL(url, window.location.origin)
  return pathname + search
}

const isAbortError = (err: unknown): boolean =>
  err instanceof DOMException && err.name === 'AbortError'

const getPage = (url: URL): number => {
  const page = Number(url.searchParams.get('page') ?? '1')
  return Number.isInteger(page) && page > 0 ? page : 1
}

const isAppendMode = (section: HTMLElement): boolean => {
  const value = section.querySelector(RESULTS)?.getAttribute('data-pagination')
  return value != null && APPEND_MODES.includes(value)
}

export const getResultsTotal = (section: HTMLElement): number =>
  parseInt(
    section.querySelector(RESULTS)?.getAttribute('data-results-total') ?? '0',
    10
  )

// Append modes show pages 1..N at ?page=N, so rendering that URL alone would
// drop the earlier pages.
const fetchAllPages = async (
  url: string,
  sectionId: string,
  signal: AbortSignal
): Promise<Document> => {
  const target = new URL(url, window.location.origin)
  const earlierUrls = Array.from({ length: getPage(target) - 1 }, (_, i) => {
    const pageUrl = new URL(target)
    pageUrl.searchParams.set('page', String(i + 1))
    return pageUrl.toString()
  })
  const [last, earlier] = await Promise.all([
    fetchSectionDocument(url, sectionId, signal),
    Promise.all(
      earlierUrls.map((pageUrl) =>
        fetchSectionDocument(pageUrl, sectionId, signal)
      )
    ),
  ])
  return mergeGridPages(last, earlier)
}

const swapContent = (section: HTMLElement, doc: Document): void => {
  const groupState = captureGroupState(section)
  preserveFocus(section, () => {
    swapResults(section, doc)
    applyGroupState(section, groupState)
  })
  syncSortFromDocument(section, doc)
}

const buildUrl = (section: HTMLElement): string => {
  const params = new URLSearchParams()
  const forms = section.querySelectorAll(`${FILTER_FORM}, ${SORT_FORM}`)

  for (const form of forms) {
    if (!(form instanceof HTMLFormElement)) {
      continue
    }
    const isSortForm = form.matches(SORT_FORM)
    for (const [key, value] of new FormData(form)) {
      if (typeof value !== 'string' || value === '') {
        continue
      }
      if (key.startsWith('filter.')) {
        params.append(key, value)
        // Both forms carry sort_by and the search query for no-JS submits; the
        // sort form's value wins.
      } else if (isSortForm || !params.has(key)) {
        params.set(key, value)
      }
    }
  }

  const query = params.toString()
  const { pathname } = window.location
  return query ? `${pathname}?${query}` : pathname
}

export const initResultsGrid = (
  section: HTMLElement,
  { onRequest }: ResultsGridOptions = {}
): (() => void) => {
  const container = section.querySelector<HTMLElement>(SECTION_ID)
  const sectionId = container?.dataset.sectionId ?? ''
  if (!container || sectionId === '') {
    return () => undefined
  }

  const ns = makeEventNamespace()
  let active: AbortController | null = null
  let shownKey = resultsKey(window.location.href)

  const destroyDrawers = initDrawerDialogs(section)
  initFilterGroups(section, ns)
  initSortDropdown(section, ns)

  ns.addDelegatedEventListener(section, FILTERS_TOGGLE, 'click', (toggle) => {
    if (toggle instanceof HTMLElement) {
      openOverlay('drawer', `results-filters-${sectionId}`, toggle)
    }
  })

  const gridEl = section.querySelector(GRID)
  const enableGridAnimation = (): void => {
    if (gridEl instanceof HTMLElement) {
      autoAnimate(gridEl)
    }
  }

  const apply = async (
    url: string,
    {
      append = false,
      push = true,
      replace = false,
      restore = false,
      scrollToTop = false,
    }: ApplyOptions = {}
  ): Promise<void> => {
    active?.abort()
    const request = new AbortController()
    active = request
    if (!restore) {
      setBusy(section, true)
    }

    const load = async (): Promise<void> => {
      const doc =
        !append && isAppendMode(section)
          ? await fetchAllPages(url, sectionId, request.signal)
          : await fetchSectionDocument(url, sectionId, request.signal)

      if (append) {
        appendToGrid(section, doc)
      } else {
        swapContent(section, doc)
      }
      shownKey = resultsKey(url)

      // A swapped-in page keeps the old scroll position, so a shorter page
      // would leave the visitor at its bottom; bring the results back into view
      if (scrollToTop) {
        scrollToResults(section)
      }

      if (push && !restore) {
        if (replace) {
          window.history.replaceState({}, '', url)
        } else {
          window.history.pushState({}, '', url)
        }
      }
    }

    const done = load()
    if (!restore) {
      onRequest?.(url, done)
    }

    try {
      await done
    } catch (err) {
      if (isAbortError(err)) {
        return
      }
      if (restore) {
        console.error(themeConfig.themeName, 'Page restore failed', err)
        return
      }
      console.error(
        themeConfig.themeName,
        'Results update failed; falling back to navigation',
        err
      )
      window.location.assign(url)
    } finally {
      if (active === request) {
        active = null
        setBusy(section, false)
      }
    }
  }

  // Through apply so the restore shares its abort: a filter applied
  // mid-restore must not get the old pages prepended.
  if (isAppendMode(section) && getPage(new URL(window.location.href)) > 1) {
    void apply(window.location.href, { restore: true }).finally(
      enableGridAnimation
    )
  } else {
    enableGridAnimation()
  }

  ns.addDelegatedEventListener(section, FILTER_FORM, 'change', () => {
    void apply(buildUrl(section))
  })

  ns.addDelegatedEventListener(section, SORT_FORM, 'change', () => {
    void apply(buildUrl(section))
  })

  let activeSwatchKey = ''
  ns.addDelegatedEventListener(
    section,
    '[data-filter-swatch-name]',
    'mouseover',
    (target) => {
      if (!(target instanceof HTMLElement)) return
      const filterName = target.dataset.filterSwatchName ?? ''
      const filterValue = target.dataset.filterSwatchValue ?? ''
      const key = `${filterName}::${filterValue}`
      if (key === activeSwatchKey) return
      activeSwatchKey = key

      const grid = section.querySelector(GRID)
      if (!grid) return

      for (const group of grid.querySelectorAll<HTMLElement>(
        '.product-form__option-group'
      )) {
        const optName = group
          .querySelector<HTMLElement>(
            '.product-form__option-label span:first-child'
          )
          ?.textContent?.replace(':', '')
          .trim()
        if (optName !== filterName) continue
        const el = [
          ...group.querySelectorAll<HTMLElement>('.product-form__option-btn'),
        ].find((b) => b.dataset.optionValue === filterValue)
        el?.click()
      }
    }
  )

  const filterFormEl = section.querySelector<HTMLElement>(FILTER_FORM)
  if (filterFormEl) {
    ns.addEventListener(filterFormEl, 'mouseleave', () => {
      activeSwatchKey = ''
    })
  }

  ns.addDelegatedEventListener(
    section,
    `${FILTER_FORM}, ${SORT_FORM}`,
    'submit',
    (_target, event) => {
      event.preventDefault()
      void apply(buildUrl(section))
    }
  )

  ns.addEventListener(
    section,
    themeConfig.paginationEvents.navigate,
    (event) => {
      if (!(event instanceof CustomEvent)) {
        return
      }
      const url = event.detail?.url
      const append = Boolean(event.detail?.append)
      if (typeof url === 'string' && url !== '') {
        event.preventDefault()
        void apply(url, { append, replace: append, scrollToTop: !append })
      }
    }
  )

  ns.addDelegatedEventListener(
    section,
    FILTER_REMOVE,
    'click',
    (target, event) => {
      event.preventDefault()
      const href = target.getAttribute('href')
      if (href != null && href !== '') {
        void apply(href)
      }
    }
  )

  ns.addEventListener(window, 'popstate', () => {
    // An in-flight request still has to be replaced (aborted) by this one.
    if (!active && resultsKey(window.location.href) === shownKey) return
    void apply(window.location.href, { push: false })
  })

  return () => {
    active?.abort()
    destroyDrawers()
    ns.destroy()
  }
}
