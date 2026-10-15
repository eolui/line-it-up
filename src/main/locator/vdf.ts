export type VdfValue = string | VdfObject
export interface VdfObject {
  [key: string]: VdfValue
}

type Token = { kind: 'open' } | { kind: 'close' } | { kind: 'string'; value: string }

function tokenize(text: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  while (i < text.length) {
    const c = text[i]
    if (/\s/.test(c)) {
      i++
    } else if (c === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++
    } else if (c === '{') {
      tokens.push({ kind: 'open' })
      i++
    } else if (c === '}') {
      tokens.push({ kind: 'close' })
      i++
    } else if (c === '"') {
      let value = ''
      i++
      while (i < text.length && text[i] !== '"') {
        if (text[i] === '\\' && i + 1 < text.length) {
          const n = text[i + 1]
          value += n === 'n' ? '\n' : n === 't' ? '\t' : n
          i += 2
        } else {
          value += text[i++]
        }
      }
      if (i >= text.length) throw new Error('VDF: unterminated string')
      i++
      tokens.push({ kind: 'string', value })
    } else {
      let value = ''
      while (i < text.length && !/[\s{}"]/.test(text[i])) value += text[i++]
      tokens.push({ kind: 'string', value })
    }
  }
  return tokens
}

export function parseVdf(text: string): VdfObject {
  const tokens = tokenize(text)
  let pos = 0

  function parseObject(nested: boolean): VdfObject {
    const obj: VdfObject = {}
    while (pos < tokens.length) {
      const t = tokens[pos++]
      if (t.kind === 'close') {
        if (!nested) throw new Error('VDF: unexpected }')
        return obj
      }
      if (t.kind !== 'string') throw new Error('VDF: expected a key')
      const next = tokens[pos++]
      if (!next) throw new Error('VDF: missing value')
      if (next.kind === 'open') obj[t.value] = parseObject(true)
      else if (next.kind === 'string') obj[t.value] = next.value
      else throw new Error('VDF: unexpected }')
    }
    if (nested) throw new Error('VDF: missing }')
    return obj
  }

  return parseObject(false)
}

export function libraryPathsWithApp(vdf: VdfObject, appId: string): string[] {
  const root = vdf.libraryfolders
  if (!root || typeof root === 'string') return []
  const paths: string[] = []
  for (const entry of Object.values(root)) {
    if (typeof entry === 'string') continue
    const apps = entry.apps
    if (typeof entry.path === 'string' && apps && typeof apps !== 'string' && appId in apps) {
      paths.push(entry.path)
    }
  }
  return paths
}

export function allLibraryPaths(vdf: VdfObject): string[] {
  const root = vdf.libraryfolders
  if (!root || typeof root === 'string') return []
  const paths: string[] = []
  for (const entry of Object.values(root)) {
    if (typeof entry !== 'string' && typeof entry.path === 'string') paths.push(entry.path)
  }
  return paths
}
