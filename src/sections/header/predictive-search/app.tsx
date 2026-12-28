import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { AppProps } from '../../../core/utils/react/create-react-loader'
import {
  observePredictiveSearch,
  MIN_SEARCH_TERM_LENGTH,
} from '../../../core/search/api'
import type {
  PredictiveSearchResults,
  SuggestLink,
  SuggestProduct,
} from '../../../core/search/api'
import { formatMoney } from '../../../core/utils/money'
import { getLocaleString } from '../../../core/utils/locale/getLocaleString'
import type { PredictiveSearchData } from './io'
import { shouldShowPopular } from './popular'

const DEBOUNCE_MS = 250
const MAX_SUGGESTIONS = 5
const MAX_POPULAR = 8
const IMAGE_WIDTH = 400

type SearchState = {
  results: PredictiveSearchResults | undefined
  isFetching: boolean
  isError: boolean
}

const t = (
  key: string,
  fallback: string,
  replacements?: Record<string, string>
): string => getLocaleString(`header.${key}`, { fallback, replacements })

const searchHref = (searchUrl: string, term: string): string =>
  `${searchUrl}?q=${encodeURIComponent(term)}&options%5Bprefix%5D=last`

const productImage = (product: SuggestProduct): string | null => {
  const src = product.featured_image?.url ?? product.image ?? null
  if (!src) {
    return null
  }
  const url = new URL(src, window.location.origin)
  url.searchParams.set('width', String(IMAGE_WIDTH))
  return url.toString()
}

const productPrice = (product: SuggestProduct): string => {
  const amount = Number.parseFloat(product.price)
  return Number.isNaN(amount)
    ? product.price
    : formatMoney(Math.round(amount * 100))
}

const SearchIcon = () => (
  <svg
    className="predictive-search__icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    aria-hidden="true"
  >
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </svg>
)

const CrossIcon = () => (
  <svg
    className="predictive-search__icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <line x1="5" y1="5" x2="19" y2="19" />
    <line x1="19" y1="5" x2="5" y2="19" />
  </svg>
)

type LinkGroupProps = {
  id: string
  heading: string
  links: SuggestLink[]
}

const LinkGroup = ({ id, heading, links }: LinkGroupProps) =>
  links.length > 0 ? (
    <div role="group" aria-labelledby={id}>
      <p id={id} className="predictive-search__heading">
        {heading}
      </p>
      <ul className="predictive-search__list">
        {links.map((link) => (
          <li key={link.url}>
            <a className="predictive-search__link" href={link.url}>
              {link.title}
            </a>
          </li>
        ))}
      </ul>
    </div>
  ) : null

