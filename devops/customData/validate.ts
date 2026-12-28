import type {
  MetafieldOwnerType,
  MetafieldSpec,
  MetaobjectSpec,
} from './definitions.js'

export type ExistingMetaobject = {
  storefrontAccess: string
  displayNameKey: string | null
  fields: { key: string; type: string; required: boolean }[]
}

export type ExistingMetafield = { type: string; storefrontAccess: string }

export type Result =
  | { status: 'missing' }
  | { status: 'ok' }
  | { status: 'invalid'; problems: string[] }

const ADMIN_TYPES: Record<string, string> = {
  'single_line_text_field': 'Single line text',
  'list.single_line_text_field': 'Single line text, list of values',
  'rich_text_field': 'Rich text',
  'color': 'Color',
  'file_reference': 'File',
  'list.file_reference': 'File, list of files',
}

const OWNER_PAGES: Record<MetafieldOwnerType, string> = {
  PRODUCT: 'Products',
  PRODUCTVARIANT: 'Variants',
  ARTICLE: 'Blog posts',
}

const adminType = (type: string, fileTypes?: string[]): string =>
  `${ADMIN_TYPES[type] ?? type}` +
  (fileTypes ? ` (${fileTypes.join(' and ').toLowerCase()} only)` : '')

const toResult = (problems: string[]): Result =>
  problems.length > 0 ? { status: 'invalid', problems } : { status: 'ok' }

const accessProblems = (access: string): string[] =>
  access === 'PUBLIC_READ'
    ? []
    : [`storefront access is ${access}; Liquid needs Storefronts access on`]

export const validateMetaobject = (
  spec: MetaobjectSpec,
  existing: ExistingMetaobject | null
): Result => {
  if (!existing) return { status: 'missing' }

  const fieldProblems = spec.fields.flatMap(({ key, type, required }) => {
    const field = existing.fields.find((candidate) => candidate.key === key)
    if (!field) return [`field "${key}" is missing (${adminType(type)})`]
    if (field.type !== type) {
      return [`field "${key}" is ${field.type}; the theme reads ${type}`]
    }
    return required && !field.required
      ? [`field "${key}" should be required`]
      : []
  })

  return toResult([
    ...fieldProblems,
    ...(existing.displayNameKey === spec.displayNameKey
      ? []
      : [`display name should be the "${spec.displayNameKey}" field`]),
    ...accessProblems(existing.storefrontAccess),
  ])
}

export const validateMetafield = (
  spec: MetafieldSpec,
  existing: ExistingMetafield | null
): Result => {
  if (!existing) return { status: 'missing' }

  return toResult([
    ...(existing.type === spec.type
      ? []
      : [`type is ${existing.type}; the theme reads ${spec.type}`]),
    ...accessProblems(existing.storefrontAccess),
  ])
}

export const metaobjectSteps = (spec: MetaobjectSpec): string[] => [
  'Settings > Custom data > Metaobject definitions > Add definition',
  `Name "${spec.name}", type "${spec.type}" (edit the type under the name)`,
  ...spec.fields.map(
    ({ key, name, type, required, fileTypes }) =>
      `Field "${name}", key "${key}": ${adminType(type, fileTypes)}` +
      (required ? ', required' : '')
  ),
  `Display name: the "${spec.displayNameKey}" field; Access > Storefronts: on`,
]

export const metafieldSteps = (
  spec: MetafieldSpec,
  namespace: string
): string[] => [
  `Settings > Custom data > ${OWNER_PAGES[spec.ownerType]} > Add definition`,
  `Name "${spec.name}", namespace and key "${namespace}.${spec.key}"`,
  `Type: ${adminType(spec.type, spec.fileTypes)}; Storefronts access: on`,
]
