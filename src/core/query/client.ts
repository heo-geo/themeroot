import { QueryClient } from '@tanstack/query-core'

// The global scripts and the section chunks (every section, in dev) each get
// their own instance; coordinate across them with DOM events, not the cache.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30,
      gcTime: 1000 * 60 * 5,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})
