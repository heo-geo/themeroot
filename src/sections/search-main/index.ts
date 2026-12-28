import { sectionInit } from '../../core/sections-manager/section-initializer.js'
import {
  initResultsGrid,
  getResultsTotal,
} from '../../core/features/results-grid/index.js'
import { emitSearchUpdate } from '../../core/shopify-standard/connector/emit.js'

sectionInit('js-search-main-section', {
  onInit: (section) => {
    if (new URL(window.location.href).searchParams.get('q')) {
      emitSearchUpdate(
        section,
        window.location.href,
        Promise.resolve(getResultsTotal(section))
      )
    }

    return initResultsGrid(section, {
      onRequest: (url, done) =>
        emitSearchUpdate(
          section,
          url,
          done.then(() => getResultsTotal(section))
        ),
    })
  },
})
