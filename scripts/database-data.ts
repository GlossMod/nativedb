import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { isNamedNative, type Catalog, type SearchGroup } from '../src/data/database-format'
import type { Game } from '../src/data/routes'

export interface NativeRecord {
  namespace: string
  hash: string
  native: INative
}

export function databasePath(game: Game) {
  return `data/${game}/`
}

export function namespacePath(namespace: string) {
  return `namespaces/${encodeURIComponent(namespace)}.json`
}

export function databaseSource(root: string, game: Game) {
  return join(root, 'public', databasePath(game), 'natives.json')
}

export async function readGameDatabase(root: string, game: Game): Promise<INatives> {
  return JSON.parse(await readFile(databaseSource(root, game), 'utf8'))
}

export function firstNative(records: INatives): NativeRecord | undefined {
  for (const [namespace, natives] of Object.entries(records)) {
    const first = Object.entries(natives)[0]
    if (first) return { namespace, hash: first[0], native: first[1] }
  }
}

export function createCatalog(records: INatives): Catalog {
  const stats = { namespaces: 0, natives: 0, comments: 0, known: 0 }
  const namespaces = Object.entries(records).map(([name, group]) => {
    const natives = Object.values(group)
    stats.natives += natives.length
    for (const native of natives) {
      if (native.comment.trim()) stats.comments++
      if (isNamedNative(native.name)) stats.known++
    }
    return { name, count: natives.length }
  })
  stats.namespaces = namespaces.length
  return { namespaces, stats }
}

export function createSearchIndex(records: INatives): SearchGroup[] {
  return Object.entries(records).map(([name, natives]) => ({
    name,
    entries: Object.entries(natives).map(([hash, native]) => ({
      hash,
      name: native.name,
      commented: Boolean(native.comment.trim()),
      fields: [
        native.jhash,
        native.gta_hash,
        native.handler_rva,
        native.name_confidence,
        native.comment,
        ...(native.old_names ?? []),
        ...native.params.map((param) => param.name),
      ].filter((value): value is string => Boolean(value)),
    })),
  }))
}
