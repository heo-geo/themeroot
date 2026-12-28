import path from 'path'
import fs from 'fs'
import { paths } from '../../paths.js'
import { getConsoleLogColors } from '../../utils/getConsoleLogColors.js'
import { config } from '../../buildConfig.js'
import type { ChunkInfo } from '../types.js'

const BUDGETS: Record<string, number> = { ...config.budgets }

/**
 * Checks each chunk against the size budgets defined in buildConfig.
 * Only checks files whose name matches one of the BUDGETS prefixes.
 *
 * Call this after compileSectionScriptsWithSplitting (production builds only).
 */
export const assertBundleSizes = (chunks: ChunkInfo[]): void => {
  const violations: string[] = []

  for (const chunk of chunks) {
    const fileName = path.basename(chunk.fileName)

    for (const [prefix, limitBytes] of Object.entries(BUDGETS)) {
      if (fileName.startsWith(prefix) && chunk.bytes > limitBytes) {
        const actualKb = (chunk.bytes / 1024).toFixed(1)
        const budgetKb = (limitBytes / 1024).toFixed(0)
        violations.push(
          `  ${fileName}: ${actualKb} KB  (budget: ${budgetKb} KB)`
        )
      }
    }
  }

  if (violations.length > 0) {
    console.error(
      getConsoleLogColors('error'),
      `Bundle size budget exceeded:\n${violations.join('\n')}`
    )
    throw new Error('Bundle size budget exceeded. See output above.')
  }

  console.log(getConsoleLogColors('success'), '✓ bundle sizes within budget')
}

/**
 * Writes the chunk list to assets/tr-bundle-report.json.
 * Useful for offline analysis. This file is gitignored — local diagnostic only.
 */
export const writeBundleReport = (chunks: ChunkInfo[]): void => {
  const reportPath = path.join(paths.assets, config.bundleReportName)
  fs.writeFileSync(reportPath, JSON.stringify(chunks, null, 2), 'utf-8')
  console.log(
    getConsoleLogColors('info'),
    `  bundle report → assets/${config.bundleReportName}`
  )
}