export const App = ({ data }: AppProps<PredictiveSearchData>) => {
  const prefix = `PredictiveSearch-${data.sectionId}`
  const [term, setTerm] = useState(data.terms)
  const [debouncedTerm, setDebouncedTerm] = useState(data.terms)
  const [state, setState] = useState<SearchState>({
    results: undefined,
    isFetching: false,
    isError: false,
  })
  const inputRef = useRef<HTMLInputElement | null>(null)
  const resultsRef = useRef<HTMLDivElement | null>(null)
  const searchRef = useRef<ReturnType<typeof observePredictiveSearch> | null>(
    null
  )

  const popular = useMemo(
    () =>
      // Newlines: older textarea values.
      data.popularSearches
        .split(/[,\n]/)
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, MAX_POPULAR),
    [data.popularSearches]
  )

  useEffect(() => {
    const search = observePredictiveSearch(
      data.productLimit,
      (results, isFetching, isError) =>
        setState({ results, isFetching, isError })
    )
    searchRef.current = search
    return () => {
      search.unsubscribe()
      searchRef.current = null
    }
  }, [data.productLimit])

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedTerm(term), DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [term])

  useEffect(() => {
    searchRef.current?.setTerm(debouncedTerm)
  }, [debouncedTerm])

  const trimmed = debouncedTerm.trim()
  const hasTerm = trimmed.length >= MIN_SEARCH_TERM_LENGTH
  // keepPreviousData would show the last term's results under a failed one.
  const failed = hasTerm && state.isError && !state.isFetching
  const results = hasTerm && !failed ? state.results : undefined
  const suggestions = (results?.queries ?? []).slice(0, MAX_SUGGESTIONS)
  const products = results?.products ?? []
  const viewAllHref = searchHref(data.searchUrl, trimmed)
  const showResults = hasTerm || popular.length > 0
  const showPopular = shouldShowPopular({
    popularCount: popular.length,
    hasTerm,
    results,
  })

  const applyTerm = (value: string): void => {
    setTerm(value)
    setDebouncedTerm(value)
    inputRef.current?.focus()
  }

  const focusableResults = (): HTMLElement[] =>
    resultsRef.current
      ? [
          ...resultsRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled])'
          ),
        ]
      : []

  const onInputKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key !== 'ArrowDown') {
      return
    }
    const first = focusableResults()[0]
    if (first) {
      event.preventDefault()
      first.focus()
    }
  }

  const onResultsKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
      return
    }
    const items = focusableResults()
    const index = items.findIndex((item) => item === document.activeElement)
    if (index === -1) {
      return
    }
    event.preventDefault()
    const next = items[index + (event.key === 'ArrowDown' ? 1 : -1)]
    if (next) {
      next.focus()
    } else if (event.key === 'ArrowUp') {
      inputRef.current?.focus()
    }
  }

  let status = ''
  if (failed) {
    status = t('search_error', "Search isn't available right now. Try again.")
  } else if (hasTerm && results && !state.isFetching) {
    const count = products.length + suggestions.length
    status =
      count === 0
        ? t('search_no_results', `No results for “${trimmed}”`, {
            terms: trimmed,
          })
        : t(
            count === 1
              ? 'search_results_count.one'
              : 'search_results_count.other',
            `${count} results`,
            { count: String(count) }
          )
  }

  return (
    <>
      <form
        className="predictive-search__form"
        action={data.searchUrl}
        method="get"
        role="search"
      >
        <label htmlFor={`${prefix}-input`} className="visually-hidden">
          {t('search', 'Search')}
        </label>
        <SearchIcon />
        <input
          ref={inputRef}
          id={`${prefix}-input`}
          className="predictive-search__input js-header-search-input"
          type="search"
          name="q"
          value={term}
          placeholder={t('search_placeholder', 'Search for a product')}
          autoComplete="off"
          onInput={(event) => setTerm(event.currentTarget.value)}
          onKeyDown={onInputKeyDown}
        />
        <input type="hidden" name="options[prefix]" value="last" />
        <button type="submit" className="predictive-search__submit">
          {t('search', 'Search')}
        </button>
        <button
          type="button"
          className="predictive-search__close js-header-search-close"
          aria-label={t('close_search', 'Close search')}
        >
          <CrossIcon />
        </button>
      </form>

      <div
        ref={resultsRef}
        className={`predictive-search__results${state.isFetching ? ' is-fetching' : ''}`}
        hidden={!showResults}
        onKeyDown={onResultsKeyDown}
      >
        <div className="predictive-search__aside">
          {suggestions.length > 0 && (
            <div role="group" aria-labelledby={`${prefix}-suggestions`}>
              <p
                id={`${prefix}-suggestions`}
                className="predictive-search__heading"
              >
                {t('search_suggestions', 'Suggestions')}
              </p>
              <ul className="predictive-search__list">
                {suggestions.map((query) => (
                  <li key={query.url}>
                    <a className="predictive-search__link" href={query.url}>
                      {query.text}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <LinkGroup
            id={`${prefix}-collections`}
            heading={t('search_collections', 'Collections')}
            links={results?.collections ?? []}
          />
          <LinkGroup
            id={`${prefix}-articles`}
            heading={t('search_articles', 'Articles')}
            links={results?.articles ?? []}
          />
          <LinkGroup
            id={`${prefix}-pages`}
            heading={t('search_pages', 'Pages')}
            links={results?.pages ?? []}
          />

          {showPopular && (
            <div role="group" aria-labelledby={`${prefix}-popular`}>
              <p
                id={`${prefix}-popular`}
                className="predictive-search__heading"
              >
                {t('search_popular', 'Popular searches')}
              </p>
              <ul className="predictive-search__list">
                {popular.map((popularTerm) => (
                  <li key={popularTerm}>
                    <button
                      type="button"
                      className="predictive-search__link"
                      onClick={() => applyTerm(popularTerm)}
                    >
                      {popularTerm}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {hasTerm && (
          <div
            className="predictive-search__main"
            role="group"
            aria-labelledby={`${prefix}-products`}
          >
            <p id={`${prefix}-products`} className="predictive-search__heading">
              {t('search_products', 'Products')}
            </p>

            {failed && <p className="predictive-search__empty">{status}</p>}

            {!results && !failed && (
              <div className="predictive-search__products" aria-hidden="true">
                {Array.from({ length: data.productLimit }, (_, i) => (
                  <div key={i} className="predictive-search__product">
                    <div className="predictive-search__media skeleton" />
                    <div className="skeleton skeleton--line" />
                  </div>
                ))}
              </div>
            )}

            {results && products.length === 0 && (
              <p className="predictive-search__empty">{status}</p>
            )}

            {products.length > 0 && (
              <ul className="predictive-search__products">
                {products.map((product) => {
                  const image = productImage(product)
                  return (
                    <li key={product.id}>
                      <a
                        className="predictive-search__product"
                        href={product.url}
                      >
                        <span className="predictive-search__media">
                          {image && <img src={image} alt="" loading="lazy" />}
                        </span>
                        <span className="predictive-search__title">
                          {product.title}
                        </span>
                        <span className="predictive-search__price">
                          {productPrice(product)}
                        </span>
                      </a>
                    </li>
                  )
                })}
              </ul>
            )}

            {!(results && products.length === 0) && (
              <div className="predictive-search__view-all">
                <a
                  className={`btn btn--${data.viewAllStyle}`}
                  href={viewAllHref}
                >
                  {t('search_view_all', `View all results for “${trimmed}”`, {
                    terms: trimmed,
                  })}
                </a>
              </div>
            )}
          </div>
        )}
      </div>

      <p className="visually-hidden" aria-live="polite">
        {status}
      </p>
    </>
  )
}
