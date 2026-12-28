import { describe, expect, it } from 'vitest'
import { wrapDeclarations } from './vendorStandardEvents.js'

describe('wrapDeclarations', () => {
  it('wraps the CDN module in an ambient module declaration', () => {
    const source = [
      '// version: abc123',
      'export interface A {',
      '\tb: string;',
      '}',
      'declare function c(): void;',
      'export declare class D {}',
      'declare global {',
      '\tinterface Window {}',
      '}',
      '',
      'export {};',
    ].join('\n')

    const output = wrapDeclarations(source)

    expect(output).toContain('(version: abc123)')
    expect(output).toContain("declare module '@shopify/standard-events' {")
    expect(output).toContain('  export interface A {')
    expect(output).toContain('  function c(): void;')
    expect(output).toContain('  export class D {}')
    expect(output).toContain('  global {')
    expect(output).not.toContain('export {}')
    expect(output).not.toMatch(/^\s+(export )?declare /m)
  })
})
