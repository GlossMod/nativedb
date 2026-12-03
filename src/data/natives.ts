import { useEffect, useState } from 'react'
import type { Game } from './routes'

export type NativeFilter = 'all' | 'known' | 'commented'
export interface NativeEntry {
  hash: string
  native: INative
}
export interface NamespaceGroup {
  name: string
  entries: NativeEntry[]
}

export function groupNatives(records: INatives): NamespaceGroup[] {
  return Object.entries(records).map(([name, entries]) => ({
    name,
    entries: Object.entries(entries).map(([hash, native]) => ({ hash, native })),
  }))
}

export function nativeStats(groups: NamespaceGroup[]) {
  const counts = { namespaces: groups.length, natives: 0, comments: 0, known: 0 }
  for (const { entries } of groups) {
    counts.natives += entries.length
    for (const { native } of entries) {
      if (native.comment.trim()) counts.comments++
      if (!native.name.startsWith('_')) counts.known++
    }
  }
  return counts
}

function matchesQuery(namespace: string, { hash, native }: NativeEntry, query: string) {
  return [
    namespace + '::' + native.name,
    hash,
    native.jhash,
    native.gta_hash,
    native.comment,
    ...(native.old_names ?? []),
    ...native.params.map((p) => p.name),
  ].some((value) => value?.toLowerCase().includes(query))
}

export function findNatives(groups: NamespaceGroup[], search: string, filter: NativeFilter) {
  const query = search.trim().toLowerCase()
  if (!query && filter === 'all') return groups
  return groups.flatMap((group) => {
    const entries = group.entries.filter((entry) => {
      if (filter === 'known' && entry.native.name.startsWith('_')) return false
      if (filter === 'commented' && !entry.native.comment.trim()) return false
      return !query || matchesQuery(group.name, entry, query)
    })
    return entries.length ? [{ name: group.name, entries }] : []
  })
}

type LoadState = { status: 'loading' | 'failed' } | { status: 'ready'; records: INatives }

export function useNativeDatabase(game: Game) {
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      setState({ status: 'loading' })
      try {
        const response = await fetch(import.meta.env.BASE_URL + 'data/' + game + '/natives.json', {
          signal: controller.signal,
        })
        if (!response.ok) throw new Error('Database unavailable')
        const records: INatives = await response.json()
        if (!controller.signal.aborted) setState({ status: 'ready', records })
      } catch {
        if (!controller.signal.aborted) setState({ status: 'failed' })
      }
    }
    void load()
    return () => controller.abort()
  }, [game, attempt])
  return { state, retry: () => setAttempt((previous) => previous + 1) }
}
