import { getLocaleString } from '../../utils/locale/getLocaleString'
import type { CartFieldErrors } from '../../cart/api/types'
import {
  MESSAGE_MAX_LENGTH,
  RECIPIENT_FIELDS,
  isRecipientField,
  validateRecipient,
} from './gift-card-recipient'
import type { RecipientErrorCode, RecipientField } from './gift-card-recipient'

export type RecipientController = {
  isActive: () => boolean
  validate: () => boolean
  showServerErrors: (errors: CartFieldErrors) => boolean
  reset: () => void
}

const FALLBACKS: Record<string, string> = {
  email_required: "Enter the recipient's email",
  email_invalid: 'Enter a valid email address',
  name_too_long: 'Use 255 characters or fewer',
  message_too_long: 'Use 200 characters or fewer',
  send_on_range: 'Pick a date from today to 90 days ahead',
}

const errorMessage = (field: RecipientField, code: RecipientErrorCode) => {
  const key = `${field}_${code}`
  return getLocaleString(`products.gift_card_recipient.${key}`, {
    fallback: FALLBACKS[key] ?? code,
  })
}

const isField = (
  el: EventTarget | null
): el is HTMLInputElement | HTMLTextAreaElement =>
  el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement

export const initRecipient = (
  form: HTMLFormElement,
  signal: AbortSignal,
  onToggle: (active: boolean) => void
): RecipientController | null => {
  const root = form.querySelector('[data-recipient]')
  const toggle = form.querySelector('[data-recipient-toggle]')
  if (!root || !(toggle instanceof HTMLInputElement)) return null

  const offset = root.querySelector('[data-recipient-offset]')
  const count = root.querySelector('[data-recipient-count]')
  const field = (name: RecipientField) => {
    const el = root.querySelector(`[data-recipient-field="${name}"]`)
    return isField(el) ? el : null
  }
  const errorNode = (name: RecipientField) =>
    root.querySelector<HTMLElement>(`[data-recipient-error="${name}"]`)

  const setError = (name: RecipientField, message: string) => {
    const input = field(name)
    const node = errorNode(name)
    if (!input || !node) return
    node.textContent = message
    node.hidden = message === ''
    const ids = (input.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .filter((id) => id !== '' && id !== node.id)
    if (message) {
      input.setAttribute('aria-invalid', 'true')
      ids.unshift(node.id)
    } else {
      input.removeAttribute('aria-invalid')
    }
    if (ids.length > 0) input.setAttribute('aria-describedby', ids.join(' '))
    else input.removeAttribute('aria-describedby')
  }

  const clearErrors = () => RECIPIENT_FIELDS.forEach((n) => setError(n, ''))

  const focusFirst = (names: RecipientField[]) => {
    const first = RECIPIENT_FIELDS.find((n) => names.includes(n))
    if (first) field(first)?.focus()
  }

  const updateCount = () => {
    const length = field('message')?.value.length ?? 0
    const left = MESSAGE_MAX_LENGTH - length
    if (count) {
      count.textContent = getLocaleString(
        'products.gift_card_recipient.characters_left',
        {
          fallback: `${left} characters left`,
          replacements: { count: String(left) },
        }
      )
    }
  }

  // Disabled fields aren't posted, so an unticked box sends no recipient.
  const sync = () => {
    const active = toggle.checked
    RECIPIENT_FIELDS.forEach((name) => {
      const input = field(name)
      if (input) input.disabled = !active
    })
    if (offset instanceof HTMLInputElement) {
      offset.disabled = !active
      offset.value = String(new Date().getTimezoneOffset())
    }
    if (!active) clearErrors()
    onToggle(active)
  }

  toggle.addEventListener('change', sync, { signal })
  root.addEventListener(
    'input',
    (event) => {
      const target = event.target
      if (!isField(target)) return
      const name = target.dataset.recipientField ?? ''
      if (isRecipientField(name)) setError(name, '')
      if (name === 'message') updateCount()
    },
    { signal }
  )
  sync()

  return {
    isActive: () => toggle.checked,
    validate: () => {
      const codes = validateRecipient(
        {
          enabled: toggle.checked,
          email: field('email')?.value ?? '',
          name: field('name')?.value ?? '',
          message: field('message')?.value ?? '',
          sendOn: field('send_on')?.value ?? '',
        },
        new Date()
      )
      clearErrors()
      const invalid = RECIPIENT_FIELDS.filter((name) => codes[name])
      invalid.forEach((name) => {
        const code = codes[name]
        if (code) setError(name, errorMessage(name, code))
      })
      focusFirst(invalid)
      return invalid.length === 0
    },
    showServerErrors: (errors) => {
      const invalid = Object.keys(errors).filter(isRecipientField)
      invalid.forEach((name) => setError(name, (errors[name] ?? []).join(', ')))
      focusFirst(invalid)
      return invalid.length > 0
    },
    reset: () => {
      RECIPIENT_FIELDS.forEach((name) => {
        const input = field(name)
        if (input) input.value = ''
      })
      toggle.checked = false
      updateCount()
      sync()
    },
  }
}
