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
export const gameLabels = {
  GTAV: 'GTA V',
  'GTAVI-Xbox': 'GTAVI-Xbox',
  RDR2: 'RDR 2',
  RDR1: 'RDR 1',
} as const
export type Game = keyof typeof gameLabels
export const games = Object.keys(gameLabels) as Game[]

export function isLocale(value: string | undefined): value is Locale {
  return !!value && Object.hasOwn(languageNames, value)
}
export function isGame(value: string | undefined): value is Game {
  return games.some((game) => game === value)
}
export function parseGame(value: string | undefined): Game | undefined {
  const normalized = value?.toUpperCase()
  return games.find((game) => game.toUpperCase() === normalized)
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
