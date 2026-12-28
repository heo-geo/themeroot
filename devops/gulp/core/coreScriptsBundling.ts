import { bundleToAssets } from '../bundleToAssets.js'

export const coreScriptsBundling = (
  filePath: string,
  newName: string,
  isDev = false
): Promise<void> =>
  bundleToAssets(
    { [newName]: filePath },
    { isDev, nodeEnv: isDev ? 'development' : 'production' }
  )
