import { sectionInit } from '../../core/sections-manager/section-initializer'

sectionInit('js-announcement-bar-section', {
  onInit: () => undefined,
  onBlockSelect: (section, blockId) => {
    const blockEl = section.querySelector<HTMLElement>(
      `[data-shopify-editor-block*="${blockId}"]`
    )
    blockEl?.dispatchEvent(
      new CustomEvent('tr-slider:select-block', {
        bubbles: true,
        detail: { blockId },
      })
    )
  },
})
