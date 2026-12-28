import { describe, expect, it } from 'vitest'
import { parseCliOutput, pushIssues, readPushedTheme } from './cliJson.js'

const wrap = (entry: object): string =>
  JSON.stringify({ environments: [{ environment: 'default', ...entry }] })

describe('parseCliOutput', () => {
  it('unwraps a single environment result (CLI 5 with -e)', () => {
    const themes = [{ id: '1', name: 'Dev', role: 'development' }]
    expect(parseCliOutput(wrap({ result: { themes } }))).toEqual({
      ok: true,
      result: { themes },
    })
  })

  it('returns an environment error message', () => {
    expect(
      parseCliOutput(wrap({ error: { type: 'abort', message: 'No theme' } }))
    ).toEqual({ ok: false, message: 'No theme' })
  })

  it('reads an unwrapped payload and a top-level error', () => {
    expect(parseCliOutput('{"theme":{"id":7}}')).toEqual({
      ok: true,
      result: { theme: { id: 7 } },
    })
    expect(parseCliOutput('{"error":{"message":"Bad token"}}')).toEqual({
      ok: false,
      message: 'Bad token',
    })
  })

  it('ignores notices printed around the JSON', () => {
    const raw = `Upgrade available\n${wrap({ result: { themes: [] } })}\nDone`
    expect(parseCliOutput(raw)).toEqual({ ok: true, result: { themes: [] } })
  })

  it('rejects output with no JSON object', () => {
    expect(parseCliOutput('oops').ok).toBe(false)
    expect(parseCliOutput('[1, 2]').ok).toBe(false)
  })
})

describe('CLI 5.2 push output', () => {
  const progress =
    '{"type":"progress","status":"started","message":"Uploading [0%]"}\n' +
    '{"type":"progress","status":"completed","message":"Uploading [100%]"}\n'
  const theme = {
    id: '42',
    name: 'Demo',
    previewUrl: 'https://shop.example?preview_theme_id=42',
    editorUrl: 'https://shop.example/admin/themes/42/editor',
  }

  it('skips the progress lines before the payload', () => {
    const raw =
      progress +
      JSON.stringify(
        {
          environments: [
            { environment: 'default', result: { theme, issues: [] } },
          ],
        },
        null,
        2
      )
    const output = parseCliOutput(raw)
    expect(output.ok && readPushedTheme(output.result)).toEqual({
      id: '42',
      previewUrl: theme.previewUrl,
      editorUrl: theme.editorUrl,
    })
  })

  it('reads snake_case URLs and numeric ids from older CLIs', () => {
    expect(
      readPushedTheme({
        theme: { id: 7, preview_url: 'p', editor_url: 'e' },
      })
    ).toEqual({ id: '7', previewUrl: 'p', editorUrl: 'e' })
    expect(readPushedTheme({ theme: { id: 7 } })).toBeNull()
  })

  it('lists rejections from results and issues', () => {
    expect(
      pushIssues({
        results: [{ file: 'a.liquid', errors: ['bad tag'] }],
        issues: [{ file: 'b.json', message: 'missing section' }],
      })
    ).toEqual([
      { file: 'a.liquid', message: 'bad tag' },
      { file: 'b.json', message: 'missing section' },
    ])
  })
})
