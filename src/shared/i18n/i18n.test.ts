import { readdirSync, readFileSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { HOTKEY_ACTIONS } from '../hotkeys'
import { en } from './en'
import { matchError } from './errors'
import {
  hotkeyLabel,
  LANGUAGES,
  matchLanguage,
  messages,
  resolveLanguage,
  translateError,
  type Language
} from './index'

type Leaf = string | ((...args: never[]) => string)

function leaves(node: object, path = ''): [string, Leaf][] {
  return Object.entries(node).flatMap(([key, v]: [string, unknown]) =>
    typeof v === 'object' && v !== null
      ? leaves(v, `${path}${key}.`)
      : [[path + key, v as Leaf] as [string, Leaf]]
  )
}

/** Placeholders and markup, which a translation must keep. */
const marks = (s: string): string[] => (s.match(/\{\d\}|<\/?[ac]>/g) ?? []).sort()

const OTHERS = LANGUAGES.filter((l) => l !== 'en')
const EN = leaves(en)

describe.each(OTHERS)('%s', (lang) => {
  const texts = new Map(leaves(messages(lang)))

  it('has exactly the English texts, none empty', () => {
    expect([...texts.keys()].sort()).toEqual(EN.map(([k]) => k).sort())
    for (const [key, v] of texts) if (typeof v === 'string') expect(v.trim(), key).not.toBe('')
  })

  it('keeps every placeholder, link and code mark', () => {
    for (const [key, v] of EN) {
      if (typeof v === 'string') expect(marks(texts.get(key) as string), key).toEqual(marks(v))
    }
  })

  it('uses every value it is given', () => {
    for (const [key, v] of EN) {
      if (typeof v === 'string') continue
      const args = Array.from({ length: v.length }, (_, i) => 71 + i)
      const text = (texts.get(key) as (...a: number[]) => string)(...args)
      for (const a of args) expect(text, key).toContain(String(a))
    }
  })

  it('leaves no sentence in English', () => {
    const same = EN.filter(
      ([k, v]) => typeof v === 'string' && / .* /.test(v) && texts.get(k) === v
    )
    expect(same).toEqual([])
  })

  it('labels every hotkey differently', () => {
    const labels = HOTKEY_ACTIONS.map((a) => hotkeyLabel(messages(lang), a))
    expect(new Set(labels).size).toBe(labels.length)
  })
})

describe('plurals', () => {
  it('agree with the count', () => {
    const days = (l: Language, ns: number[]): string[] => ns.map((n) => messages(l).time.days(n))
    expect(days('en', [1, 2])).toEqual(['1 day ago', '2 days ago'])
    expect(days('pt-BR', [1, 2])).toEqual(['há 1 dia', 'há 2 dias'])
    expect(days('es', [1, 2])).toEqual(['hace 1 día', 'hace 2 días'])
    expect(days('ru', [1, 3, 5, 11, 21])).toEqual([
      '1 день назад',
      '3 дня назад',
      '5 дней назад',
      '11 дней назад',
      '21 день назад'
    ])
    expect(messages('ru').overlay.lineups(4)).toBe('4 лайнапа')
  })
})

describe('matchLanguage', () => {
  it('takes the first Windows language the app has', () => {
    expect(matchLanguage(['pt-BR', 'en-US'])).toBe('pt-BR')
    expect(matchLanguage(['de-DE', 'ru-RU', 'en-US'])).toBe('ru')
    expect(matchLanguage(['es-MX'])).toBe('es')
    expect(matchLanguage(['pt-PT'])).toBe('pt-BR')
  })
  it('falls back to English', () => {
    expect(matchLanguage(['ja-JP'])).toBe('en')
    expect(matchLanguage([])).toBe('en')
  })
  it('gives way to the setting', () => {
    expect(resolveLanguage('system', 'ru')).toBe('ru')
    expect(resolveLanguage('es', 'ru')).toBe('es')
  })
})

describe('translateError', () => {
  it('keeps the details', () => {
    expect(
      translateError(messages('es'), 'Radar images must be square (this one is 100x50).')
    ).toBe('Las imágenes de radar deben ser cuadradas (esta mide 100x50).')
    expect(
      translateError(messages('pt-BR'), 'Cannot delete "Window": 2 lineups still use it')
    ).toBe('Não é possível excluir "Window": 2 lineups ainda usam este ponto')
  })
  it('translates an error inside another', () => {
    const message =
      'spots.json for de_mirage has a problem (spot 2: name must be a non-empty string). Fix or remove it first.'
    expect(translateError(messages('pt-BR'), message)).toBe(
      'O spots.json de de_mirage tem um problema (ponto 2: name precisa ser um texto não vazio). Corrija ou remova o arquivo primeiro.'
    )
  })
  it('leaves an unknown error as it is', () => {
    expect(translateError(messages('ru'), 'EACCES: permission denied')).toBe(
      'EACCES: permission denied'
    )
  })

  /** Never shown, or only when something is wrong with the app itself. */
  const INTERNAL = [/^Not allowed\.$/, /^Invalid side: /, /^list$/, /^read$/]

  it('knows every error the main process words, and words it the same in English', () => {
    const files = readdirSync('src/main', { recursive: true, encoding: 'utf8' }).filter((f) =>
      /^(editor-ipc|controller|images|gsi.config-file|library.(library|validate))\.ts$/.test(f)
    )
    expect(files).toHaveLength(6)
    const found: string[] = []
    for (const file of files) {
      const source = readFileSync(join('src/main', file), 'utf8')
      const texts = source.matchAll(
        /(?:new Error\(|fail\(|message: |failure = |\? )\s*(?:'((?:[^'\\]|\\.)+)'|`((?:\$\{(?:[^{}`]|`[^`]*`)*\}|[^`$])+)`)/g
      )
      for (const m of texts) {
        // The plural endings of "N lineups still use it", then any other value.
        const text = (m[1] ?? m[2])
          .replace(/\$\{n === 1[^}]*\}/g, 's')
          .replace('uses it', 'use it')
          .replace(/\$\{label\}/g, 'spot 3')
          .replace(/\$\{[^}]*\}/g, '7')
        if (/[a-z] [a-z]/i.test(text)) found.push(text)
      }
    }
    expect(found.length).toBeGreaterThan(35)
    for (const text of found) {
      if (INTERNAL.some((r) => r.test(text))) continue
      expect(matchError(text), text).not.toBeNull()
      expect(translateError(en, text)).toBe(text)
    }
  })
})
