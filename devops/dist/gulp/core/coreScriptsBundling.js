import { bundleToAssets } from '../bundleToAssets.js';
export const coreScriptsBundling = (filePath, newName, isDev = false) => bundleToAssets({ [newName]: filePath }, { isDev, nodeEnv: isDev ? 'development' : 'production' });
