import path, { join, resolve } from 'path'
import { describe, expect, it } from 'vitest'
import { resolveLineupUrl } from './protocol-path'

const root = resolve('/lib/root')

describe('resolveLineupUrl', () => {
  it('maps a library url to a file inside the root', () => {
    expect(resolveLineupUrl(root, 'lineup://library/de_mirage/radar.png?v=1')).toBe(
      join(root, 'de_mirage', 'radar.png')
    )
    expect(resolveLineupUrl(root, 'lineup://library/de_mirage/lineups/a%20b/aim.jpg')).toBe(
      join(root, 'de_mirage', 'lineups', 'a b', 'aim.jpg')
    )
  })

  it('stays inside the root when the URL parser collapses dot segments', () => {
    expect(resolveLineupUrl(root, 'lineup://library/%2e%2e/secret')).toBe(join(root, 'secret'))
  })

  it('rejects other hosts, schemes, encoded traversal and empty paths', () => {
    expect(resolveLineupUrl(root, 'lineup://other/x.png')).toBeNull()
    expect(resolveLineupUrl(root, 'file:///etc/passwd')).toBeNull()
    expect(resolveLineupUrl(root, 'lineup://library/a%2F..%2F..%2Fx')).toBeNull()
    expect(resolveLineupUrl(root, 'lineup://library/a%5C..%5C..%5Cx')).toBeNull()
    expect(resolveLineupUrl(root, 'lineup://library/')).toBeNull()
    expect(resolveLineupUrl(root, 'not a url')).toBeNull()
  })
})

describe('resolveLineupUrl with Windows paths', () => {
  const w = path.win32
  it('works for a drive-root library and a normal one', () => {
    expect(resolveLineupUrl('D:\\', 'lineup://library/de_mirage/radar.png', w)).toBe(
      'D:\\de_mirage\\radar.png'
    )
    expect(
      resolveLineupUrl('C:\\Users\\X\\CS2 Lineups', 'lineup://library/de_mirage/radar.png', w)
    ).toBe('C:\\Users\\X\\CS2 Lineups\\de_mirage\\radar.png')
  })
  it('rejects drive switches and alternate data streams', () => {
    expect(resolveLineupUrl('D:\\', 'lineup://library/D:evil/x.png', w)).toBeNull()
    expect(resolveLineupUrl('D:\\', 'lineup://library/a.png:stream', w)).toBeNull()
  })
})
