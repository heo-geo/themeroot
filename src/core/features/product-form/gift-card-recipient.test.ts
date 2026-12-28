import { describe, expect, it } from 'vitest'
import {
  isRecipientField,
  sendOnBounds,
  validateRecipient,
} from './gift-card-recipient'

const now = new Date(2026, 9, 26, 15, 30)

const filled = {
  enabled: true,
  email: ' ana@example.com ',
  name: ' Ana ',
  message: 'Happy birthday!',
  sendOn: '2026-11-01',
}

describe('sendOnBounds', () => {
  it('allows today up to 90 days ahead', () => {
    expect(sendOnBounds(now)).toEqual({ min: '2026-10-26', max: '2027-01-24' })
  })
})

describe('validateRecipient', () => {
  it('skips validation when the form is off', () => {
    expect(
      validateRecipient({ ...filled, enabled: false, email: '' }, now)
    ).toEqual({})
  })

  it('requires a valid email', () => {
    const base = { enabled: true, email: '', name: '', message: '', sendOn: '' }
    expect(validateRecipient(base, now)).toEqual({ email: 'required' })
    expect(validateRecipient({ ...base, email: 'ana@' }, now)).toEqual({
      email: 'invalid',
    })
  })

  it('enforces Shopify length and date limits', () => {
    expect(
      validateRecipient(
        {
          ...filled,
          name: 'a'.repeat(256),
          message: 'a'.repeat(201),
          sendOn: '2027-01-25',
        },
        now
      )
    ).toEqual({ name: 'too_long', message: 'too_long', send_on: 'range' })
    expect(validateRecipient({ ...filled, sendOn: '2026-10-25' }, now)).toEqual(
      { send_on: 'range' }
    )
  })

  it('accepts a complete recipient', () => {
    expect(validateRecipient(filled, now)).toEqual({})
  })
})

describe('isRecipientField', () => {
  it('matches the keys Shopify returns errors under', () => {
    expect(isRecipientField('send_on')).toBe(true)
    expect(isRecipientField('quantity')).toBe(false)
  })
})
