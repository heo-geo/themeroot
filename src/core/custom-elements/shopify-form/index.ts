import { z } from 'zod'
import {
  FIELD_SELECTOR,
  FORM_MESSAGE_SELECTOR,
  type FormMessages,
  clearFieldError,
  parseFormMessages,
  setSubmittingState,
  validateForm,
} from '../../utils/forms/form-validation'

const FORM_SELECTOR = 'form'
const SERVER_STATUS_SELECTOR = '[data-form-server-status]'

const ServerStatusSchema = z.enum(['error', 'success'])

class ShopifyFormError extends Error {
  constructor(
    message: string,
    readonly context: { reason: string }
  ) {
    super(message)
    this.name = 'ShopifyFormError'
  }
}

class ShopifyForm extends HTMLElement {
  private announcementFrame: number | null = null
  private form: HTMLFormElement | null = null
  private isSubmitting = false
  private messages: FormMessages | null = null

  connectedCallback(): void {
    const form = this.querySelector(FORM_SELECTOR)
    const messages = parseFormMessages(this)

    if (!(form instanceof HTMLFormElement) || !messages) {
      return
    }

    this.form = form
    this.messages = messages
    form.noValidate = true
    form.addEventListener('submit', this.handleSubmit, true)
    form.addEventListener('input', this.handleFieldChange)
    form.addEventListener('change', this.handleFieldChange)
    window.addEventListener('pageshow', this.handlePageShow)
    this.announceServerMessage()
    this.protectWithCaptcha(form)
  }

  disconnectedCallback(): void {
    this.form?.removeEventListener('submit', this.handleSubmit, true)
    this.form?.removeEventListener('input', this.handleFieldChange)
    this.form?.removeEventListener('change', this.handleFieldChange)
    window.removeEventListener('pageshow', this.handlePageShow)
    if (this.announcementFrame !== null) {
      window.cancelAnimationFrame(this.announcementFrame)
    }
    this.announcementFrame = null
    this.form = null
  }

  private readonly handlePageShow = (event: PageTransitionEvent): void => {
    if (event.persisted) {
      this.setSubmitting(false)
    }
  }

  private readonly handleFieldChange = (event: Event): void => {
    if (!(event.target instanceof Element)) {
      return
    }

    const field = event.target.closest(FIELD_SELECTOR)
    if (field instanceof HTMLElement) {
      clearFieldError(field)
    }
  }

  private readonly handleSubmit = (event: SubmitEvent): void => {
    if (this.isSubmitting) {
      event.preventDefault()
      event.stopImmediatePropagation()
      return
    }

    if (!this.form || !this.messages) {
      event.preventDefault()
      return
    }

    const result = validateForm(this, this.form, this.messages)
    if (result.isValid) {
      this.setSubmitting(true)
      return
    }

    event.preventDefault()
    event.stopImmediatePropagation()
    result.focusTarget?.focus()
  }

  private announceServerMessage(): void {
    const container = this.querySelector(SERVER_STATUS_SELECTOR)
    const status = ServerStatusSchema.safeParse(
      container instanceof HTMLElement
        ? container.dataset.formServerStatus
        : undefined
    )
    if (
      !(container instanceof HTMLElement) ||
      !container.matches(FORM_MESSAGE_SELECTOR) ||
      !status.success ||
      !this.messages
    ) {
      return
    }

    const message =
      status.data === 'error'
        ? this.messages.submissionError
        : this.messages.submissionSuccess

    container.textContent = ''
    this.announcementFrame = window.requestAnimationFrame(() => {
      this.announcementFrame = null
      if (this.isConnected) {
        container.textContent = message
      }
    })
  }

  private protectWithCaptcha(form: HTMLFormElement): void {
    const protect = window.Shopify?.captcha?.protect
    if (!protect) {
      return
    }

    try {
      protect(form)
    } catch (err) {
      console.error(
        new ShopifyFormError('Shopify CAPTCHA setup failed', {
          reason: err instanceof Error ? err.message : 'unknown',
        })
      )
    }
  }

  private setSubmitting(isSubmitting: boolean): void {
    this.isSubmitting = isSubmitting
    if (this.form) {
      setSubmittingState(
        this,
        this.form,
        isSubmitting,
        this.messages?.redirecting ?? ''
      )
    } else {
      this.toggleAttribute('data-submitting', isSubmitting)
    }
  }
}

export const registerShopifyForm = (): void => {
  if (!customElements.get('tr-shopify-form')) {
    customElements.define('tr-shopify-form', ShopifyForm)
  }
}
