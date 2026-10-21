import path, { join, resolve } from 'path'
import { describe, expect, it } from 'vitest'
import { resolveLineupUrl } from './protocol-path'

const root = resolve('/lib/root')

describe('resolveLineupUrl', () => {
  it('maps a library url to a file inside the root', () => {
    expect(resolveLineupUrl({ library: root }, 'lineup://library/de_mirage/radar.png?v=1')).toBe(
      join(root, 'de_mirage', 'radar.png')
    )
    expect(
      resolveLineupUrl({ library: root }, 'lineup://library/de_mirage/lineups/a%20b/aim.jpg')
    ).toBe(join(root, 'de_mirage', 'lineups', 'a b', 'aim.jpg'))
  })

  it('stays inside the root when the URL parser collapses dot segments', () => {
    expect(resolveLineupUrl({ library: root }, 'lineup://library/%2e%2e/secret')).toBe(
      join(root, 'secret')
    )
  })

  it('rejects other hosts, schemes, encoded traversal and empty paths', () => {
    expect(resolveLineupUrl({ library: root }, 'lineup://other/x.png')).toBeNull()
    expect(resolveLineupUrl({ library: root }, 'file:///etc/passwd')).toBeNull()
    expect(resolveLineupUrl({ library: root }, 'lineup://library/a%2F..%2F..%2Fx')).toBeNull()
    expect(resolveLineupUrl({ library: root }, 'lineup://library/a%5C..%5C..%5Cx')).toBeNull()
    expect(resolveLineupUrl({ library: root }, 'lineup://library/')).toBeNull()
    expect(resolveLineupUrl({ library: root }, 'not a url')).toBeNull()
  })
})

describe('resolveLineupUrl with Windows paths', () => {
  const w = path.win32
  it('works for a drive-root library and a normal one', () => {
    expect(resolveLineupUrl({ library: 'D:\\' }, 'lineup://library/de_mirage/radar.png', w)).toBe(
      'D:\\de_mirage\\radar.png'
    )
    expect(
      resolveLineupUrl(
        { library: 'C:\\Users\\X\\CS2 Lineups' },
        'lineup://library/de_mirage/radar.png',
        w
      )
    ).toBe('C:\\Users\\X\\CS2 Lineups\\de_mirage\\radar.png')
  })
  it('rejects drive switches and alternate data streams', () => {
    expect(resolveLineupUrl({ library: 'D:\\' }, 'lineup://library/D:evil/x.png', w)).toBeNull()
    expect(resolveLineupUrl({ library: 'D:\\' }, 'lineup://library/a.png:stream', w)).toBeNull()
  })
})

describe('resolveLineupUrl builtin host', () => {
  const posix = path.posix
  const roots = { library: '/lib', builtin: '/app/resources' }

  it('serves built-in radars from the built-in radars folder', () => {
    expect(resolveLineupUrl(roots, 'lineup://builtin/radars/de_cache.png?v=1', posix)).toBe(
      '/app/resources/radars/de_cache.png'
    )
  })

  it('serves nothing else from the resources folder', () => {
    for (const url of [
      'lineup://builtin/icon.png',
      'lineup://builtin/radars/de_cache.jpg',
      'lineup://builtin/radars/sub/de_cache.png',
      'lineup://builtin/radars/%2e%2e/icon.png',
      'lineup://builtin/radars/..%2Ficon.png',
      'lineup://builtin/radars/',
      'lineup://builtin/'
    ]) {
      expect(resolveLineupUrl(roots, url, posix), url).toBeNull()
    }
  })

  it('serves built-in callout maps from the built-in callouts folder', () => {
    expect(resolveLineupUrl(roots, 'lineup://builtin/callouts/de_cache.png?v=1', posix)).toBe(
      '/app/resources/callouts/de_cache.png'
    )
    for (const url of [
      'lineup://builtin/callouts/de_cache.jpg',
      'lineup://builtin/callouts/sub/de_cache.png',
      'lineup://builtin/callouts/%2e%2e/icon.png',
      'lineup://builtin/callouts/%2e%2e/%2e%2e/secret.png',
      'lineup://builtin/callouts/..%2Fradars%2Fde_cache.png',
      'lineup://builtin/callouts/',
      'lineup://builtin/sounds/de_cache.png',
      'lineup://builtin/callouts.png'
    ]) {
      expect(resolveLineupUrl(roots, url, posix), url).toBeNull()
    }
  })

  it('serves no built-in files without a built-in folder', () => {
    expect(
      resolveLineupUrl({ library: '/lib' }, 'lineup://builtin/radars/de_cache.png', posix)
    ).toBeNull()
  })

  it('keeps the hosts apart', () => {
    expect(resolveLineupUrl(roots, 'lineup://library/radars/de_cache.png', posix)).toBe(
      '/lib/radars/de_cache.png'
    )
    expect(resolveLineupUrl(roots, 'lineup://other/radars/de_cache.png', posix)).toBeNull()
  })
})
