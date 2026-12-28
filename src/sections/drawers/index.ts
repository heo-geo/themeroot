import { sectionInit } from '../../core/sections-manager/section-initializer'
import {
  initDrawerDialogs,
  handleDrawerBlockSelect,
  handleDrawerBlockDeselect,
} from '../../core/features/drawer-dialog'

sectionInit('js-drawers-section', {
  onInit: (section) => initDrawerDialogs(section),
  onBlockSelect: (section, blockId) =>
    handleDrawerBlockSelect(section, blockId),
  onBlockDeselect: (section, blockId) =>
    handleDrawerBlockDeselect(section, blockId),
})
