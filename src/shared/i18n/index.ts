import type { HotkeyAction } from '../hotkeys'
import { en, type Messages } from './en'
import { es } from './es'
import { ptBR } from './pt-BR'
import { ru } from './ru'

export type { Messages } from './en'
export { errorText, translateError } from './errors'

export const LANGUAGES = ['en', 'pt-BR', 'es', 'ru'] as const
export type Language = (typeof LANGUAGES)[number]
/** Each language in its own words, so it can be found from any other. */
export const LANGUAGE_NAMES: Record<Language, string> = {
  en: 'English',
  'pt-BR': 'Português (Brasil)',
  es: 'Español',
  ru: 'Русский'
}

const MESSAGES: Record<Language, Messages> = { en, 'pt-BR': ptBR, es, ru }

export const messages = (lang: Language): Messages => MESSAGES[lang]

/** The first of the user's Windows languages the app has, or English. */
export function matchLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split(/[-_]/)[0]
    const found = LANGUAGES.find((l) => l.toLowerCase().split('-')[0] === base)
    if (found) return found
  }
  return 'en'
}

export const resolveLanguage = (setting: Language | 'system', system: Language): Language =>
  setting === 'system' ? system : setting

export function hotkeyLabel(t: Messages, action: HotkeyAction): string {
  const pin = /^pin(\d)$/.exec(action)
  if (pin) return t.hotkeys.openNumber(Number(pin[1]))
  return t.hotkeys[action as Exclude<HotkeyAction, `pin${number}`>]
}
