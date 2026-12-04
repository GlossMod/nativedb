export type NativeFilter = 'all' | 'known' | 'commented'

export function isNamedNative(name: string) {
  return Boolean(name) && !name.startsWith('_') && !/^0x/i.test(name) && !/^HASH_[0-9A-F]{16}$/i.test(name)
}

export interface Catalog {
  namespaces: { name: string; count: number }[]
  stats: { namespaces: number; natives: number; comments: number; known: number }
}

export interface DirectoryEntry {
  hash: string
  name: string
}

export interface DirectoryGroup {
  name: string
  count: number
  entries?: DirectoryEntry[]
}

export interface SearchGroup {
  name: string
  entries: (DirectoryEntry & { commented: boolean; fields: string[] })[]
}
