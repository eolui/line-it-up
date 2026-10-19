import path from 'path'
import { describe, expect, it } from 'vitest'
import { resourcesDir } from './resources-dir'

describe('resourcesDir', () => {
  it('is the project resources folder in development', () => {
    expect(resourcesDir('/Users/me/cs2-lineups', path.posix)).toBe(
      '/Users/me/cs2-lineups/resources'
    )
  })

  it('is the unpacked copy next to app.asar when packaged', () => {
    expect(resourcesDir('C:\\Apps\\CS2 Lineups\\resources\\app.asar', path.win32)).toBe(
      'C:\\Apps\\CS2 Lineups\\resources\\app.asar.unpacked\\resources'
    )
    expect(resourcesDir('/opt/CS2 Lineups/resources/app.asar', path.posix)).toBe(
      '/opt/CS2 Lineups/resources/app.asar.unpacked/resources'
    )
  })

  it('only treats a final app.asar as packaged', () => {
    expect(resourcesDir('/x/app.asar.d/app', path.posix)).toBe('/x/app.asar.d/app/resources')
  })
})
