import { createFocusTrap } from 'focus-trap'
import type { Options, FocusTrap } from 'focus-trap'

export type { FocusTrap }

export const createTrap = (
  element: HTMLElement,
  options?: Options
): FocusTrap => createFocusTrap(element, { ...options })
