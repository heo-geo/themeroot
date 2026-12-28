type SectionInitOptions = {
  onInit: (section: HTMLElement, sectionId: string) => (() => void) | undefined
  onBlockSelect?: (section: HTMLElement, blockId: string) => void
  onBlockDeselect?: (section: HTMLElement, blockId: string) => void
}

import { themeConfig } from '../themeConfig'

const ATTR_INITIALIZED = themeConfig.attrInitialized
const registeredSections = new Set<string>()

export const sectionInit = (
  sectionClass: string,
  options: SectionInitOptions
): void => {
  const className = sectionClass.startsWith('.')
    ? sectionClass.slice(1)
    : sectionClass

  if (registeredSections.has(className)) {
    return
  }
  registeredSections.add(className)

  const cleanupMap = new Map<string, () => void>()

  const findMatching = (container: HTMLElement): HTMLElement[] =>
    container.classList.contains(className)
      ? [container]
      : [...container.querySelectorAll<HTMLElement>(`.${className}`)]

  const initSection = (section: HTMLElement): void => {
    if (section.getAttribute(ATTR_INITIALIZED) === 'true') {
      return
    }

    const sectionId = section.id
    // One broken instance must not stop the others from initializing.
    try {
      const cleanup = options.onInit(section, sectionId)
      if (cleanup) {
        cleanupMap.set(sectionId, cleanup)
      }
    } catch (error) {
      console.error(
        themeConfig.themeName,
        `Failed to initialize .${className}#${sectionId}:`,
        error
      )
    }

    section.setAttribute(ATTR_INITIALIZED, 'true')
  }

  const destroySection = (section: HTMLElement): void => {
    const sectionId = section.id
    const cleanup = cleanupMap.get(sectionId)
    cleanupMap.delete(sectionId)

    try {
      cleanup?.()
    } catch (error) {
      console.error(
        themeConfig.themeName,
        `Failed to clean up .${className}#${sectionId}:`,
        error
      )
    }

    section.setAttribute(ATTR_INITIALIZED, 'false')
  }

  for (const section of document.querySelectorAll<HTMLElement>(
    `.${className}`
  )) {
    initSection(section)
  }

  // Shopify re-renders the whole section on block add/remove: unload before the
  // HTML swap, re-init after.
  document.addEventListener('shopify:section:load', (e) => {
    const container = e.target
    if (!(container instanceof HTMLElement)) return
    for (const section of findMatching(container)) {
      destroySection(section)
      initSection(section)
    }
  })

  document.addEventListener('shopify:section:unload', (e) => {
    const container = e.target
    if (!(container instanceof HTMLElement)) return
    for (const section of findMatching(container)) {
      destroySection(section)
    }
  })

  if (options.onBlockSelect || options.onBlockDeselect) {
    document.addEventListener('shopify:block:select', (e) => {
      if (!(e instanceof CustomEvent)) return
      const detail: unknown = e.detail
      if (typeof detail !== 'object' || detail === null) return
      if (!('blockId' in detail) || !('sectionId' in detail)) return
      const blockId = detail.blockId
      const sectionId = detail.sectionId
      if (typeof blockId !== 'string' || typeof sectionId !== 'string') return
      const container = document.getElementById(`shopify-section-${sectionId}`)
      if (!container) return
      for (const section of findMatching(container)) {
        options.onBlockSelect?.(section, blockId)
      }
    })

    document.addEventListener('shopify:block:deselect', (e) => {
      if (!(e instanceof CustomEvent)) return
      const detail: unknown = e.detail
      if (typeof detail !== 'object' || detail === null) return
      if (!('blockId' in detail) || !('sectionId' in detail)) return
      const blockId = detail.blockId
      const sectionId = detail.sectionId
      if (typeof blockId !== 'string' || typeof sectionId !== 'string') return
      const container = document.getElementById(`shopify-section-${sectionId}`)
      if (!container) return
      for (const section of findMatching(container)) {
        options.onBlockDeselect?.(section, blockId)
      }
    })
  }
}
