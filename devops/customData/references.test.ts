import { describe, expect, it } from 'vitest'
import { findCustomDataReferences } from './references.js'

describe('findCustomDataReferences', () => {
  it('finds metafield namespaces and keys in Liquid and templates', () => {
    const liquid =
      'assign files = variant.metafields.tr_theme.assets.value\n' +
      '"text": "{{ closest.product.metafields.custom.details_care }}"'

    expect(findCustomDataReferences(liquid)).toEqual([
      {
        kind: 'metafield',
        namespace: 'tr_theme',
        key: 'assets',
        index: liquid.indexOf('metafields.tr_theme'),
      },
      {
        kind: 'metafield',
        namespace: 'custom',
        key: 'details_care',
        index: liquid.indexOf('metafields.custom'),
      },
    ])
  })

  it('finds metaobject types in setting schemas', () => {
    const schema = '{ "type": "metaobject_list", "metaobject_type": "x_y" }'

    expect(findCustomDataReferences(schema)).toEqual([
      {
        kind: 'metaobject',
        type: 'x_y',
        index: schema.indexOf('"metaobject_type"'),
      },
    ])
  })

  it('finds metaobject types read in Liquid', () => {
    const liquid =
      'for entry in metaobjects.x_swatch.values\n' +
      "assign one = metaobjects['x_y']['handle']"

    expect(findCustomDataReferences(liquid)).toEqual([
      {
        kind: 'metaobject',
        type: 'x_swatch',
        index: liquid.indexOf('metaobjects.x_swatch'),
      },
      {
        kind: 'metaobject',
        type: 'x_y',
        index: liquid.indexOf("metaobjects['x_y']"),
      },
    ])
  })
})
