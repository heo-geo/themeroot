import { describe, expect, it } from 'vitest'
import { camelBemNames, flatBemBlock, scssRules } from './scssRules.js'

describe('scssRules', () => {
  it('counts the style rules a rule sits in', () => {
    const source = [
      '.Root {',
      '  color: red;',
      '  &__item { &--open { &:hover { gap: 0; } } }',
      '}',
      '.Root__flat { gap: 0; }',
    ].join('\n')
    expect(
      scssRules(source).map(({ selector, depth }) => [selector, depth])
    ).toEqual([
      ['.Root', 1],
      ['&__item', 2],
      ['&--open', 3],
      ['&:hover', 4],
      ['.Root__flat', 1],
    ])
  })

  it('does not count at-rules as nesting', () => {
    const source =
      '@include mq.media-laptop {\n  .Root__item { gap: 0; }\n}\n.Root { @media print { &--x { gap: 0; } } }'
    expect(scssRules(source)).toEqual([
      {
        selector: '.Root__item',
        index: source.indexOf('.Root__item'),
        depth: 1,
      },
      { selector: '.Root', index: source.indexOf('.Root {'), depth: 1 },
      { selector: '&--x', index: source.indexOf('&--x'), depth: 2 },
    ])
  })

  it('ignores braces in comments, strings and interpolation', () => {
    const source = [
      '// .Fake { }',
      '/* .Also { } */',
      ".Root { content: '{'; width: #{$a}; &__x { gap: 0; } }",
    ].join('\n')
    expect(scssRules(source).map(({ selector }) => selector)).toEqual([
      '.Root',
      '&__x',
    ])
  })

  it('keeps the selector list of a multi-line rule', () => {
    const source = '.a--one,\n.a--two {\n  gap: 0;\n}'
    expect(scssRules(source)[0]?.selector).toBe('.a--one,\n.a--two')
  })
})

describe('flatBemBlock', () => {
  it('finds top-level element and modifier rules of one block', () => {
    const source =
      '.product-card__title,\n.product-card--x { }\n.Root--open .Root__panel { }'
    expect(scssRules(source).map(flatBemBlock)).toEqual([
      'product-card',
      'Root',
    ])
  })

  it('accepts blocks, nested rules, non-BEM selectors and mixed lists', () => {
    const source = [
      '.Root { &__a { } }',
      '.Root:hover { }',
      ':global(.x__y) { }',
      '.o-stack { }',
      '.swatch,\n.buttons__item { }',
      '.a__x, .b__y { }',
    ].join('\n')
    expect(scssRules(source).map(flatBemBlock).filter(Boolean)).toEqual([])
  })
})

describe('camelBemNames', () => {
  it('finds camelCase element and modifier names', () => {
    const source =
      '.Root { &__arrowIcon { &--prev { } } }\n.hero__overlay--fadeLeft { }'
    expect(scssRules(source).flatMap(camelBemNames)).toEqual([
      '__arrowIcon',
      '--fadeLeft',
    ])
  })

  it('allows PascalCase blocks, kebab-case parts and :global classes', () => {
    const source =
      '.Root__item-image--is-open { }\n.Card { }\n:global(.swiper--Thing) { }'
    expect(scssRules(source).flatMap(camelBemNames)).toEqual([])
  })
})
