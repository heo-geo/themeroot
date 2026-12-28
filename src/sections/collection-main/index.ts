import { sectionInit } from '../../core/sections-manager/section-initializer.js'
import {
  initResultsGrid,
  getResultsTotal,
} from '../../core/features/results-grid/index.js'
import {
  emitCollectionView,
  emitCollectionUpdate,
} from '../../core/shopify-standard/connector/emit.js'

sectionInit('js-collection-main', {
  onInit: (section) => {
    const container = section.querySelector<HTMLElement>('[data-section-id]')
    const collectionId = container?.dataset.collectionId || null
    const collectionHandle =
      container?.dataset.collectionHandle ||
      (window.location.pathname.match(/\/collections\/([^/?#]+)/)?.[1] ?? '')
    const details = () => ({
      id: collectionId,
      handle: collectionHandle,
      productsCount: getResultsTotal(section),
    })

    emitCollectionView(section, details())

    return initResultsGrid(section, {
      onRequest: (url, done) =>
        emitCollectionUpdate(
          section,
          url,
          details(),
          done.then(() => getResultsTotal(section))
        ),
    })
  },
})
