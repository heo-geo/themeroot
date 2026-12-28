import { describe, expect, it } from 'vitest'
import { findUtilityClassReferences } from './utilityClasses.js'

describe('findUtilityClassReferences', () => {
  it('finds literal and responsive utilities in class attributes', () => {
    const source = '<div class="o-stack flex-col md:gap-sm"></div>'
    expect(findUtilityClassReferences(source)).toEqual([
      { name: 'flex-col', index: source.indexOf('flex-col') },
      { name: 'md:gap-sm', index: source.indexOf('md:gap-sm') },
    ])
  })

  it('finds Liquid class assignments, appends and image parameters', () => {
    const source = [
      "assign trigger_class = 'flex gap-md'",
      "assign trigger_class = trigger_class | append: ' font-bold'",
      "{% render 'picture', classImg: 'w-full h-full' %}",
      "{{ 'product-1' | placeholder_svg_tag: 'object-cover' }}",
    ].join('\n')
    expect(findUtilityClassReferences(source).map(({ name }) => name)).toEqual([
      'flex',
      'gap-md',
      'font-bold',
      'w-full',
      'h-full',
      'object-cover',
    ])
  })

  it('finds JSX and DOM class literals', () => {
    const source = [
      '<div className={`flex gap-sm ${active ? "hidden" : ""}`} />',
      "element.classList.add('w-full')",
    ].join('\n')
    expect(findUtilityClassReferences(source).map(({ name }) => name)).toEqual([
      'flex',
      'gap-sm',
      'hidden',
      'w-full',
    ])
  })

  it('allows objects, scoped classes, state hooks and accessibility helpers', () => {
    const source = `<div class="<% style.Root %> o-stack visually-hidden
      {% if block.settings.enabled %}js-ready{% endif %}
      {{ block.settings.class }}"></div>`
    expect(findUtilityClassReferences(source)).toEqual([])
  })

  it('does not treat CSS values or hidden attributes as utility classes', () => {
    expect(
      findUtilityClassReferences('<div hidden style="display: block"></div>')
    ).toEqual([])
  })
})
