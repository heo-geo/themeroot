import { execFileSync } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { findSchemaChanges } from './schemaDiff.js'

let root: string
let baseline: string

const writeSchema = (file: string, settings: unknown[]): void => {
  const full = path.join(root, file)
  fs.mkdirSync(path.dirname(full), { recursive: true })
  fs.writeFileSync(
    full,
    `{% schema %}${JSON.stringify({ settings })}{% endschema %}`
  )
}

const title = { id: 'title', type: 'text', label: 'Title' }

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'theme-schema-check-'))
  execFileSync('git', ['init', '--quiet'], { cwd: root, stdio: 'pipe' })
  writeSchema('sections/example.liquid', [title])
  writeSchema('blocks/example.liquid', [title])
  execFileSync('git', ['add', '.'], { cwd: root, stdio: 'pipe' })
  baseline = execFileSync('git', ['write-tree'], {
    cwd: root,
    encoding: 'utf-8',
    stdio: 'pipe',
  }).trim()
})

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true })
})

describe('findSchemaChanges', () => {
  it('accepts unchanged schemas', () => {
    expect(findSchemaChanges(baseline, root)).toEqual([])
  })

  it('reports a removed setting as a data-breaking change', () => {
    writeSchema('sections/example.liquid', [])
    expect(findSchemaChanges(baseline, root)).toEqual([
      {
        file: 'sections/example.liquid',
        changes: expect.arrayContaining([
          {
            level: 'data',
            message: 'title: removed — saved values are dropped',
          },
        ]),
      },
    ])
  })

  it('finds removed files even when their entire directory is gone', () => {
    fs.rmSync(path.join(root, 'blocks'), { recursive: true })
    expect(findSchemaChanges(baseline, root)).toEqual([
      {
        file: 'blocks/example.liquid',
        changes: [
          { level: 'data', message: 'file removed — saved instances break' },
        ],
      },
    ])
  })

  it('keeps new settings informational', () => {
    writeSchema('sections/example.liquid', [
      title,
      { id: 'subtitle', type: 'text', label: 'Subtitle' },
    ])
    const changes = findSchemaChanges(baseline, root).flatMap(
      (result) => result.changes
    )
    expect(changes).toContainEqual({
      level: 'cosmetic',
      message: 'subtitle: added',
    })
    expect(changes.some((change) => change.level === 'data')).toBe(false)
  })

  it('fails when the comparison ref is unavailable', () => {
    expect(() => findSchemaChanges('missing-base', root)).toThrow()
  })
})
