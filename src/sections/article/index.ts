import { sectionInit } from '../../core/sections-manager/section-initializer.js'

const TOC = '[data-toc]'
const TOC_LIST = '[data-toc-list]'
const TOC_HEADING_SELECTOR = 'h2'
const BODY = '[data-article-body]'
const SIDEBAR_BLOCKS = '[data-article-sidebar-blocks]'
const DESKTOP_QUERY = '(min-width: 1024px)'

const slugify = (text: string, used: Map<string, number>): string => {
  const base =
    text
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section'
  const count = used.get(base) ?? 0
  used.set(base, count + 1)
  return count === 0 ? base : `${base}-${count}`
}

const buildToc = (toc: Element, body: Element): void => {
  const listEl = toc.querySelector<HTMLUListElement>(TOC_LIST)
  const headings = [
    ...body.querySelectorAll<HTMLHeadingElement>(TOC_HEADING_SELECTOR),
  ]
  if (!listEl || headings.length === 0) {
    toc.setAttribute('hidden', '')
    return
  }

  const usedSlugs = new Map<string, number>()
  for (const heading of headings) {
    if (!heading.id) {
      heading.id = slugify(heading.textContent ?? '', usedSlugs)
    }
    if (!heading.hasAttribute('tabindex')) {
      heading.setAttribute('tabindex', '-1')
    }

    const li = document.createElement('li')
    const link = document.createElement('a')
    link.href = `#${heading.id}`
    link.textContent = heading.textContent ?? ''
    li.appendChild(link)
    listEl.appendChild(li)
  }
}

sectionInit('js-tr-section-article', {
  onInit: (section) => {
    const toc = section.querySelector(TOC)
    const body = section.querySelector(BODY)
    const sidebarBlocks = section.querySelector(SIDEBAR_BLOCKS)
    if (!toc || !body) {
      return undefined
    }

    buildToc(toc, body)

    if (!sidebarBlocks) {
      return undefined
    }

    // TOC and sidebar share a sticky column on desktop but need Body between
    // them on mobile, so the sidebar is reparented.
    const applyLayout = (isDesktop: boolean): void => {
      if (isDesktop) {
        toc.appendChild(sidebarBlocks)
      } else {
        body.after(sidebarBlocks)
      }
    }

    const mql = window.matchMedia(DESKTOP_QUERY)
    applyLayout(mql.matches)

    const handleChange = (event: MediaQueryListEvent): void => {
      applyLayout(event.matches)
    }
    mql.addEventListener('change', handleChange)

    return () => mql.removeEventListener('change', handleChange)
  },
})
