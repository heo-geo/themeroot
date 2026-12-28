import { customElementsLoader } from './custom-elements/index.js'
import {
  loadPrioritySections,
  sectionsScriptLoader,
  listenForNewSections,
} from './sections-manager/defer-scripts-loading'

import { themeConfig } from './themeConfig'
import {
  emitPageView,
  initStandardConnector,
} from './shopify-standard/connector'
import {
  registerHashOverlayListeners,
  handleInitialOverlayHash,
} from './features/hash-overlay'
import { initImageSkeletons } from './features/image-skeleton'

const initSections = async (): Promise<void> => {
  await loadPrioritySections()
  // After js-hp-section scripts, so an overlay named in the URL has listeners
  // to dispatch to.
  handleInitialOverlayHash()
  await sectionsScriptLoader()
}

document.addEventListener('DOMContentLoaded', () => {
  initStandardConnector()
  initImageSkeletons()
  customElementsLoader()
  listenForNewSections()
  registerHashOverlayListeners()
  initSections().catch((error) => {
    console.error(
      themeConfig.themeName,
      'Failed to load section scripts:',
      error
    )
  })
})

// bfcache restores skip DOMContentLoaded; load sections that weren't loaded
// before navigating away.
window.addEventListener('pageshow', (e) => {
  if (e.persisted) {
    emitPageView()
    initSections().catch((error) => {
      console.error(
        themeConfig.themeName,
        'Failed to reload section scripts after bfcache restore:',
        error
      )
    })
  }
})
