import { themeConfig } from '../themeConfig'

type SectionAssetData = {
  scriptAsset: string
}

const loadedScripts = new Set<string>()

// Shared in-flight promise per URL: the idle scheduler and the
// IntersectionObserver can both request a script.
const inFlightScripts = new Map<string, Promise<void>>()

const loadScript = (src: string): Promise<void> => {
  if (loadedScripts.has(src)) return Promise.resolve()
  const inflight = inFlightScripts.get(src)
  if (inflight) return inflight

  const promise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = src
    script.type = 'module'

    script.onload = () => {
      loadedScripts.add(src)
      inFlightScripts.delete(src)
      resolve()
    }

    script.onerror = () => {
      inFlightScripts.delete(src)
      reject(new Error(`Failed to load script: ${src}`))
    }

    document.head.appendChild(script)
  })

  inFlightScripts.set(src, promise)
  return promise
}

// timeout forces the load on a never-idle main thread; Safari has no
// requestIdleCallback.
const scheduleIdleLoad = (scriptUrl: string): void => {
  const run = (): void => {
    loadScript(scriptUrl).catch((err) =>
      console.error(
        themeConfig.themeName,
        'Failed to idle-load section script:',
        err
      )
    )
  }

  if ('requestIdleCallback' in window) {
    requestIdleCallback(run, { timeout: 3000 })
  } else {
    setTimeout(run, 0)
  }
}

const parseSectionAsset = (element: Element): SectionAssetData | null => {
  try {
    const jsonContent = element.textContent
    if (!jsonContent) return null
    const parsed = JSON.parse(jsonContent)
    if (typeof parsed?.scriptAsset === 'string') return parsed
    return null
  } catch {
    return null
  }
}

const getSectionContainer = (element: Element): Element => {
  return element.closest('.shopify-section') ?? element.parentElement ?? element
}

const isInViewport = (el: Element): boolean => {
  const rect = el.getBoundingClientRect()
  return (
    rect.top < window.innerHeight &&
    rect.bottom > 0 &&
    rect.left < window.innerWidth &&
    rect.right > 0
  )
}

const HP_SECTION_CLASS = 'js-hp-section'

export const loadPrioritySections = async (): Promise<void> => {
  const assetElements = document.querySelectorAll('.json-section-asset')
  const priorityScripts = new Set<string>()

  assetElements.forEach((element) => {
    const assetData = parseSectionAsset(element)
    if (!assetData?.scriptAsset) return

    const container = getSectionContainer(element)
    if (container.classList.contains(HP_SECTION_CLASS)) {
      priorityScripts.add(assetData.scriptAsset)
    }
  })

  await Promise.all([...priorityScripts].map(loadScript))
}

export const sectionsScriptLoader = async (): Promise<void> => {
  const assetElements = document.querySelectorAll('.json-section-asset')

  if (assetElements.length === 0) return

  const eagerScripts = new Set<string>()
  const lazyEntries: Array<{ container: Element; scriptUrl: string }> = []

  assetElements.forEach((element) => {
    const assetData = parseSectionAsset(element)
    if (!assetData?.scriptAsset) return

    const container = getSectionContainer(element)
    if (container.classList.contains(HP_SECTION_CLASS)) return

    if (!('IntersectionObserver' in window) || isInViewport(container)) {
      eagerScripts.add(assetData.scriptAsset)
    } else {
      lazyEntries.push({ container, scriptUrl: assetData.scriptAsset })
    }
  })

  await Promise.all([...eagerScripts].map(loadScript))

  if (lazyEntries.length > 0) {
    for (const { scriptUrl } of lazyEntries) {
      scheduleIdleLoad(scriptUrl)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue

          const match = lazyEntries.find((e) => e.container === entry.target)
          if (!match) continue

          observer.unobserve(entry.target)
          loadScript(match.scriptUrl).catch((err) => {
            console.error(
              themeConfig.themeName,
              'Failed to lazy-load section script:',
              err
            )
          })
        }
      },
      {
        rootMargin: '200px 0px',
      }
    )

    for (const { container } of lazyEntries) {
      observer.observe(container)
    }
  }
}

// Sections added in the Theme Editor need their script loaded on demand;
// sectionsScriptLoader runs once.
export const listenForNewSections = (): void => {
  document.addEventListener('shopify:section:load', (e) => {
    const container = e.target
    if (!(container instanceof HTMLElement)) return
    for (const element of container.querySelectorAll('.json-section-asset')) {
      const assetData = parseSectionAsset(element)
      if (!assetData?.scriptAsset) continue
      loadScript(assetData.scriptAsset).catch((err) => {
        console.error(
          themeConfig.themeName,
          'Failed to load new-section script:',
          err
        )
      })
    }
  })
}
