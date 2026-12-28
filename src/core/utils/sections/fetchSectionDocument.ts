const SECTION_PARAM = 'section_id'

class SectionFetchError extends Error {
  readonly context: Record<string, unknown>

  constructor(message: string, context: Record<string, unknown>) {
    super(message)
    this.name = 'SectionFetchError'
    this.context = context
  }
}

const withSectionId = (url: string, sectionId: string): string => {
  const parsed = new URL(url, window.location.origin)
  parsed.searchParams.set(SECTION_PARAM, sectionId)
  return parsed.toString()
}

export const fetchSectionDocument = async (
  url: string,
  sectionId: string,
  signal: AbortSignal
): Promise<Document> => {
  const requestUrl = withSectionId(url, sectionId)
  const response = await fetch(requestUrl, { signal })

  if (!response.ok) {
    throw new SectionFetchError('Section render request failed', {
      url: requestUrl,
      status: response.status,
    })
  }

  const markup = await response.text()
  return new DOMParser().parseFromString(markup, 'text/html')
}
