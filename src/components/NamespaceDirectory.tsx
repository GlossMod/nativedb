import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import type { DirectoryEntry, DirectoryGroup, NativeFilter } from '@/data/database-format'
import { useNamespace } from '@/data/natives'
import { languageTag, nativePath, type Game } from '@/data/routes'
import { useI18n } from '@/i18n'
import './namespace-directory.css'

interface Props {
  game: Game
  groups: DirectoryGroup[]
  status: 'loading' | 'failed' | 'ready'
  onRetry: () => void
  search: string
  filter: NativeFilter
  selectedNamespace?: string
  selectedHash?: string
  onFilter: (filter: NativeFilter) => void
  onSelect: (namespace: string, hash: string) => void
  onClear: () => void
}

const filters: NativeFilter[] = ['all', 'known', 'commented']
interface RowsProps {
  game: Game
  namespace: string
  entries: DirectoryEntry[]
  selectedHash?: string
  onSelect: (namespace: string, hash: string) => void
  onReady: () => void
}

function NativeRows({ game, namespace, entries, selectedHash, onSelect, onReady }: RowsProps) {
  const { locale } = useI18n()
  useEffect(() => {
    if (selectedHash && entries.some((entry) => entry.hash === selectedHash)) onReady()
  }, [entries, selectedHash, onReady])
  return (
    <ul className="native-list">
      {entries.map(({ hash, name }) => (
        <li key={hash}>
          <Link
            to={nativePath(locale, game, namespace, name || hash)}
            className="native-row"
            aria-current={selectedHash === hash || undefined}
            title={name + ' · ' + hash}
            onClick={(event) => {
              const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
              if (event.button === 0 && !modified) onSelect(namespace, hash)
            }}
          >
            <span>{name || hash}</span>
            <code>{hash.length > 10 ? hash.slice(0, 10) + '…' : hash}</code>
          </Link>
        </li>
      ))}
    </ul>
  )
}

function NamespaceRows(props: Omit<RowsProps, 'entries'>) {
  const { data, status, retry } = useNamespace(props.game, props.namespace)
  const { t } = useI18n()
  const entries = useMemo(
    () => Object.entries(data ?? {}).map(([hash, native]) => ({ hash, name: native.name })),
    [data],
  )
  if (status === 'failed') {
    return <DirectoryError onRetry={retry} />
  }
  if (!data) return <div className="directory-empty" role="status">{t('loading')}</div>
  return <NativeRows {...props} entries={entries} />
}

function DirectoryError({ onRetry }: { onRetry: () => void }) {
  const { t } = useI18n()
  return (
    <div className="directory-empty" role="alert">
      <p>{t('failed')}</p>
      <button onClick={onRetry}>{t('retry')}</button>
    </div>
  )
}

export function NamespaceDirectory({
  game, groups, status, onRetry, search, filter, selectedNamespace, selectedHash,
  onFilter, onSelect, onClear,
}: Props) {
  const { t, locale } = useI18n()
  const sidebar = useRef<HTMLElement>(null)
  const clickedSelection = useRef<string | undefined>(undefined)
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())
  const context = `${game}:${filter}:${search.trim()}`
  const initializedContext = useRef<string | undefined>(undefined)
  const appliedSelection = useRef<string | undefined>(undefined)

  useEffect(() => {
    if (status !== 'ready' || initializedContext.current === context) return
    initializedContext.current = context
    appliedSelection.current = undefined
    const first = selectedNamespace ?? groups[0]?.name
    const open = search.trim() ? groups.map((group) => group.name) : first ? [first] : []
    setExpanded(new Set(open))
    sidebar.current?.scrollTo({ top: 0 })
  }, [context, groups, search, selectedNamespace, status])

  useEffect(() => {
    if (!selectedNamespace || !selectedHash || status !== 'ready') return
    const selection = `${context}:${selectedNamespace}:${selectedHash}`
    if (appliedSelection.current === selection) return
    const group = groups.find((item) => item.name === selectedNamespace)
    if (!group || (group.entries && !group.entries.some((entry) => entry.hash === selectedHash))) return
    appliedSelection.current = selection
    setExpanded((current) => current.has(selectedNamespace) ? current : new Set(current).add(selectedNamespace))
  }, [context, groups, selectedHash, selectedNamespace, status])

  const scrollToSelection = useCallback(() => {
    if (clickedSelection.current === `${selectedNamespace}:${selectedHash}`) {
      clickedSelection.current = undefined
      return
    }
    const container = sidebar.current
    const row = container?.querySelector<HTMLElement>('[aria-current="true"]')
    if (!container || !row) return
    const bounds = container.getBoundingClientRect()
    const target = row.getBoundingClientRect()
    if (target.top < bounds.top || target.bottom > bounds.bottom) {
      container.scrollTo({ top: container.scrollTop + target.top - bounds.top - 16 })
    }
  }, [selectedNamespace, selectedHash])

  function toggle(name: string) {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
  }

  function select(namespace: string, hash: string) {
    clickedSelection.current = `${namespace}:${hash}`
    onSelect(namespace, hash)
  }

  return (
    <aside ref={sidebar} id="directory-sidebar" className="directory" aria-label={t('directory')}>
      <div className="directory-tools">
        <div className="filters">
          {filters.map((item) => (
            <Button
              key={item}
              variant="ghost"
              size="sm"
              className="filter"
              aria-pressed={filter === item}
              onClick={() => onFilter(item)}
            >
              {t(item)}
            </Button>
          ))}
        </div>
        {status === 'ready' && groups.length > 0 && (
          <button
            className="toggle-all"
            onClick={() =>
              setExpanded(expanded.size ? new Set() : new Set(groups.map((group) => group.name)))
            }
          >
            {t(expanded.size ? 'collapseAll' : 'expandAll')}
          </button>
        )}
      </div>
      {status === 'loading' && <div className="directory-empty" role="status">{t('loading')}</div>}
      {status === 'failed' && <DirectoryError onRetry={onRetry} />}
      {status === 'ready' && (
        <div className="groups">
          {groups.map((group) => {
            const open = expanded.has(group.name)
            const rowsProps = {
              game,
              namespace: group.name,
              selectedHash: selectedNamespace === group.name ? selectedHash : undefined,
              onSelect: select,
              onReady: scrollToSelection,
            }
            return (
              <div key={group.name} className="namespace-group">
                <button className="group-toggle" aria-expanded={open} onClick={() => toggle(group.name)}>
                  <i className={'mdi mdi-chevron-' + (open ? 'down' : 'right')} aria-hidden="true" />
                  <span className="group-name">{group.name}</span>
                  <span className="group-count">{group.count.toLocaleString(languageTag(locale))}</span>
                </button>
                {open && (group.entries
                  ? <NativeRows {...rowsProps} entries={group.entries} />
                  : <NamespaceRows {...rowsProps} />)}
              </div>
            )
          })}
        </div>
      )}
      {status === 'ready' && !groups.length && (search || filter !== 'all') && (
        <div className="directory-empty">
          <p>{t('noResults')}</p>
          <button onClick={onClear}>{t('clear')}</button>
        </div>
      )}
    </aside>
  )
}
