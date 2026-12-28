import fs from 'fs'
import path from 'path'
import * as sass from 'sass'
import autoprefixer from 'autoprefixer'
import postcssLib from 'postcss'
import { paths } from '../../paths.js'

export const coreScssCompilation = async (
  filePath: string,
  newName: string | null = null
): Promise<void> => {
  // style: "expanded" is intentional — Shopify's CDN minifies CSS assets, so
  // readable output costs nothing in production.
  const compiled = sass.compile(filePath, {
    style: 'expanded',
    loadPaths: [path.dirname(filePath)],
  })

  const postcssResult = await postcssLib([autoprefixer()]).process(
    compiled.css,
    {
      from: filePath,
    }
  )

  const baseName = newName ?? path.basename(filePath, path.extname(filePath))
  fs.writeFileSync(
    path.join(paths.assets, `${baseName}.css`),
    postcssResult.css,
    'utf-8'
  )
}
