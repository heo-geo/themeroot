import { afterEach, describe, expect, it, vi } from 'vitest'
import { freezeBody, isBodyFrozen, unfreezeBody } from './index'

const root = document.documentElement

const setScrollbarWidth = (width: number): void => {
  vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1440)
  vi.spyOn(root, 'clientWidth', 'get').mockReturnValue(1440 - width)
}

afterEach(() => {
  while (isBodyFrozen()) unfreezeBody()
  vi.restoreAllMocks()
})

describe('freezeBody', () => {
  it('locks scroll and pads by the scrollbar width', () => {
    setScrollbarWidth(15)
    freezeBody()
    expect(root.classList.contains('o-scroll-lock')).toBe(true)
    expect(root.style.getPropertyValue('--scroll-lock-gap')).toBe('15px')
  })

  it('pads nothing with overlay scrollbars', () => {
    setScrollbarWidth(0)
    freezeBody()
    expect(root.style.getPropertyValue('--scroll-lock-gap')).toBe('0px')
  })

  it('keeps the lock until the last overlay unfreezes', () => {
    setScrollbarWidth(15)
    freezeBody()
    freezeBody()
    unfreezeBody()
    expect(root.classList.contains('o-scroll-lock')).toBe(true)
    unfreezeBody()
    expect(root.classList.contains('o-scroll-lock')).toBe(false)
    expect(root.style.getPropertyValue('--scroll-lock-gap')).toBe('')
  })
})
