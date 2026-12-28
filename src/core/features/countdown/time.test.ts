import { describe, expect, it } from 'vitest'
import {
  endInstant,
  isTimeZone,
  parseOffset,
  parseWallTime,
  remainingParts,
  zoneOffset,
} from './time'

describe('parseWallTime', () => {
  it('reads a date and time', () => {
    expect(parseWallTime('2026-12-31', '23:59')).toEqual({
      year: 2026,
      month: 12,
      day: 31,
      hour: 23,
      minute: 59,
    })
  })

  it('defaults a blank time to midnight', () => {
    expect(parseWallTime(' 2026-1-5 ', '')?.hour).toBe(0)
  })

  it('rejects impossible or malformed values', () => {
    expect(parseWallTime('2026-02-30', '10:00')).toBeNull()
    expect(parseWallTime('31/12/2026', '10:00')).toBeNull()
    expect(parseWallTime('2026-12-31', '24:00')).toBeNull()
    expect(parseWallTime('2026-12-31', '9pm')).toBeNull()
  })
})

describe('parseOffset', () => {
  it('reads Liquid %z offsets', () => {
    expect(parseOffset('+0530')).toBe(330)
    expect(parseOffset('-0400')).toBe(-240)
    expect(parseOffset('+02:00')).toBe(120)
    expect(parseOffset('UTC')).toBeNull()
  })
})

describe('endInstant', () => {
  const wall = { year: 2026, month: 7, day: 1, hour: 12, minute: 0 }

  it('applies a fixed offset', () => {
    expect(endInstant(wall, { kind: 'offset', minutes: 120 })).toBe(
      Date.UTC(2026, 6, 1, 10, 0)
    )
  })

  it('follows daylight saving in a named zone', () => {
    expect(endInstant(wall, { kind: 'iana', name: 'Europe/Kyiv' })).toBe(
      Date.UTC(2026, 6, 1, 9, 0)
    )
    const winter = { ...wall, month: 1 }
    expect(endInstant(winter, { kind: 'iana', name: 'Europe/Kyiv' })).toBe(
      Date.UTC(2026, 0, 1, 10, 0)
    )
  })

  it('handles zones behind UTC and half-hour zones', () => {
    expect(endInstant(wall, { kind: 'iana', name: 'America/New_York' })).toBe(
      Date.UTC(2026, 6, 1, 16, 0)
    )
    expect(endInstant(wall, { kind: 'iana', name: 'Asia/Kolkata' })).toBe(
      Date.UTC(2026, 6, 1, 6, 30)
    )
  })
})

describe('zoneOffset', () => {
  it('returns minutes ahead of UTC', () => {
    expect(zoneOffset(Date.UTC(2026, 0, 1), 'UTC')).toBe(0)
    expect(zoneOffset(Date.UTC(2026, 0, 1), 'Asia/Tokyo')).toBe(540)
  })
})

describe('isTimeZone', () => {
  it('accepts IANA names only', () => {
    expect(isTimeZone('Europe/London')).toBe(true)
    expect(isTimeZone('Mars/Olympus')).toBe(false)
  })
})

describe('remainingParts', () => {
  const ms = ((2 * 24 + 3) * 3600 + 4 * 60 + 5) * 1000 + 500

  it('splits into days, hours, minutes and seconds', () => {
    expect(remainingParts(ms, { days: true, seconds: true })).toEqual({
      days: 2,
      hours: 3,
      minutes: 4,
      seconds: 5,
    })
  })

  it('folds days into hours when days are hidden', () => {
    expect(remainingParts(ms, { days: false, seconds: true }).hours).toBe(51)
  })

  it('rounds minutes up when seconds are hidden', () => {
    expect(remainingParts(30_000, { days: true, seconds: false })).toEqual({
      days: 0,
      hours: 0,
      minutes: 1,
      seconds: 0,
    })
  })

  it('stops at zero', () => {
    expect(remainingParts(-5000, { days: true, seconds: true })).toEqual({
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    })
  })
})
