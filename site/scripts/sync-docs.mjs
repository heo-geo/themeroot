// Copies the repository's markdown into Starlight's content folder: the H1
// becomes the page title, links between docs become site routes and links to
// anything else in the repository point at GitHub.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ROOT = path.resolve(SITE, '..')
const OUT = path.join(SITE, 'src/content/docs')
const BASE = '/themeroot/'
const REPO = 'https://github.com/heo-geo/themeroot'

const toPosix = (p) => p.split(path.sep).join('/')

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return walk(full)
    return entry.name.endsWith('.md')
      ? [toPosix(path.relative(ROOT, full))]
      : []
  })

// Source file (repo-relative) → route, without base or slashes
const routeFor = (file) => {
  if (file === 'README.md') return 'getting-started'
  if (file === 'CONTRIBUTING.md') return 'contributing'
  if (file === 'SECURITY.md') return 'security'
  return file
    .replace(/^docs\//, '')
    .replace(/(^|\/)README\.md$/, '')
    .replace(/\.md$/, '')
    .replace(/\/$/, '')
}

const sources = [
  'README.md',
  'CONTRIBUTING.md',
  'SECURITY.md',
  ...walk(path.join(ROOT, 'docs')),
]
const routes = new Map(sources.map((file) => [file, routeFor(file)]))

// The site's landing page already covers the README's pitch and docs table.
const trimReadme = (body) => {
  const start = body.indexOf('\n## Live preview')
  const kept = start === -1 ? body : body.slice(start + 1)
  return kept.replace(/\n## Documentation\n[\s\S]*?(?=\n## )/, '\n')
}

const rewriteTarget = (target, file) => {
  if (/^[a-z]+:/i.test(target) || target.startsWith('#')) return target
  const [pathPart, hash = ''] = target.split(/(?=#)/)
  const resolved = path.posix.normalize(
    path.posix.join(path.posix.dirname(file), decodeURI(pathPart))
  )
  const route = routes.get(resolved) ?? routes.get(`${resolved}/README.md`)
  if (route !== undefined) return `${BASE}${route ? `${route}/` : ''}${hash}`
  if (resolved.startsWith('site/public/')) {
    return `${BASE}${resolved.slice('site/public/'.length)}`
  }
  const onDisk = path.join(ROOT, resolved)
  if (!fs.existsSync(onDisk)) {
    throw new Error(`${file}: link to a missing file: ${target}`)
  }
  const kind = fs.statSync(onDisk).isDirectory() ? 'tree' : 'blob'
  return `${REPO}/${kind}/main/${encodeURI(resolved)}${hash}`
}

// Rewrites link targets outside fenced code and inline code spans.
const rewriteLinks = (body, file) => {
  let fence = null
  return body
    .split('\n')
    .map((line) => {
      const marker = line.match(/^\s*(`{3,}|~{3,})/)
      if (marker) {
        if (!fence) fence = marker[1][0]
        else if (marker[1][0] === fence) fence = null
        return line
      }
      if (fence) return line
      return line
        .split(/(`+[^`]*`+)/)
        .map((part, index) =>
          index % 2
            ? part
            : part.replace(
                /\]\(([^)\s]+)((?:\s+"[^"]*")?)\)/g,
                (_, target, title) =>
                  `](${rewriteTarget(target, file)}${title})`
              )
        )
        .join('')
    })
    .join('\n')
}

const TITLES = { 'README.md': 'Getting started' }

const convert = (file) => {
  const source = fs.readFileSync(path.join(ROOT, file), 'utf-8')
  const h1 = source.match(/^# (.+)\n/m)
  if (!h1) throw new Error(`${file}: no H1 to use as the page title`)
  let body = source.slice(h1.index + h1[0].length)
  if (file === 'README.md') body = trimReadme(body)
  const title = TITLES[file] ?? h1[1].replace(/`/g, '')
  const isFolderIndex = file !== 'README.md' && file.endsWith('/README.md')
  const frontmatter = [
    '---',
    `title: ${JSON.stringify(title)}`,
    `editUrl: ${JSON.stringify(`${REPO}/edit/main/${file}`)}`,
    ...(isFolderIndex ? ['sidebar:', '  label: Overview', '  order: 0'] : []),
    '---',
    '',
  ].join('\n')
  return frontmatter + rewriteLinks(body, file).replace(/^\n+/, '\n')
}

fs.rmSync(OUT, { recursive: true, force: true })
for (const [file, route] of routes) {
  const isFolderIndex = file !== 'README.md' && file.endsWith('/README.md')
  const target = path.join(
    OUT,
    isFolderIndex ? `${route}/index.md` : `${route}.md`
  )
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, convert(file))
}
console.log(`sync-docs: ${routes.size} pages`)
