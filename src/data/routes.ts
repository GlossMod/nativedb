export const languageNames = {
  en: 'English',
  zh: '简体中文',
  jp: '日本語',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  pt: 'Português',
  ru: 'Русский',
  ko: '한국어',
  it: 'Italiano',
} as const
export type Locale = keyof typeof languageNames
export const locales = Object.keys(languageNames) as Locale[]
export const games = ['GTAV', 'RDR2', 'RDR1'] as const
export type Game = (typeof games)[number]

export function isLocale(value: string | undefined): value is Locale {
  return !!value && Object.hasOwn(languageNames, value)
}
export function isGame(value: string | undefined): value is Game {
  return games.some((game) => game === value)
}
export function languageTag(locale: Locale) {
  return locale === 'jp' ? 'ja' : locale === 'zh' ? 'zh-CN' : locale
}
export function gamePath(locale: Locale, game: Game) {
  return '/' + locale + (game === 'GTAV' ? '' : '/' + game)
}

export function nativePath(locale: Locale, game: Game, namespace: string, name: string) {
  return (
    gamePath(locale, game) + '/' + encodeURIComponent(namespace) + '/' + encodeURIComponent(name)
  )
}

export { nativeSignature } from './signature'
