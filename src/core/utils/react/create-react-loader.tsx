import type React from 'react'
import { createRoot, type Root } from 'react-dom/client'

export type AppProps<T = Record<string, unknown>> = {
  data: T
  host?: HTMLElement
}

export type DataParser<T> = (
  data: unknown
) => { success: true; data: T } | { success: false; error: Error }

export type CreateReactLoaderParams<T> = {
  tagName: string
  App: React.ComponentType<AppProps<T>>
  dataSelector: string
  dataParser: DataParser<T>
}

const roots = new WeakMap<HTMLElement, Root>()
// Cached so a re-connect after React replaced the inline <script> still has the
// data.
const dataCache = new WeakMap<HTMLElement, unknown>()

export const createReactLoader = <T,>({
  tagName,
  App,
  dataSelector,
  dataParser,
}: CreateReactLoaderParams<T>): void => {
  if (customElements.get(tagName)) return
  customElements.define(
    tagName,
    class extends HTMLElement {
      connectedCallback(): void {
        try {
          let raw = dataCache.get(this)
          if (raw === undefined) {
            const script = this.querySelector(`.${dataSelector}`)
            raw = script?.textContent ? JSON.parse(script.textContent) : {}
          }
          const result = dataParser(raw)
          if (!result.success) {
            throw new Error(`Invalid data: ${result.error.message}`)
          }
          dataCache.set(this, raw)
          const root = roots.get(this) ?? createRoot(this)
          root.render(<App data={result.data} host={this} />)
          roots.set(this, root)
        } catch (err) {
          console.error(err)
        }
      }

      disconnectedCallback(): void {
        try {
          const root = roots.get(this)
          root?.unmount()
          roots.delete(this)
        } catch (err) {
          console.error(err)
        }
      }
    }
  )
}
