import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import DatabaseHeader from '@/components/DatabaseHeader'
import DatabaseFooter from '@/components/DatabaseFooter'
import { NamespaceDirectory } from '@/components/NamespaceDirectory'
import { NativeInspector } from '@/components/NativeInspector'
import { Button } from '@/components/ui/button'
import {
  findNatives,
  groupNatives,
  nativeStats,
  useNativeDatabase,
  type NativeFilter,
} from '@/data/natives'
import {
  gamePath,
  isGame,
  isLocale,
  languageTag,
  locales,
  nativePath,
  type Game,
  type Locale,
} from '@/data/routes'
import { preferredLocale, useI18n } from '@/i18n'
import { downloadNatives } from '@/ts/exportNatives'
import { nativeSignature } from '@/data/signature'
import '../workspace.css'

export function DatabaseRoute() {
  const { locale, game: gameParam, namespace, nativeName } = useParams()
  const { search, hash, pathname } = useLocation()
  if (!isLocale(locale)) {
    const legacyGame = locale?.toUpperCase()
    if (!locale || (isGame(legacyGame) && !gameParam && !namespace)) {
      return (
        <Navigate
          replace
          to={gamePath(preferredLocale(), isGame(legacyGame) ? legacyGame : 'GTAV') + search + hash}
        />
      )
    }
    return <MissingPage />
  }
  const game = (gameParam || 'GTAV').toUpperCase()
  if (!isGame(game)) return <MissingPage />
  const path =
    namespace && nativeName
      ? nativePath(locale, game, namespace, nativeName)
      : gamePath(locale, game)
  if (pathname !== path) return <Navigate replace to={path + search + hash} />
  return <DatabasePage key={game} game={game} namespace={namespace} nativeName={nativeName} />
}

export function MissingPage() {
  const { locale, game } = useParams()
  const home = gamePath(isLocale(locale) ? locale : preferredLocale(), isGame(game) ? game : 'GTAV')
  useEffect(() => {
    document.title = '404 - Native DB'
    const robots = document.createElement('meta')
    robots.name = 'robots'
    robots.content = 'noindex'
    document.head.append(robots)
    document
      .querySelectorAll('link[rel="canonical"], link[hreflang]')
      .forEach((link) => link.remove())
    return () => robots.remove()
  }, [])
  return (
    <main className="detail-state">
      <h1>404</h1>
      <Link to={home}>Native DB</Link>
    </main>
  )
}

interface PageProps {
  game: Game
  namespace?: string
  nativeName?: string
}

