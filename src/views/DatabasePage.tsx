import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import DatabaseHeader from '@/components/DatabaseHeader'
import DatabaseFooter from '@/components/DatabaseFooter'
import { NamespaceDirectory } from '@/components/NamespaceDirectory'
import { NativeInspector } from '@/components/NativeInspector'
import { Button } from '@/components/ui/button'
import { bootstrap, findNatives, useCatalog, useNamespace, useSearchIndex } from '@/data/natives'
import type { Catalog, DirectoryGroup, NativeFilter } from '@/data/database-format'
import {
  gamePath,
  isGame,
  isLocale,
  languageTag,
  locales,
  nativePath,
  parseGame,
  type Game,
  type Locale,
} from '@/data/routes'
import { preferredLocale, useI18n } from '@/i18n'
import { nativeSignature } from '@/data/signature'
import '../workspace.css'

export function DatabaseRoute() {
  const { locale, game: gameParam, namespace, nativeName } = useParams()
  const { search, hash, pathname } = useLocation()
  const legacyGame = parseGame(locale)
  const legacy = !locale || (legacyGame !== undefined && !gameParam && !namespace)
  if (!isLocale(locale) && !legacy) return <MissingPage />
  const game = legacy ? legacyGame ?? 'GTAV' : parseGame(gameParam ?? 'GTAV')
  if (!game) return <MissingPage />
  const language = isLocale(locale) ? locale : preferredLocale()
  const path = namespace && nativeName
    ? nativePath(language, game, namespace, nativeName)
    : gamePath(language, game)
  return (
    <>
      {pathname !== path && <Navigate replace to={path + search + hash} />}
      <DatabasePage key={game} game={game} namespace={namespace} nativeName={nativeName} />
    </>
  )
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

const emptyGroups: DirectoryGroup[] = []
const emptyStats: Catalog['stats'] = { namespaces: 0, natives: 0, comments: 0, known: 0 }

function DatabasePage({ game, namespace, nativeName }: PageProps) {
  const { locale, t } = useI18n()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<NativeFilter>('all')
  const [directoryOpen, setDirectoryOpen] = useState(false)
  const detail = useRef<HTMLDivElement>(null)
  const catalog = useCatalog(game)
  const filtering = Boolean(search.trim()) || filter !== 'all'
  const index = useSearchIndex(game, filtering)
  const directorySearch = useDeferredValue(search)
  const results = useMemo<DirectoryGroup[]>(() => {
    if (!filtering) return catalog.data?.namespaces ?? emptyGroups
    return index.data ? findNatives(index.data, directorySearch, filter) : emptyGroups
  }, [catalog.data, filtering, index.data, directorySearch, filter])
  const directory = filtering ? index : catalog
  const directoryStatus = directory.status === 'idle' ? 'loading' : directory.status

  // Reuse the record already visible in the static HTML while the shard is loading.
  const seed = bootstrap?.game === game && (
    namespace
      ? namespace === bootstrap.namespace && nativeName === bootstrap.native.name
      : !filtering && bootstrap.landing
  ) ? bootstrap : undefined
  const selectedNamespace = namespace ?? results[0]?.name ?? seed?.namespace
  const listedNamespace = catalog.data?.namespaces.some((group) => group.name === selectedNamespace)
  // A static page can start its own shard before the catalog arrives. Validate other URLs first.
  const canLoadShard = listedNamespace ?? Boolean(seed)
  const shard = useNamespace(game, canLoadShard ? selectedNamespace : undefined)
  const entries = useMemo(() => Object.entries(shard.data ?? {}), [shard.data])
  const firstHash = results[0]?.entries?.[0]?.hash
  const match = useMemo(() => {
    if (nativeName) return entries.find(([, native]) => native.name === nativeName)
    if (firstHash) {
      const native = shard.data?.[firstHash]
      return native ? [firstHash, native] as const : undefined
    }
    return entries[0]
  }, [entries, nativeName, firstHash, shard.data])
  const selected = match ? { hash: match[0], native: match[1] }
    : seed?.namespace === selectedNamespace ? seed : undefined
  const missing = Boolean(nativeName && (listedNamespace === false || (shard.data && !match)))
  const selectedHash = selected?.hash
  const related = useMemo(() => {
    if (!selectedHash || !selectedNamespace) return []
    return entries.slice(0, 4)
      .filter(([hash]) => hash !== selectedHash)
      .slice(0, 3)
      .map(([hash, native]) => ({ namespace: selectedNamespace, name: native.name, hash }))
  }, [entries, selectedHash, selectedNamespace])
  const detailResource = selectedNamespace ? (canLoadShard ? shard : catalog) : directory
  const detailStatus = detailResource.status === 'failed' ? 'failed'
    : !selectedNamespace && directoryStatus === 'ready' ? 'noResults' : 'loading'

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
  }, [selectedHash])

  function clearFilters() {
    setSearch('')
    setFilter('all')
  }

  function select(namespace: string, hash: string) {
    if (
      filtering && !results
        .find((group) => group.name === namespace)
        ?.entries?.some((entry) => entry.hash === hash)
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
        stats={catalog.data?.stats ?? emptyStats}
        ready={Boolean(catalog.data)}
        directoryOpen={directoryOpen}
        onChangeGame={(value) => {
          if (isGame(value)) navigate(gamePath(locale, value))
        }}
        onSearch={(value) => {
          setSearch(value)
          if (window.matchMedia('(max-width: 1023px)').matches) setDirectoryOpen(true)
        }}
        onToggleDirectory={() => setDirectoryOpen((open) => !open)}
      />
      <div className={'workspace' + (directoryOpen ? ' directory-open' : '')}>
        <NamespaceDirectory
          game={game}
          groups={results}
          status={directoryStatus}
          onRetry={directory.retry}
          search={directorySearch}
          filter={filter}
          selectedNamespace={selectedNamespace}
          selectedHash={selectedHash}
          onFilter={setFilter}
          onSelect={select}
          onClear={clearFilters}
        />
        <div ref={detail} className="detail-pane" tabIndex={-1}>
          {selected && selectedNamespace ? (
            <NativeInspector
              game={game}
              namespace={selectedNamespace}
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
                  (detailStatus === 'failed'
                    ? 'mdi-database-alert-outline'
                    : detailStatus === 'loading'
                      ? 'mdi-database-outline'
                      : 'mdi-magnify')
                }
              />
              <p role="status">{t(detailStatus)}</p>
              {detailStatus === 'failed' && (
                <Button variant="outline" onClick={detailResource.retry}>
                  {t('retry')}
                </Button>
              )}
              {detailStatus === 'noResults' && filtering && (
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
