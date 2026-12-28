import { execFileSync } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { findBuildOutputChanges } from './buildOutput.js'

let root: string

const write = (file: string, content = 'output'): void => {
  const full = path.join(root, file)
  fs.mkdirSync(path.dirname(full), { recursive: true })
  fs.writeFileSync(full, content)
}

const stage = (): void => {
  execFileSync('git', ['add', '.'], { cwd: root, stdio: 'pipe' })
}

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'theme-build-check-'))
  execFileSync('git', ['init', '--quiet'], { cwd: root, stdio: 'pipe' })
})

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true })
})

describe('findBuildOutputChanges', () => {
  it('accepts generated files that match the index', () => {
    write('assets/package.js')
    stage()
    expect(findBuildOutputChanges(root)).toEqual([])
  })

  it('detects missing, changed and untracked generated output', () => {
    write('assets/with space.js')
    write('sections/removed.liquid')
    stage()
    write('assets/with space.js', 'updated')
    fs.unlinkSync(path.join(root, 'sections/removed.liquid'))
    write('blocks/new.liquid')
    write('snippets/new.liquid')
    write('devops/dist/checks/new.js')
    write('src/blocks/content/new/style.ts')
    write('src/scss/components/blocks/_index.scss')

    expect(findBuildOutputChanges(root)).toEqual([
      'assets/with space.js',
      'blocks/new.liquid',
      'devops/dist/checks/new.js',
      'sections/removed.liquid',
      'snippets/new.liquid',
      'src/blocks/content/new/style.ts',
      'src/scss/components/blocks/_index.scss',
    ])
  })

  it('ignores diagnostic output and unrelated source edits', () => {
    write('.gitignore', 'assets/*.map\nassets/report.json\n')
    write('assets/dev.js.map')
    write('assets/report.json')
    write('src/core/index.ts')
    write('README.md')
    expect(findBuildOutputChanges(root)).toEqual([])
  })
})
