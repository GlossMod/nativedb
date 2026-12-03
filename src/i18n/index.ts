import { useLocation, useNavigate, useParams } from 'react-router'
import { gamePath, isGame, isLocale, nativePath, type Locale } from '@/data/routes'
import en from './en_US'
import zh from './zh_CN'
import { headerEn, headerZh } from './header'
import { inspectorEn, inspectorZh } from './inspector'

export { languageNames, type Locale } from '@/data/routes'

const translations = import.meta.glob<Record<string, string>>('./locales/*.json', {
  eager: true,
  import: 'default',
})
const dictionaries: Record<string, Record<string, string>> = {
  en: { ...en, ...headerEn, ...inspectorEn },
  zh: { ...zh, ...headerZh, ...inspectorZh },
}
for (const [path, messages] of Object.entries(translations)) {
  dictionaries[path.split('/').pop()!.replace('.json', '')] = messages
}

export function preferredLocale(): Locale {
  const cookie = document.cookie.match(/(?:^|;\s*)language=([^;]+)/)?.[1]
  for (const preference of [cookie, ...(navigator.languages ?? []), navigator.language]) {
    const base = preference?.toLowerCase().split(/[-_]/)[0]
    if (base === 'ja') return 'jp'
    if (isLocale(base)) return base
  }
  return 'en'
}

export function useI18n() {
  const params = useParams()
  const locale = isLocale(params.locale) ? params.locale : 'en'
  const navigate = useNavigate()
  const { search, hash } = useLocation()
  const game = params.game?.toUpperCase()
  function setLocale(value: Locale) {
    document.cookie = 'language=' + value + '; Path=/; Max-Age=31536000; SameSite=Lax'
    const activeGame = isGame(game) ? game : 'GTAV'
    const destination =
      params.namespace && params.nativeName
        ? nativePath(value, activeGame, params.namespace, params.nativeName)
        : gamePath(value, activeGame)
    navigate(destination + search + hash)
  }
  function t(key: string, values: Record<string, string | number> = {}) {
    const template = dictionaries[locale]?.[key] ?? dictionaries.en[key] ?? key
    return template.replace(/\{(\w+)\}/g, (match, name: string) => String(values[name] ?? match))
  }
  return { locale, t, setLocale }
}
