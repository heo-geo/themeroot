export type WallTime = {
  year: number
  month: number
  day: number
  hour: number
  minute: number
}

export type CountdownParts = {
  days: number
  hours: number
  minutes: number
  seconds: number
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

// Settings are free text: `2026-12-31` and `23:59` (time optional).
export const parseWallTime = (date: string, time: string): WallTime | null => {
  const dateMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(date.trim())
  const timeMatch = /^(\d{1,2}):(\d{2})$/.exec(time.trim() || '00:00')
  if (!dateMatch || !timeMatch) return null
  const [year, month, day] = dateMatch.slice(1).map(Number)
  const [hour, minute] = timeMatch.slice(1).map(Number)
  if (
    year === undefined ||
    month === undefined ||
    day === undefined ||
    hour === undefined ||
    minute === undefined ||
    hour > 23 ||
    minute > 59
  ) {
    return null
  }
  // Date.UTC rolls 2026-02-30 over to March; reject it instead.
  const check = new Date(Date.UTC(year, month - 1, day))
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return null
  }
  return { year, month, day, hour, minute }
}

// Liquid's `'now' | date: '%z'` gives the store's offset as `+0530`.
export const parseOffset = (offset: string): number | null => {
  const match = /^([+-])(\d{2}):?(\d{2})$/.exec(offset.trim())
  if (!match) return null
  const sign = match[1] === '-' ? -1 : 1
  return sign * (Number(match[2]) * 60 + Number(match[3]))
}

const wallAsUtc = (wall: WallTime): number =>
  Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute)

// Minutes the zone is ahead of UTC at the given instant.
export const zoneOffset = (instant: number, timeZone: string): number => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).formatToParts(instant)
  const part = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((p) => p.type === type)?.value ?? 0)
  const asUtc = Date.UTC(
    part('year'),
    part('month') - 1,
    part('day'),
    part('hour'),
    part('minute')
  )
  return Math.round((asUtc - Math.floor(instant / MINUTE) * MINUTE) / MINUTE)
}

export type CountdownZone =
  | { kind: 'local' }
  | { kind: 'offset'; minutes: number }
  | { kind: 'iana'; name: string }

export const endInstant = (wall: WallTime, zone: CountdownZone): number => {
  if (zone.kind === 'local') {
    return new Date(
      wall.year,
      wall.month - 1,
      wall.day,
      wall.hour,
      wall.minute
    ).getTime()
  }
  const guess = wallAsUtc(wall)
  if (zone.kind === 'offset') return guess - zone.minutes * MINUTE
  // A second pass settles end times close to a daylight-saving change.
  const first = guess - zoneOffset(guess, zone.name) * MINUTE
  return guess - zoneOffset(first, zone.name) * MINUTE
}

export const isTimeZone = (name: string): boolean => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: name })
    return true
  } catch {
    return false
  }
}

// Hidden units fold into the next one up (no days → 50 hours). Without
// seconds the minutes round up, so the timer never reads 0 while running.
export const remainingParts = (
  ms: number,
  show: { days: boolean; seconds: boolean }
): CountdownParts => {
  const left = Math.max(0, ms)
  const total = show.seconds
    ? Math.floor(left / 1000) * 1000
    : Math.ceil(left / MINUTE) * MINUTE
  const days = show.days ? Math.floor(total / DAY) : 0
  const afterDays = total - days * DAY
  const hours = Math.floor(afterDays / HOUR)
  const afterHours = afterDays - hours * HOUR
  const minutes = Math.floor(afterHours / MINUTE)
  const seconds = Math.floor((afterHours - minutes * MINUTE) / 1000)
  return { days, hours, minutes, seconds }
}
