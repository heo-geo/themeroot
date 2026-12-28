import { z } from 'zod'
import {
  FIELD_SELECTOR,
  FORM_ERROR_SELECTOR,
  FORM_SUCCESS_SELECTOR,
  type FormMessages,
  clearFieldError,
  parseFormMessages,
  setRootMessage,
  setSubmittingState,
  validateForm,
} from '../../utils/forms/form-validation'

const KLAVIYO_ENDPOINT = 'https://a.klaviyo.com/client/subscriptions'
const KLAVIYO_REVISION = '2026-10-15'

const KlaviyoConfigSchema = z.looseObject({
  companyId: z.string().min(1),
  listId: z.string().min(1),
  source: z.string().min(1),
})

type KlaviyoConfig = z.infer<typeof KlaviyoConfigSchema>

class KlaviyoFormError extends Error {
  constructor(
    message: string,
    readonly context: { reason: string; status?: number }
  ) {
    super(message)
    this.name = 'KlaviyoFormError'
  }
}

const subscribe = async (
  email: string,
  config: KlaviyoConfig
): Promise<void> => {
  const url = new URL(KLAVIYO_ENDPOINT)
  url.searchParams.set('company_id', config.companyId)

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      revision: KLAVIYO_REVISION,
      'content-type': 'application/vnd.api+json',
    },
    body: JSON.stringify({
      data: {
        type: 'subscription',
        attributes: {
          custom_source: config.source,
          profile: {
            data: {
              type: 'profile',
              attributes: {
                email,
                subscriptions: {
                  email: { marketing: { consent: 'SUBSCRIBED' } },
                },
              },
            },
          },
        },
        relationships: {
          list: { data: { type: 'list', id: config.listId } },
        },
      },
    }),
  })

  // Success is an empty 202: never parse the body.
  if (!response.ok) {
    throw new KlaviyoFormError('Klaviyo subscription failed', {
      reason: response.statusText || 'request rejected',
      status: response.status,
    })
  }
}

class KlaviyoForm extends HTMLElement {
  private config: KlaviyoConfig | null = null
  private form: HTMLFormElement | null = null
  private isSubmitting = false
  private messages: FormMessages | null = null

  connectedCallback(): void {
    const form = this.querySelector('form')
    const messages = parseFormMessages(this)
    const config = KlaviyoConfigSchema.safeParse({
      companyId: this.dataset.companyId,
      listId: this.dataset.listId,
      source: this.dataset.source,
    })

    if (!(form instanceof HTMLFormElement) || !messages || !config.success) {
      return
    }

    this.form = form
    this.messages = messages
    this.config = config.data
    form.noValidate = true
    form.addEventListener('submit', this.handleSubmit)
    form.addEventListener('input', this.handleFieldChange)
    form.addEventListener('change', this.handleFieldChange)
  }

  disconnectedCallback(): void {
    this.form?.removeEventListener('submit', this.handleSubmit)
    this.form?.removeEventListener('input', this.handleFieldChange)
    this.form?.removeEventListener('change', this.handleFieldChange)
    this.form = null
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
    event.preventDefault()
    if (this.isSubmitting || !this.form || !this.messages || !this.config) {
      return
    }

    setRootMessage(this, FORM_SUCCESS_SELECTOR, '')
    const result = validateForm(this, this.form, this.messages)
    if (!result.isValid) {
      result.focusTarget?.focus()
      return
    }

    const email = new FormData(this.form).get('contact[email]')
    if (typeof email !== 'string') {
      return
    }

    void this.submit(email.trim(), this.form, this.messages, this.config)
  }

  private async submit(
    email: string,
    form: HTMLFormElement,
    messages: FormMessages,
    config: KlaviyoConfig
  ): Promise<void> {
    this.setSubmitting(form, messages, true)

    try {
      await subscribe(email, config)
      form.reset()
      setRootMessage(this, FORM_SUCCESS_SELECTOR, messages.submissionSuccess)
    } catch (err) {
      console.error(
        err instanceof KlaviyoFormError
          ? err
          : new KlaviyoFormError('Klaviyo request failed', {
              reason: err instanceof Error ? err.message : 'unknown',
            })
      )
      setRootMessage(this, FORM_ERROR_SELECTOR, messages.submissionError)
    } finally {
      this.setSubmitting(form, messages, false)
    }
  }

  private setSubmitting(
    form: HTMLFormElement,
    messages: FormMessages,
    isSubmitting: boolean
  ): void {
    this.isSubmitting = isSubmitting
    setSubmittingState(this, form, isSubmitting, messages.redirecting)
  }
}

export const registerKlaviyoForm = (): void => {
  if (!customElements.get('tr-klaviyo-form')) {
    customElements.define('tr-klaviyo-form', KlaviyoForm)
  }
}
