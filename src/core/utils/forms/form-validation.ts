import { z } from 'zod'

export const FORM_ROOT_SELECTOR = 'tr-shopify-form, tr-klaviyo-form'
export const FIELD_SELECTOR = '[data-form-field]'
export const SUBMIT_SELECTOR = '[data-form-submit]'
export const FORM_ERROR_SELECTOR = '[data-form-message="error"]'
export const FORM_SUCCESS_SELECTOR = '[data-form-message="success"]'
export const FORM_MESSAGE_SELECTOR = '[data-form-message]'
export const PENDING_SELECTOR = '[data-form-pending]'
const CONTROL_SELECTOR = '[data-form-control]'
const ERROR_SELECTOR = '[data-form-error]'

export const FormMessagesSchema = z.looseObject({
  invalidConfiguration: z.string().min(1),
  invalidEmail: z.string().min(1),
  invalidUrl: z.string().min(1).optional(),
  redirecting: z.string().min(1),
  required: z.string().min(1),
  submissionError: z.string().min(1),
  submissionSuccess: z.string().min(1),
})

const FieldConfigSchema = z.looseObject({
  name: z.string().regex(/^contact\[[a-z0-9_]+\]$/),
  required: z.enum(['true', 'false']).transform((value) => value === 'true'),
  validation: z.enum([
    'checkbox',
    'email',
    'radio',
    'select',
    'tel',
    'text',
    'textarea',
    'url',
  ]),
})

export type FormMessages = z.infer<typeof FormMessagesSchema>
type FieldConfig = z.infer<typeof FieldConfigSchema>
type FormControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
export type ValidationResult = {
  focusTarget: FormControl | null
  isValid: boolean
}

export const parseFormMessages = (root: HTMLElement): FormMessages | null => {
  const result = FormMessagesSchema.safeParse({
    invalidConfiguration: root.dataset.invalidConfiguration,
    invalidEmail: root.dataset.invalidEmail,
    invalidUrl: root.dataset.invalidUrl,
    redirecting: root.dataset.redirecting,
    required: root.dataset.required,
    submissionError: root.dataset.submissionError,
    submissionSuccess: root.dataset.submissionSuccess,
  })

  return result.success ? result.data : null
}

const isFormControl = (element: Element): element is FormControl =>
  element instanceof HTMLInputElement ||
  element instanceof HTMLSelectElement ||
  element instanceof HTMLTextAreaElement

export const getFieldConfig = (field: HTMLElement): FieldConfig | null => {
  const result = FieldConfigSchema.safeParse({
    name: field.dataset.fieldName,
    required: field.dataset.fieldRequired,
    validation: field.dataset.fieldValidation,
  })

  return result.success ? result.data : null
}

const getControls = (field: HTMLElement): FormControl[] =>
  Array.from(field.querySelectorAll(CONTROL_SELECTOR)).filter(isFormControl)

const getFieldValue = (
  controls: FormControl[],
  validation: FieldConfig['validation']
): string | boolean => {
  if (validation === 'checkbox') {
    const checkbox = controls.find(
      (control): control is HTMLInputElement =>
        control instanceof HTMLInputElement && control.type === 'checkbox'
    )

    return checkbox?.checked ?? false
  }

  if (validation === 'radio') {
    const selected = controls.find(
      (control): control is HTMLInputElement =>
        control instanceof HTMLInputElement &&
        control.type === 'radio' &&
        control.checked
    )

    return selected?.value ?? ''
  }

  return controls[0]?.value.trim() ?? ''
}

const getValueError = (
  value: string | boolean,
  config: FieldConfig,
  messages: FormMessages
): string | null => {
  if (typeof value === 'boolean') {
    return config.required && !value ? messages.required : null
  }

  if (value === '') {
    return config.required ? messages.required : null
  }

  if (config.validation === 'email') {
    const result = z.string().email(messages.invalidEmail).safeParse(value)
    return result.success ? null : (result.error.issues[0]?.message ?? null)
  }

  if (config.validation === 'url') {
    const result = z
      .string()
      .url(messages.invalidUrl ?? messages.invalidConfiguration)
      .safeParse(value)
    return result.success ? null : (result.error.issues[0]?.message ?? null)
  }

  return null
}

