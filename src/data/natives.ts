import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { isNamedNative, type Catalog, type DirectoryGroup, type NativeFilter, type SearchGroup } from './database-format'
import { isGame, type Game } from './routes'

type ResourceState<T> =
  | { status: 'idle' | 'loading' | 'failed'; data?: undefined }
  | { status: 'ready'; data: T }
const idle = { status: 'idle', data: undefined } as const

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`Could not load ${url}: HTTP ${response.status}`)
  return response.json()
}

// A directory row and the inspector can subscribe to the same in-flight shard.
function resourceCache<T>() {
  const files = new Map<string, {
    state: ResourceState<T>
    notify: Set<() => void>
  }>()
  return (url: string) => {
    let file = files.get(url)
    if (!file) {
      file = { state: idle, notify: new Set() }
      files.set(url, file)
    }
    return file
  }
}

function useJsonFile<T>(cache: ReturnType<typeof resourceCache<T>>, url?: string) {
  const file = url ? cache(url) : undefined
  const subscribe = useCallback((notify: () => void) => {
    file?.notify.add(notify)
    return () => {
      file?.notify.delete(notify)
    }
  }, [file])
  const state = useSyncExternalStore(subscribe, () => file?.state ?? idle)

  const load = useCallback(() => {
    if (!file || !url || file.state.status === 'loading' || file.state.status === 'ready') return
    const publish = (next: ResourceState<T>) => {
      file.state = next
      for (const notify of file.notify) notify()
    }
    publish({ status: 'loading' })
    void fetchJson<T>(url).then(
      (data) => publish({ status: 'ready', data }),
      () => publish({ status: 'failed' }),
    )
  }, [file, url])
  useEffect(() => {
    if (file?.state.status === 'idle') load()
  }, [file, load])
  return { ...state, retry: load }
}

const catalogs = resourceCache<Catalog>()
const namespaces = resourceCache<Record<string, INative>>()
const indexes = resourceCache<SearchGroup[]>()
const dataRoot = (game: Game) => import.meta.env.BASE_URL + 'data/' + game + '/'

export function useCatalog(game: Game) {
  return useJsonFile(catalogs, dataRoot(game) + 'catalog.json')
}

export function useNamespace(game: Game, namespace?: string) {
  const file = namespace && dataRoot(game) + 'namespaces/' + encodeURIComponent(namespace) + '.json'
  return useJsonFile(namespaces, file || undefined)
}

export function useSearchIndex(game: Game, enabled: boolean) {
  return useJsonFile(indexes, enabled ? dataRoot(game) + 'search.json' : undefined)
}

export function loadExport(game: Game, signal: AbortSignal) {
  const revision = import.meta.env.VITE_NATIVES_REF
  const url = revision
    ? `https://cdn.jsdelivr.net/gh/GlossMod/nativedb@${revision}/public/data/${game}/natives.json`
    : dataRoot(game) + 'natives.json'
  return fetchJson<INatives>(url, signal)
}

interface Bootstrap {
  game: Game
  namespace: string
  hash: string
  native: INative
}

function readBootstrap() {
  const element = document.getElementById('native-bootstrap')
  if (!element?.textContent) return
  try {
    const seed: Bootstrap = JSON.parse(element.textContent)
    if (isGame(seed.game) && seed.namespace && seed.hash && seed.native?.name)
      return { ...seed, landing: location.pathname.split('/').filter(Boolean).length <= 2 }
  } catch {
    // A stale or incomplete page can still load the catalog and namespace.
  }
}

export const bootstrap = readBootstrap()

export function findNatives(
  groups: SearchGroup[],
  search: string,
  filter: NativeFilter,
): DirectoryGroup[] {
  const query = search.trim().toLowerCase()
  return groups.flatMap((group) => {
    const entries = group.entries.filter((entry) => {
      if (filter === 'known' && !isNamedNative(entry.name)) return false
      if (filter === 'commented' && !entry.commented) return false
      return !query
        || (group.name + '::' + entry.name).toLowerCase().includes(query)
        || entry.hash.toLowerCase().includes(query)
        || entry.fields.some((field) => field.toLowerCase().includes(query))
    })
    return entries.length ? [{ name: group.name, entries, count: entries.length }] : []
  })
}
