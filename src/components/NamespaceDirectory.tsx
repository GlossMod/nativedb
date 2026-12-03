import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import type { NamespaceGroup, NativeFilter } from '@/data/natives'
import { languageTag, nativePath, type Game } from '@/data/routes'
import { useI18n } from '@/i18n'
import './namespace-directory.css'

interface Props {
  game: Game
  groups: NamespaceGroup[]
  search: string
  filter: NativeFilter
  selectedNamespace?: string
  selectedHash?: string
  onFilter: (filter: NativeFilter) => void
  onSelect: (namespace: string, hash: string) => void
  onClear: () => void
}

const filters: NativeFilter[] = ['all', 'known', 'commented']

export function NamespaceDirectory({
  game,
  groups,
  search,
  filter,
  selectedNamespace,
  selectedHash,
  onFilter,
  onSelect,
  onClear,
}: Props) {
  const { t, locale } = useI18n()
  const sidebar = useRef<HTMLElement>(null)
  const clickedSelection = useRef<string | undefined>(undefined)
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    const open = search.trim() ? groups : groups.slice(0, 1)
    setExpanded(new Set(open.map((group) => group.name)))
    sidebar.current?.scrollTo({ top: 0 })
  }, [groups, search])

  useEffect(() => {
    if (!selectedNamespace || !selectedHash) return
    const group = groups.find((group) => group.name === selectedNamespace)
    if (!group?.entries.some((entry) => entry.hash === selectedHash)) return
    setExpanded((current) =>
      current.has(selectedNamespace) ? current : new Set(current).add(selectedNamespace),
    )
    const selection = `${selectedNamespace}:${selectedHash}`
    if (clickedSelection.current === selection) {
      clickedSelection.current = undefined
      return
    }
    const frame = requestAnimationFrame(() => {
      const container = sidebar.current
      const row = container?.querySelector<HTMLElement>('[aria-current="true"]')
      if (!container || !row) return
      const bounds = container.getBoundingClientRect()
      const target = row.getBoundingClientRect()
      if (target.top < bounds.top || target.bottom > bounds.bottom) {
        container.scrollTo({ top: container.scrollTop + target.top - bounds.top - 16 })
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [groups, selectedHash, selectedNamespace])

  function toggle(name: string) {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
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
        {groups.length > 0 && (
          <button
            className="toggle-all"
            onClick={() =>
              setExpanded(expanded.size ? new Set() : new Set(groups.map((g) => g.name)))
            }
          >
            {t(expanded.size ? 'collapseAll' : 'expandAll')}
          </button>
        )}
      </div>
      <div className="groups">
        {groups.map((group) => {
          const open = expanded.has(group.name)
          return (
            <div key={group.name} className="namespace-group">
              <button
                className="group-toggle"
                aria-expanded={open}
                onClick={() => toggle(group.name)}
              >
                <i className={'mdi mdi-chevron-' + (open ? 'down' : 'right')} aria-hidden="true" />
                <span className="group-name">{group.name}</span>
                <span className="group-count">
                  {group.entries.length.toLocaleString(languageTag(locale))}
                </span>
              </button>
              {open && (
                <ul className="native-list">
                  {group.entries.map(({ hash, native }) => (
                    <li key={hash}>
                      <Link
                        to={nativePath(locale, game, group.name, native.name || hash)}
                        className="native-row"
                        aria-current={
                          (selectedNamespace === group.name && selectedHash === hash) || undefined
                        }
                        title={native.name + ' · ' + hash}
                        onClick={(event) => {
                          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                          clickedSelection.current = `${group.name}:${hash}`
                          onSelect(group.name, hash)
                        }}
                      >
                        <span>{native.name}</span>
                        <code>{hash.length > 10 ? hash.slice(0, 10) + '…' : hash}</code>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}
      </div>
      {!groups.length && (search || filter !== 'all') && (
        <div className="directory-empty">
          <p>{t('noResults')}</p>
          <button onClick={onClear}>{t('clear')}</button>
        </div>
      )}
    </aside>
  )
}
