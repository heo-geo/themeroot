import { addToCart } from '../../cart/api/mutations'
import { CartApiError } from '../../cart/api/types'
import {
  readProductFormData,
  readSelectedVariant,
} from '../../features/product-form/data'
import type { ProductFormData } from '../../features/product-form/data'
import { initRecipient } from '../../features/product-form/recipient'
import type { RecipientController } from '../../features/product-form/recipient'
import { regionUrl, swapRegions } from '../../features/product-form/regions'
import type { Variant } from '../../schemas/product'
import { themeConfig } from '../../themeConfig'
import { emitProductSelect } from '../../utils/events/themeEvents'
import { getLocaleString } from '../../utils/locale/getLocaleString'
import { formatMoney } from '../../utils/money'
import {
  isConfiguredSwatchOption,
  resolveSwatch,
} from '../../utils/product/swatches'
import { fetchSectionDocument } from '../../utils/sections/fetchSectionDocument'

const OPTION_GROUP = '[data-option-name]'
const SWATCH = 'product-form__option-btn--swatch'
const PENDING = 'product-form__option-btn--pending'

const t = (key: string, fallback: string) =>
  getLocaleString(`products.form.${key}`, { fallback })

// Enhances the native product form in tr-snippet-product-form: re-renders its
// regions for the chosen option values, quantity buttons, add to cart
class ProductForm extends HTMLElement {
  private abort: AbortController | null = null
  private request: AbortController | null = null
  private readonly cache = new Map<string, Promise<Document>>()
  private data: ProductFormData | null = null
  private form: HTMLFormElement | null = null
  private variant: Variant | null = null
  private recipient: RecipientController | null = null
  private busy = false
  private loading = false
  // The chosen options failed to load, so `variant` no longer matches them.
  private stale = false

  connectedCallback(): void {
    const form = this.querySelector('form')
    const data = readProductFormData(this)
    if (!form || !data) return
    this.form = form
    this.data = data
    this.abort = new AbortController()
    const { signal } = this.abort

    this.variant = readSelectedVariant(form)

    form.addEventListener('change', (event) => this.onChange(event), {
      signal,
    })
    form.addEventListener('click', (event) => this.onClick(event), { signal })
    form.addEventListener('submit', (event) => this.onSubmit(event), {
      signal,
    })
    this.recipient = initRecipient(form, signal, (active) => {
      const button = form.querySelector<HTMLElement>('[data-payment-button]')
      // Shopify's recipient validation doesn't cover accelerated checkout.
      if (button) button.hidden = active
    })
    this.applyCatalogSwatches()
    window.Shopify?.PaymentButton?.init?.()
    this.classList.add('is-ready')
  }

  disconnectedCallback(): void {
    this.abort?.abort()
    this.request?.abort()
    this.abort = null
    this.classList.remove('is-ready')
  }

  private idInput(): HTMLInputElement | null {
    return this.form?.querySelector('input[data-variant-id]') ?? null
  }

  private selectedOptions(): Array<{ name: string; value: string }> {
    return Array.from(
      this.querySelectorAll<HTMLElement>(OPTION_GROUP),
      (group) => ({
        name: group.dataset.optionName ?? '',
        value:
          group.querySelector<HTMLInputElement>('input:checked')?.value ?? '',
      })
    ).filter((option) => option.name !== '' && option.value !== '')
  }

  private optionValueIds(): string[] {
    return Array.from(
      this.querySelectorAll<HTMLInputElement>(
        '[data-option-picker] input:checked'
      ),
      (input) => input.dataset.optionValueId ?? ''
    ).filter((id) => id !== '')
  }

  // The radio that changed is replaced too; find it again by what it selects.
  private focusKey(): string {
    const active = document.activeElement
    if (!(active instanceof HTMLInputElement) || !this.contains(active)) {
      return ''
    }
    if (active.dataset.optionValueId) {
      return `[data-option-value-id="${CSS.escape(active.dataset.optionValueId)}"]`
    }
    return active.name === 'selling_plan'
      ? `input[name="selling_plan"][value="${CSS.escape(active.value)}"]`
      : ''
  }

  private sellingPlanId(): string {
    const checked = this.form?.querySelector<HTMLInputElement>(
      'input[name="selling_plan"]:checked'
    )
    return checked?.value ?? ''
  }

