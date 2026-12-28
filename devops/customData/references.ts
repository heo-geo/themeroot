export type CustomDataReference =
  | { kind: 'metafield'; namespace: string; key: string; index: number }
  | { kind: 'metaobject'; type: string; index: number }

const METAFIELD_PATTERN = /metafields\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)/g
const METAOBJECT_PATTERN = /"metaobject_type"\s*:\s*"([^"]+)"/g
const LIQUID_METAOBJECT_PATTERN =
  /\bmetaobjects(?:\.([A-Za-z0-9_-]+)|\[\s*['"]([^'"]+)['"]\s*\])/g

export const findCustomDataReferences = (
  content: string
): CustomDataReference[] => [
  ...[...content.matchAll(METAFIELD_PATTERN)].map(
    (match): CustomDataReference => ({
      kind: 'metafield',
      namespace: match[1] ?? '',
      key: match[2] ?? '',
      index: match.index,
    })
  ),
  ...[...content.matchAll(METAOBJECT_PATTERN)].map(
    (match): CustomDataReference => ({
      kind: 'metaobject',
      type: match[1] ?? '',
      index: match.index,
    })
  ),
  ...[...content.matchAll(LIQUID_METAOBJECT_PATTERN)].map(
    (match): CustomDataReference => ({
      kind: 'metaobject',
      type: match[1] ?? match[2] ?? '',
      index: match.index,
    })
  ),
]