function DatabasePage({ game, namespace, nativeName }: PageProps) {
  const { locale, t } = useI18n()
  const navigate = useNavigate()
  const { state, retry } = useNativeDatabase(game)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<NativeFilter>('all')
  const [directoryOpen, setDirectoryOpen] = useState(false)
  const detail = useRef<HTMLDivElement>(null)
  const records = state.status === 'ready' ? state.records : undefined
  const groups = useMemo(() => (records ? groupNatives(records) : []), [records])
  const stats = useMemo(() => nativeStats(groups), [groups])
  const results = useMemo(() => findNatives(groups, search, filter), [groups, search, filter])
  // A direct URL identifies a record in the full database, even when the directory is filtered.
  const selectedGroup = namespace ? groups.find((group) => group.name === namespace) : results[0]
  const selected = nativeName
    ? selectedGroup?.entries.find((entry) => entry.native.name === nativeName)
    : selectedGroup?.entries[0]
  const missing = Boolean(nativeName && state.status === 'ready' && !selected)
  const related = useMemo(() => {
    if (!selected || !selectedGroup) return []
    const group = groups.find((group) => group.name === selectedGroup.name)
    return (group?.entries ?? [])
      .filter((entry) => entry.hash !== selected.hash)
      .slice(0, 3)
      .map(({ native, hash }) => ({ namespace: selectedGroup.name, name: native.name, hash }))
  }, [groups, selectedGroup, selected])

  const title =
    (namespace && nativeName ? namespace + '::' + nativeName + ' · ' : '') +
    t(game) +
    ' - Native DB'
  const description =
    nativeName && selected
      ? nativeSignature(selected.native)
      : t('seoDescription', { game: t(game) })
  useEffect(() => {
    if (missing) return
    function localizedPath(lang: Locale) {
      return namespace && nativeName
        ? nativePath(lang, game, namespace, nativeName)
        : gamePath(lang, game)
    }
    document.title = title
    document.documentElement.lang = languageTag(locale)
    document.querySelector('meta[name="description"]')?.setAttribute('content', description)
    const canonical =
      document.querySelector<HTMLLinkElement>('link[rel="canonical"]') ??
      document.createElement('link')
    canonical.rel = 'canonical'
    canonical.href = 'https://nativedb.aoe.top' + localizedPath(locale)
    if (!canonical.isConnected) document.head.append(canonical)
    document.querySelectorAll('link[rel="alternate"][hreflang]').forEach((link) => link.remove())
    const links = [
      ...locales.map((lang) => [languageTag(lang), localizedPath(lang)]),
      ['x-default', localizedPath('en')],
    ]
    for (const [lang, path] of links) {
      const link = document.createElement('link')
      link.rel = 'alternate'
      link.hreflang = lang
      link.href = 'https://nativedb.aoe.top' + path
      document.head.append(link)
    }
  }, [game, locale, namespace, nativeName, missing, title, description])
  useEffect(() => {
    detail.current?.scrollTo({ top: 0 })
  }, [selected?.hash])

  function clearFilters() {
    setSearch('')
    setFilter('all')
  }

  function select(namespace: string, hash: string) {
    if (
      !results
        .find((group) => group.name === namespace)
        ?.entries.some((entry) => entry.hash === hash)
    )
      clearFilters()
    if (directoryOpen) {
      setDirectoryOpen(false)
      requestAnimationFrame(() => detail.current?.focus({ preventScroll: true }))
    }
  }

  if (missing) return <MissingPage />

  return (
    <div
      className="database-app"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && directoryOpen) {
          setDirectoryOpen(false)
          document.querySelector<HTMLButtonElement>('[aria-controls="directory-sidebar"]')?.focus()
        }
      }}
    >
      <DatabaseHeader
        game={game}
        search={search}
        stats={stats}
        ready={Boolean(records)}
        directoryOpen={directoryOpen}
        onChangeGame={(value) => {
          if (isGame(value)) navigate(gamePath(locale, value))
        }}
        onSearch={(value) => {
          setSearch(value)
          if (window.matchMedia('(max-width: 1023px)').matches) setDirectoryOpen(true)
        }}
        onToggleDirectory={() => setDirectoryOpen((open) => !open)}
        onExport={() => {
          if (records) downloadNatives(records)
        }}
      />
      <div className={'workspace' + (directoryOpen ? ' directory-open' : '')}>
        <NamespaceDirectory
          game={game}
          groups={results}
          search={search}
          filter={filter}
          selectedNamespace={selectedGroup?.name}
          selectedHash={selected?.hash}
          onFilter={setFilter}
          onSelect={select}
          onClear={clearFilters}
        />
        <div ref={detail} className="detail-pane" tabIndex={-1}>
          {selected && selectedGroup ? (
            <NativeInspector
              game={game}
              namespace={selectedGroup.name}
              hash={selected.hash}
              native={selected.native}
              related={related}
              onSelect={select}
            />
          ) : (
            <main className="detail-state">
              <i
                aria-hidden="true"
                className={
                  'mdi ' +
                  (state.status === 'failed'
                    ? 'mdi-database-alert-outline'
                    : state.status === 'loading'
                      ? 'mdi-database-outline'
                      : 'mdi-magnify')
                }
              />
              <p role="status">{t(state.status === 'ready' ? 'noResults' : state.status)}</p>
              {state.status === 'failed' && (
                <Button variant="outline" onClick={retry}>
                  {t('retry')}
                </Button>
              )}
              {state.status === 'ready' && (search || filter !== 'all') && (
                <Button variant="outline" onClick={clearFilters}>
                  {t('clear')}
                </Button>
              )}
            </main>
          )}
        </div>
      </div>
      <DatabaseFooter />
    </div>
  )
}