const usesSharedErrorPlacement = (field: HTMLElement): boolean => {
  const root = field.closest(FORM_ROOT_SELECTOR)
  return (
    root instanceof HTMLElement && root.dataset.formErrorPlacement === 'shared'
  )
}

const getErrorElement = (field: HTMLElement): HTMLElement | null => {
  const root = field.closest(FORM_ROOT_SELECTOR)
  const element =
    usesSharedErrorPlacement(field) && root
      ? root.querySelector(FORM_ERROR_SELECTOR)
      : field.querySelector(ERROR_SELECTOR)

  return element instanceof HTMLElement ? element : null
}

const setFieldError = (
  field: HTMLElement,
  message: string,
  shouldSetMessage = true
): void => {
  const error = getErrorElement(field)
  const controls = getControls(field)

  if (error && shouldSetMessage) {
    error.textContent = message
  }

  for (const control of controls) {
    control.setAttribute('aria-invalid', 'true')
    if (shouldSetMessage && usesSharedErrorPlacement(field) && error?.id) {
      control.setAttribute('aria-describedby', error.id)
    }
  }
}

export const clearFieldError = (
  field: HTMLElement,
  shouldClearMessage = true
): void => {
  const error = getErrorElement(field)

  if (error && shouldClearMessage) {
    error.textContent = ''
  }

  for (const control of getControls(field)) {
    control.removeAttribute('aria-invalid')
    if (usesSharedErrorPlacement(field)) {
      control.removeAttribute('aria-describedby')
    }
  }
}

export const setRootMessage = (
  root: HTMLElement,
  selector: string,
  message: string
): void => {
  const element = root.querySelector(selector)
  if (element instanceof HTMLElement) {
    element.textContent = message
  }
}

export const validateForm = (
  root: HTMLElement,
  form: HTMLFormElement,
  messages: FormMessages
): ValidationResult => {
  const sharedPlacement = root.dataset.formErrorPlacement === 'shared'
  setRootMessage(root, FORM_ERROR_SELECTOR, '')

  const fields = Array.from(form.querySelectorAll(FIELD_SELECTOR)).filter(
    (field): field is HTMLElement => field instanceof HTMLElement
  )
  const names = new Set<string>()
  let firstInvalidField: HTMLElement | null = null
  let emailFieldCount = 0

  for (const field of fields) {
    clearFieldError(field, !sharedPlacement)
    const config = getFieldConfig(field)
    const shouldSetMessage = !sharedPlacement || firstInvalidField === null

    if (!config || names.has(config.name)) {
      setFieldError(field, messages.invalidConfiguration, shouldSetMessage)
      firstInvalidField ??= field
      continue
    }

    names.add(config.name)
    if (config.name === 'contact[email]') {
      emailFieldCount += 1
    }

    const error = getValueError(
      getFieldValue(getControls(field), config.validation),
      config,
      messages
    )

    if (error) {
      setFieldError(field, error, shouldSetMessage)
      firstInvalidField ??= field
    }
  }

  const hasSubmit = form.querySelector(SUBMIT_SELECTOR) !== null
  if (emailFieldCount !== 1 || !hasSubmit) {
    setRootMessage(root, FORM_ERROR_SELECTOR, messages.invalidConfiguration)
    const field = firstInvalidField ?? fields[0]
    return {
      focusTarget: field ? (getControls(field)[0] ?? null) : null,
      isValid: false,
    }
  }

  if (firstInvalidField) {
    return {
      focusTarget: getControls(firstInvalidField)[0] ?? null,
      isValid: false,
    }
  }

  setRootMessage(root, FORM_ERROR_SELECTOR, '')
  return { focusTarget: null, isValid: true }
}

export const setSubmittingState = (
  root: HTMLElement,
  form: HTMLFormElement,
  isSubmitting: boolean,
  pendingMessage: string
): void => {
  root.toggleAttribute('data-submitting', isSubmitting)

  if (isSubmitting) {
    form.setAttribute('aria-busy', 'true')
  } else {
    form.removeAttribute('aria-busy')
  }

  setRootMessage(root, PENDING_SELECTOR, isSubmitting ? pendingMessage : '')

  for (const submit of form.querySelectorAll(SUBMIT_SELECTOR)) {
    if (isSubmitting) {
      submit.setAttribute('aria-disabled', 'true')
    } else {
      submit.removeAttribute('aria-disabled')
    }
  }
}
