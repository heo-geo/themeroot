import { describe, expect, it } from 'vitest'
import { expandSchemaFragments } from './schemaFragments.js'

const FILE = '/theme/src/blocks/content/x/block.liquid'

const liquid = (settings: unknown[], body = '') =>
  `${body}\n{% schema %}\n${JSON.stringify({ name: 'X', settings })}\n{% endschema %}\n`

const schemaOf = (output: string): { settings: Record<string, unknown>[] } => {
  const json = /\{% schema %\}([\s\S]*)\{% endschema %\}/.exec(output)?.[1]
  return JSON.parse(json ?? '{}')
}

describe('expandSchemaFragments', () => {
  it('leaves files without fragments untouched', () => {
    const source = liquid([{ type: 'text', id: 'title', label: 'Title' }])
    expect(expandSchemaFragments(source, 'block', FILE)).toBe(source)
  })

  it('expands a fragment in place, keeping surrounding settings in order', () => {
    const output = expandSchemaFragments(
      liquid([
        { type: 'text', id: 'before', label: 'Before' },
        { $fragment: 'visibility', var: 'x' },
        { type: 'text', id: 'after', label: 'After' },
      ]),
      'block',
      FILE
    )
    const ids = schemaOf(output).settings.map((s) => s.id ?? s.content)
    expect(ids).toEqual([
      'before',
      'Visibility',
      'show_desktop',
      'show_mobile',
      'after',
    ])
  })

  it('substitutes params, keeping the type of whole-value params', () => {
    const output = expandSchemaFragments(
      liquid([{ $fragment: 'border', var: 'x', radius_max: 100 }]),
      'block',
      FILE
    )
    const radius = schemaOf(output).settings.find(
      (s) => s.id === 'border_radius'
    )
    expect(radius?.max).toBe(100)
    expect(radius?.visible_if).toBe('{{ block.settings.show_border }}')
  })

  it('resolves $settings to section.settings in sections', () => {
    const output = expandSchemaFragments(
      liquid(
        [{ $fragment: 'section-padding', var: 'hero' }],
        '<div style="<% fragments.css %>"></div>'
      ),
      'section',
      '/theme/src/sections/hero/section.liquid'
    )
    expect(output).toContain(
      'style="--hero-pt: {{ section.settings.padding_top }}px; --hero-pb: {{ section.settings.padding_bottom }}px;"'
    )
  })

  it('omits a fragment from <% fragments.css %> when css is false', () => {
    const output = expandSchemaFragments(
      liquid(
        [
          { $fragment: 'padding', var: 'x', css: false },
          { $fragment: 'visibility', var: 'x' },
        ],
        '<div style="<% fragments.css %>"></div>'
      ),
      'block',
      FILE
    )
    expect(output).not.toContain('--x-pt')
    expect(output).toContain('--x-display-mob')
  })

  it('renders one breakpoint per use, with _mobile ids and -mob CSS vars', () => {
    const output = expandSchemaFragments(
      liquid(
        [
          { $fragment: 'padding', var: 'x' },
          { $fragment: 'padding', var: 'x', breakpoint: 'mobile' },
        ],
        '<div style="<% fragments.css %>"></div>'
      ),
      'block',
      FILE
    )
    expect(schemaOf(output).settings.map((s) => s.id)).toEqual([
      'padding_top',
      'padding_bottom',
      'padding_left',
      'padding_right',
      'padding_top_mobile',
      'padding_bottom_mobile',
      'padding_left_mobile',
      'padding_right_mobile',
    ])
    expect(output).toContain(
      '--x-pt-mob: {{ block.settings.padding_top_mobile }}px;'
    )
  })

  it('drops an optional visible_if left empty, keeps one that is given', () => {
    const settingsFor = (params: Record<string, unknown>) =>
      schemaOf(
        expandSchemaFragments(
          liquid([{ $fragment: 'margin', var: 'x', ...params }]),
          'block',
          FILE
        )
      ).settings
    expect(settingsFor({})[0]).not.toHaveProperty('visible_if')
    expect(
      settingsFor({ visible_if: '{{ block.settings.on }}' })[0]
    ).toHaveProperty('visible_if', '{{ block.settings.on }}')
  })

  it.each([
    [
      [{ $fragment: 'padding', var: 'x', breakpoint: 'tablet' }],
      /breakpoint must be "desktop" or "mobile"/,
    ],
    [[{ $fragment: 'nope' }], /Unknown schema fragment "nope"/],
    [[{ $fragment: 'border' }], /param "var" is required/],
    [
      [{ $fragment: 'border', var: 'x', colour: 1 }],
      /unknown param\(s\) colour/,
    ],
    [
      [
        { $fragment: 'border', var: 'x' },
        { type: 'checkbox', id: 'show_border', label: 'Again' },
      ],
      /duplicate setting id\(s\): show_border/,
    ],
  ])('fails the build with the file name: %j', (settings, message) => {
    expect(() =>
      expandSchemaFragments(liquid(settings), 'block', FILE)
    ).toThrow(message)
  })
})