  private onChange(event: Event): void {
    const target = event.target
    if (!(target instanceof HTMLInputElement)) return
    if (
      target.closest('[data-option-picker]') ||
      target.name === 'selling_plan'
    ) {
      void this.refresh()
    }
  }

  private onClick(event: Event): void {
    if (!(event.target instanceof Element)) return
    if (this.onPickupClick(event.target)) return
    const button = event.target.closest<HTMLElement>('[data-quantity-step]')
    const input = this.form?.querySelector<HTMLInputElement>(
      'input[name="quantity"]'
    )
    if (!button || !input) return
    if (Number(button.dataset.quantityStep) > 0) input.stepUp()
    else input.stepDown()
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }

  private onPickupClick(target: Element): boolean {
    const dialog = this.querySelector('[data-pickup-dialog]')
    if (!(dialog instanceof HTMLDialogElement)) return false
    if (target.closest('[data-pickup-open]')) {
      dialog.showModal()
      return true
    }
    // A click on the dialog itself (not its content) is the backdrop.
    if (target.closest('[data-pickup-close]') || target === dialog) {
      dialog.close()
      return true
    }
    return false
  }

  private updateButton(): void {
    const button =
      this.form?.querySelector<HTMLButtonElement>('[data-add-button]')
    const label = button?.querySelector('[data-add-label]')
    if (!button || !label) return
    const variant = this.variant
    button.disabled = !variant?.available
    // aria-disabled, not disabled: disabling the focused button drops focus.
    // A stale form stays pressable: submitting retries the option refresh.
    const pending = this.busy || this.loading
    button.setAttribute('aria-disabled', String(pending || button.disabled))
    button.setAttribute('aria-busy', String(pending))
    // Quick shop without preselection: "Choose a size" until a variant resolves.
    if (!variant && button.hasAttribute('data-awaiting-choice')) return
    label.textContent = this.busy
      ? t('adding', 'Adding...')
      : !variant
        ? t('unavailable', 'Unavailable')
        : variant.available
          ? t('add_to_cart', 'Add to cart')
          : t('sold_out', 'Sold out')
    this.updateButtonPrice(button)
  }

  // The price region is re-rendered by the server (selling plan prices
  // included) before this runs, so the button copies it; hidden price blocks
  // fall back to the variant's price.
  private updateButtonPrice(button: HTMLButtonElement): void {
    const price = button.querySelector<HTMLElement>('[data-add-price]')
    const amount = price?.querySelector('[data-add-price-amount]')
    if (!price || !amount) return
    const variant = this.variant
    price.hidden = !variant
    if (!variant) return
    const shown = this.form
      ?.querySelector(
        '[data-product-region="price"] .product-form__price-current'
      )
      ?.textContent?.trim()
    amount.textContent = shown || formatMoney(variant.price)
  }

  private fetchSection(url: string, sectionId: string): Promise<Document> {
    const cached = this.cache.get(url)
    if (cached) return cached
    // Cached requests outlive the change that started them, so they don't
    // share its signal.
    const pending = fetchSectionDocument(
      url,
      sectionId,
      new AbortController().signal
    )
    void pending.catch(() => this.cache.delete(url))
    this.cache.set(url, pending)
    return pending
  }

