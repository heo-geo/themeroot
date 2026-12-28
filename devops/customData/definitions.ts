import { config } from '../buildConfig.js'

// Every metafield and metaobject the theme reads. Create them in the admin
// (Settings > Custom data); `pnpm check:custom-data` compares a store with
// this list. `check:conventions` (`custom-data`) fails on a Liquid or
// template reference that is not declared here.

export const NAMESPACE = `${config.developmentPrefix}_theme`

export type MetaobjectFieldSpec = {
  key: string
  name: string
  type: string
  required?: boolean
  fileTypes?: string[]
}

export type MetaobjectSpec = {
  type: string
  name: string
  displayNameKey: string
  fields: MetaobjectFieldSpec[]
  usedBy: string
}

export type MetafieldOwnerType = 'PRODUCT' | 'PRODUCTVARIANT' | 'ARTICLE'

export type MetafieldSpec = {
  ownerType: MetafieldOwnerType
  key: string
  name: string
  description: string
  type: string
  fileTypes?: string[]
  usedBy: string
}

export const METAOBJECTS: MetaobjectSpec[] = [
  {
    type: `${config.developmentPrefix}_color_pattern`,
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
      {
        key: 'image',
        name: 'Image',
        type: 'file_reference',
        fileTypes: ['Image'],
      },
      {
        key: 'aliases',
        name: 'Other names',
        type: 'list.single_line_text_field',
      },
    ],
    usedBy: 'src/snippets/theme-swatch-catalog',
  },
]

export const METAFIELDS: MetafieldSpec[] = [
  {
    ownerType: 'PRODUCTVARIANT',
    key: 'assets',
    name: 'Variant gallery',
    description:
      'Images and videos shown first, and only, for this variant on the ' +
      'product page.',
    type: 'list.file_reference',
    fileTypes: ['Image', 'Video'],
    usedBy: 'src/snippets/[product]/media-gallery',
  },
  {
    ownerType: 'PRODUCT',
    key: 'details_care',
    name: 'Details & care',
    description: 'Shown in the Details & care accordion on the product page.',
    type: 'rich_text_field',
    usedBy: 'templates/product.json',
  },
  {
    ownerType: 'ARTICLE',
    key: 'author_image',
    name: 'Author image',
    description: 'Portrait next to the author name on the article page.',
    type: 'file_reference',
    fileTypes: ['Image'],
    usedBy: 'src/sections/article',
  },
]

export const REQUIRED_SCOPES = [
  'read_metaobject_definitions',
  'read_products',
  'read_content',
  'read_online_store_pages',
]
