export type RecipientField = 'email' | 'name' | 'message' | 'send_on'

export type RecipientValues = {
  enabled: boolean
  email: string
  name: string
  message: string
  sendOn: string
}

export type RecipientErrorCode = 'required' | 'invalid' | 'too_long' | 'range'

export const RECIPIENT_FIELDS: RecipientField[] = [
  'email',
  'name',
  'message',
  'send_on',
]

// Shopify's limits for gift card recipients (shopify.dev gift card tutorial).
export const NAME_MAX_LENGTH = 255
export const MESSAGE_MAX_LENGTH = 200
const SEND_ON_MAX_DAYS = 90

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const isRecipientField = (key: string): key is RecipientField =>
  RECIPIENT_FIELDS.some((field) => field === key)

const toIsoDate = (date: Date): string => {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export const sendOnBounds = (now: Date): { min: string; max: string } => {
  const max = new Date(now)
  max.setDate(max.getDate() + SEND_ON_MAX_DAYS)
  return { min: toIsoDate(now), max: toIsoDate(max) }
}

export const validateRecipient = (
  values: RecipientValues,
  now: Date
): Partial<Record<RecipientField, RecipientErrorCode>> => {
  if (!values.enabled) return {}
  const errors: Partial<Record<RecipientField, RecipientErrorCode>> = {}
  const email = values.email.trim()
  if (email === '') errors.email = 'required'
  else if (!EMAIL_PATTERN.test(email)) errors.email = 'invalid'
  if (values.name.trim().length > NAME_MAX_LENGTH) errors.name = 'too_long'
  if (values.message.length > MESSAGE_MAX_LENGTH) errors.message = 'too_long'
  if (values.sendOn !== '') {
    const { min, max } = sendOnBounds(now)
    if (values.sendOn < min || values.sendOn > max) errors.send_on = 'range'
  }
  return errors
}
