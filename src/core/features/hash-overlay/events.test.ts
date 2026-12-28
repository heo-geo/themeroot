import { afterEach, describe, expect, it } from 'vitest'
import {
  findOverlayDialog,
  findOverlayTrigger,
  normalizeOverlayId,
  parseOverlayHash,
} from './events'

describe('normalizeOverlayId', () => {
  it('ignores case, spaces, accents and percent-encoding', () => {
    expect(normalizeOverlayId('Size Guide')).toBe('size-guide')
    expect(normalizeOverlayId('Size%20Guide')).toBe('size-guide')
    expect(normalizeOverlayId('guía_de-tallas')).toBe('guia-de-tallas')
    expect(normalizeOverlayId('gu%C3%ADa')).toBe('guia')
  })

  it('keeps a malformed escape as typed', () => {
    expect(normalizeOverlayId('50%off')).toBe('50-off')
  })
})

describe('parseOverlayHash', () => {
  it('reads the kind and the normalized id', () => {
    expect(parseOverlayHash('#theme-modal-Size%20Guide')).toEqual({
      kind: 'modal',
      id: 'size-guide',
    })
    expect(parseOverlayHash('#theme-drawer-filters')).toEqual({
      kind: 'drawer',
      id: 'filters',
    })
  })

  it('ignores other hashes and an empty id', () => {
    expect(parseOverlayHash('#MainContent')).toBeUndefined()
    expect(parseOverlayHash('#theme-modal-')).toBeUndefined()
  })
})

describe('overlay lookups', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('matches a merchant-typed id to its link', () => {
    document.body.innerHTML =
      '<div data-modal-id="Size Guide"></div>' +
      '<a href="#theme-modal-size-guide">Sizes</a>'

    expect(findOverlayDialog(document, 'modal', 'size-guide')).toBe(
      document.querySelector('[data-modal-id]')
    )
    expect(findOverlayTrigger('modal', 'Size Guide')).toBe(
      document.querySelector('a')
    )
    expect(findOverlayDialog(document, 'drawer', 'size-guide')).toBeNull()
  })
})
