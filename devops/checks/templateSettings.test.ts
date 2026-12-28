import { describe, expect, it } from 'vitest'
import {
  fileProblems,
  parseThemeJson,
  toSchema,
  type Schema,
} from './templateSettings.js'

const schemas: Record<string, Schema> = {
  'tr-section-builder': {
    settings: [
      { id: 'gap', type: 'range', min: 0, max: 80, step: 4 },
      {
        id: 'layout',
        type: 'select',
        options: [{ value: 'stack' }, { value: 'hero' }],
      },
    ],
  },
  '_tr-block-content-text': { settings: [{ id: 'text', type: 'richtext' }] },
}
const schemaOf = (type: string): Schema | null => schemas[type] ?? null

describe('fileProblems', () => {
  it('passes settings the schemas allow', () => {
    const template = {
      sections: {
        main: {
          type: 'tr-section-builder',
          settings: { gap: 24, layout: 'hero' },
          blocks: {
            t: { type: '_tr-block-content-text', settings: { text: 'x' } },
          },
          block_order: ['t'],
        },
        app: { type: '@app' },
      },
    }
    expect(fileProblems('index.json', template, schemaOf)).toEqual([])
  })

  it('lists every bad step, option, setting, type and order entry', () => {
    const template = {
      sections: {
        main: {
          type: 'tr-section-builder',
          settings: { gap: 14, layout: 'split', color: '#fff' },
          blocks: { x: { type: '_tr-block-missing' } },
          block_order: ['x', 'gone'],
        },
      },
    }
    expect(fileProblems('index.json', template, schemaOf)).toEqual([
      'index.json main: gap=14 is not in 0..80 step 4',
      'index.json main: layout="split" is not an option',
      'index.json main: unknown setting color',
      'index.json main > x: unknown type _tr-block-missing',
      'index.json main: block_order lists gone',
    ])
  })
})

describe('toSchema', () => {
  it('keeps the fields the check reads and drops malformed settings', () => {
    expect(
      toSchema({
        settings: [
          { type: 'range', id: 'gap', min: 0, max: 8, step: 2, label: 'Gap' },
          { id: 'no-type' },
          { type: 'header', content: 'Layout' },
        ],
      })
    ).toEqual({
      settings: [
        {
          id: 'gap',
          type: 'range',
          min: 0,
          max: 8,
          step: 2,
          options: undefined,
        },
        {
          id: undefined,
          type: 'header',
          min: undefined,
          max: undefined,
          step: undefined,
          options: undefined,
        },
      ],
    })
  })
})

describe('parseThemeJson', () => {
  it('skips the comment header Shopify writes', () => {
    expect(parseThemeJson('/* auto-generated */\n{"order":[]}')).toEqual({
      order: [],
    })
  })
})
