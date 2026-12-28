import {
  endInstant,
  isTimeZone,
  parseOffset,
  parseWallTime,
  remainingParts,
  type CountdownParts,
  type CountdownZone,
} from '../../features/countdown/time'
import { getLocaleString } from '../../utils/locale/getLocaleString'

const resolveZone = (zone: string, storeOffset: string): CountdownZone => {
  if (zone === 'local') return { kind: 'local' }
  if (zone === 'store') {
    return { kind: 'offset', minutes: parseOffset(storeOffset) ?? 0 }
  }
  return isTimeZone(zone) ? { kind: 'iana', name: zone } : { kind: 'local' }
}

const pad = (value: number): string => String(value).padStart(2, '0')

// Counts down to the block's end date. Values change every second, so they
// stay aria-hidden; screen readers get the end date once instead.
class Countdown extends HTMLElement {
  private timer: number | undefined
  private abort: AbortController | null = null
  private end = 0

  connectedCallback(): void {
    const wall = parseWallTime(
      this.dataset.endDate ?? '',
      this.dataset.endTime ?? ''
    )
    if (!wall) {
      this.showInvalid()
      return
    }
    this.end = endInstant(
      wall,
      resolveZone(this.dataset.zone ?? 'store', this.dataset.storeOffset ?? '')
    )
    this.describeEnd()

    this.abort = new AbortController()
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.visibilityState === 'visible') this.tick()
      },
      { signal: this.abort.signal }
    )
    this.tick()
    this.setAttribute('data-ready', '')
  }

  disconnectedCallback(): void {
    window.clearTimeout(this.timer)
    this.timer = undefined
    this.abort?.abort()
    this.abort = null
  }

  private tick(): void {
    window.clearTimeout(this.timer)
    const left = this.end - Date.now()
    if (left <= 0) {
      this.render(remainingParts(0, this.show()))
      this.finish()
      return
    }
    this.render(remainingParts(left, this.show()))
    // Lands just after the next whole second, so digits change on time.
    this.timer = window.setTimeout(() => this.tick(), (left % 1000) + 20)
  }

  private show(): { days: boolean; seconds: boolean } {
    return {
      days: this.dataset.showDays === 'true',
      seconds: this.dataset.showSeconds === 'true',
    }
  }

  private render(parts: CountdownParts): void {
    this.querySelectorAll<HTMLElement>('[data-countdown-value]').forEach(
      (node) => {
        const unit = node.dataset.countdownValue
        const value =
          unit === 'days' ||
          unit === 'hours' ||
          unit === 'minutes' ||
          unit === 'seconds'
            ? pad(parts[unit])
            : '00'
        if (node.textContent !== value) node.textContent = value
      }
    )
  }

  private finish(): void {
    const message = this.querySelector<HTMLElement>('[data-countdown-message]')
    if (this.dataset.onEnd === 'message' && message) {
      message.hidden = false
      this.toggleUnits(false)
      return
    }
    // Only rendered in the Theme Editor, where a hidden block can't be selected.
    const note = this.querySelector<HTMLElement>('[data-countdown-hidden-note]')
    if (note) {
      note.hidden = false
      return
    }
    this.hidden = true
  }

  private showInvalid(): void {
    const notice = this.querySelector<HTMLElement>('[data-countdown-invalid]')
    if (notice) {
      notice.hidden = false
      this.toggleUnits(false)
      return
    }
    this.hidden = true
  }

  private toggleUnits(visible: boolean): void {
    const units = this.querySelector<HTMLElement>('[data-countdown-units]')
    if (units) units.hidden = !visible
  }

  private describeEnd(): void {
    const target = this.querySelector<HTMLElement>('[data-countdown-ends]')
    if (!target) return
    const zone = this.dataset.zone
    const date = new Intl.DateTimeFormat(document.documentElement.lang || [], {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: zone && zone !== 'store' && zone !== 'local' ? zone : undefined,
    }).format(this.end)
    target.textContent = getLocaleString('general.countdown.ends', {
      replacements: { date, time: '' },
      fallback: `Ends ${date}`,
    }).trim()
  }
}

export const registerCountdown = (): void => {
  if (customElements.get('tr-countdown')) return
  customElements.define('tr-countdown', Countdown)
}
