import { createContext, useContext, useLayoutEffect } from 'react'
import { matchLanguage, messages, type Language, type Messages } from '@shared/i18n'

/** Until the main process names the language, the page uses the browser's, which follows Windows. */
export const browserLanguage = (): Language => matchLanguage(navigator.languages)

const LanguageContext = createContext<Language>('en')

export function LanguageProvider(props: {
  language: Language
  children: React.ReactNode
}): React.JSX.Element {
  // For screen readers and hyphenation.
  useLayoutEffect(() => {
    document.documentElement.lang = props.language
  }, [props.language])
  return <LanguageContext value={props.language}>{props.children}</LanguageContext>
}

/** The app's texts in the chosen language. */
export const useT = (): Messages => messages(useContext(LanguageContext))
