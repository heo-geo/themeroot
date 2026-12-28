import { coreScssCompilation } from './coreScssCompilation.js'
import { paths } from '../../paths.js'
import path from 'path'
import { getConsoleLogColors } from '../../utils/getConsoleLogColors.js'
import { coreScriptsBundling } from './coreScriptsBundling.js'
import { importMapGeneration } from './importMapGeneration.js'
import { localeSnippetGeneration } from './localeSnippetGeneration.js'
import { config } from '../../buildConfig.js'

const fileNames = {
  coreMainStylesName: config.coreMainStylesName,
  coreMainScriptsName: config.coreMainScriptsName,
  coreThemeCustomizerScriptsName: config.coreThemeCustomizerScriptsName,
}

export const coreCompilation = async (options?: {
  skipImportMap?: boolean
  isDev?: boolean
}): Promise<void> => {
  try {
    // Only generate import map during full builds
    if (!options?.skipImportMap) {
      await importMapGeneration()
    }
    localeSnippetGeneration()
    await coreScssCompilation(
      path.join(paths.src.scss, 'main.scss'),
      fileNames.coreMainStylesName
    )
    await coreScriptsBundling(
      path.join(paths.src.core, 'index.ts'),
      fileNames.coreMainScriptsName,
      options?.isDev ?? false
    )
  } catch (err) {
    console.error(
      getConsoleLogColors('error'),
      'coreCompilation failed - Pipeline error'
    )
    throw err
  }
}