  private async refresh(): Promise<void> {
    const { sectionId, productUrl, formId } = this.dataset
    const form = this.form
    const data = this.data
    if (!sectionId || !productUrl || !formId || !form || !data) return

    const url = regionUrl(productUrl, {
      optionValueIds: this.optionValueIds(),
      sellingPlanId: this.sellingPlanId(),
    })
    this.request?.abort()
    const request = new AbortController()
    this.request = request
    // The id input still holds the previous variant until Shopify answers.
    this.loading = true
    this.setError('')
    this.updateButton()

    try {
      const doc = await this.fetchSection(url, sectionId)
      // A form rendered through another section (data-section-id) has its id.
      const next =
        doc.getElementById(formId) ??
        doc.querySelector('form[data-product-form]')
      if (request.signal.aborted || !next) return
      this.stale = false
      const focused = this.focusKey()
      swapRegions(form, next)
      // Pending swatches are visibility: hidden, which can't take focus.
      this.applyCatalogSwatches()
      if (focused) form.querySelector<HTMLElement>(focused)?.focus()

      this.variant = readSelectedVariant(form)
      if (this.variant) {
        form
          .querySelector('[data-add-button]')
          ?.removeAttribute('data-awaiting-choice')
      }
      const idInput = this.idInput()
      if (idInput) {
        idInput.value = this.variant ? String(this.variant.id) : ''
        // Shop Pay installments watches this input for the selected variant.
        idInput.dispatchEvent(new Event('change', { bubbles: true }))
      }
      emitProductSelect(this, {
        product: { id: data.id, title: data.title, handle: data.handle },
        selectedOptions: this.selectedOptions(),
        variant: this.variant,
        origin: 'theme',
      })
    } catch (error) {
      if (request.signal.aborted) return
      this.stale = true
      this.setError(t('option_error', "Couldn't load this option. Try again."))
      console.error(`${themeConfig.themeName} Product form refresh:`, error)
    } finally {
      if (this.request === request) {
        this.loading = false
        this.updateButton()
      }
    }
  }

  private setError(message: string): void {
    const node = this.form?.querySelector('[data-form-error]')
    if (node) node.textContent = message
  }

  private onSubmit(event: SubmitEvent): void {
    event.preventDefault()
    const form = this.form
    const variant = this.variant
    if (!form || !variant?.available || this.busy || this.loading) return
    if (this.stale) {
      void this.refresh()
      return
    }
    this.setError('')
    if (this.recipient && !this.recipient.validate()) return

    const fields = new FormData(form)
    const properties: Record<string, string> = {}
    fields.forEach((value, key) => {
      const match = /^properties\[(.+)\]$/.exec(key)
      if (match?.[1] && typeof value === 'string' && value !== '') {
        properties[match[1]] = value
      }
    })
    const quantity = Number(fields.get('quantity')) || 1
    const sellingPlan = Number(fields.get('selling_plan')) || undefined

    this.busy = true
    this.updateButton()
    void addToCart(variant.id, quantity, properties, { sellingPlan })
      .then(() => this.recipient?.reset())
      .catch((error: unknown) => this.onAddError(error))
      .finally(() => {
        this.busy = false
        this.updateButton()
      })
  }

  private onAddError(error: unknown): void {
    if (error instanceof CartApiError) {
      if (this.recipient?.showServerErrors(error.fieldErrors)) {
        this.setError(
          getLocaleString('products.gift_card_recipient.error', {
            fallback: 'Check the gift details and try again.',
          })
        )
        return
      }
      if (error.status === 422) {
        this.setError(error.shopifyMessage)
        return
      }
    }
    console.error(`${themeConfig.themeName} Unable to add to cart:`, error)
    this.setError(t('error', "Couldn't add to cart. Try again."))
  }

  // Options listed in Theme settings > Swatches get swatches even when the
  // product has no Shopify swatch data.
  // The option picker renders catalog swatches as hidden, uncolored swatches
  // (PENDING); every one must be revealed here, as a swatch or a text pill.
  private applyCatalogSwatches(): void {
    this.querySelectorAll<HTMLElement>(OPTION_GROUP).forEach((group) => {
      const configured = isConfiguredSwatchOption(
        group.dataset.optionName ?? ''
      )
      group
        .querySelectorAll<HTMLElement>('[data-option-value]')
        .forEach((l) => {
          const pending = l.classList.contains(PENDING)
          if (!pending && (!configured || l.classList.contains(SWATCH))) return
          l.classList.remove(PENDING)
          const text = l.querySelector('[data-option-text]')
          const swatch = configured
            ? resolveSwatch(undefined, l.dataset.optionValue ?? '')
            : null
          if (!swatch) {
            l.classList.remove(SWATCH)
            text?.classList.remove('visually-hidden')
            return
          }
          if (swatch.image) {
            l.style.backgroundImage = `url(${swatch.image})`
            l.style.backgroundSize = 'cover'
          } else if (swatch.color) {
            l.style.backgroundColor = swatch.color
          }
          l.classList.add(SWATCH)
          text?.classList.add('visually-hidden')
        })
    })
  }
}

export const registerProductForm = (): void => {
  if (customElements.get('tr-product-form')) return
  customElements.define('tr-product-form', ProductForm)
}
