import { describe, expect, it } from 'vitest'
import type { MetafieldSpec, MetaobjectSpec } from './definitions.js'
import {
  metafieldSteps,
  metaobjectSteps,
  validateMetafield,
  validateMetaobject,
} from './validate.js'

const swatch: MetaobjectSpec = {
  type: 'tr_color_pattern',
  name: 'Color swatch',
  displayNameKey: 'key',
  fields: [
    {
      key: 'key',
      name: 'Option value',
      type: 'single_line_text_field',
      required: true,
    },
    { key: 'color', name: 'Color', type: 'color' },
  ],
  usedBy: '',
}

const assets: MetafieldSpec = {
  ownerType: 'PRODUCTVARIANT',
  key: 'assets',
  name: 'Variant gallery',
  description: '',
  type: 'list.file_reference',
  fileTypes: ['Image', 'Video'],
  usedBy: '',
}

describe('validateMetaobject', () => {
  it('reports a missing definition', () => {
    expect(validateMetaobject(swatch, null)).toEqual({ status: 'missing' })
  })

  it('accepts a matching definition', () => {
    expect(
      validateMetaobject(swatch, {
        storefrontAccess: 'PUBLIC_READ',
        displayNameKey: 'key',
        fields: [
          { key: 'key', type: 'single_line_text_field', required: true },
          { key: 'color', type: 'color', required: false },
        ],
      })
    ).toEqual({ status: 'ok' })
  })

  it('lists every difference', () => {
    expect(
      validateMetaobject(swatch, {
        storefrontAccess: 'NONE',
        displayNameKey: 'option_value',
        fields: [
          { key: 'key', type: 'single_line_text_field', required: false },
        ],
      })
    ).toEqual({
      status: 'invalid',
      problems: [
        'field "key" should be required',
        'field "color" is missing (Color)',
        'display name should be the "key" field',
        'storefront access is NONE; Liquid needs Storefronts access on',
      ],
    })
  })
})

describe('validateMetafield', () => {
  it('reports a missing definition', () => {
    expect(validateMetafield(assets, null)).toEqual({ status: 'missing' })
  })

  it('reports a type the theme cannot read', () => {
    expect(
      validateMetafield(assets, {
        type: 'file_reference',
        storefrontAccess: 'PUBLIC_READ',
      })
    ).toEqual({
      status: 'invalid',
      problems: ['type is file_reference; the theme reads list.file_reference'],
    })
  })
})

describe('admin steps', () => {
  it('names the key the admin would otherwise generate from the name', () => {
    expect(metaobjectSteps(swatch)).toContain(
      'Field "Option value", key "key": Single line text, required'
    )
  })

  it('points to the owner page and the namespaced key', () => {
    expect(metafieldSteps(assets, 'tr_theme')).toEqual([
      'Settings > Custom data > Variants > Add definition',
      'Name "Variant gallery", namespace and key "tr_theme.assets"',
      'Type: File, list of files (image and video only); Storefronts access: on',
    ])
  })
})
