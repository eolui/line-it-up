import { app } from 'electron'
import { matchLanguage, type Language } from '@shared/i18n'

/** The app's language for this Windows account. */
export const systemLanguage = (): Language => matchLanguage(app.getPreferredSystemLanguages())
