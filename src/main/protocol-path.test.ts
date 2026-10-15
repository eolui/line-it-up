import { join, resolve } from 'path'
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
