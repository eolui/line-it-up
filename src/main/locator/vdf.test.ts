import { describe, expect, it } from 'vitest'
import { libraryPathsWithApp, parseVdf } from './vdf'

const LIBRARY_FOLDERS = `"libraryfolders"
{
\t"0"
\t{
\t\t"path"\t\t"C:\\\\Program Files (x86)\\\\Steam"
\t\t"label"\t\t""
\t\t"apps"
\t\t{
\t\t\t"228980"\t\t"123"
\t\t}
\t}
\t// a comment
\t"1"
\t{
\t\t"path"\t\t"D:\\\\SteamLibrary"
\t\t"apps"
\t\t{
\t\t\t"730"\t\t"456"
\t\t}
\t}
}
`

describe('parseVdf', () => {
  it('parses nested objects, escapes and comments', () => {
    const v = parseVdf(LIBRARY_FOLDERS)
    expect(v).toEqual({
      libraryfolders: {
        '0': { path: 'C:\\Program Files (x86)\\Steam', label: '', apps: { '228980': '123' } },
        '1': { path: 'D:\\SteamLibrary', apps: { '730': '456' } }
      }
    })
  })

  it('accepts unquoted tokens', () => {
    expect(parseVdf('root { key value }')).toEqual({ root: { key: 'value' } })
  })

  it('throws on unbalanced braces', () => {
    expect(() => parseVdf('"a" { "b" "c"')).toThrow()
  })
})

describe('libraryPathsWithApp', () => {
  it('returns the library folders that contain the app', () => {
    expect(libraryPathsWithApp(parseVdf(LIBRARY_FOLDERS), '730')).toEqual(['D:\\SteamLibrary'])
  })
})
