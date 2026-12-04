import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import GitHubLink from '@/components/GitHubLink'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { gameLabels, games, languageTag, type Game } from '@/data/routes'
import { loadExport } from '@/data/natives'
import { downloadNatives } from '@/ts/exportNatives'
import { languageNames, useI18n, type Locale } from '@/i18n'
import './database-chrome.css'

interface DatabaseHeaderProps {
  game: Game
  search: string
  stats: { namespaces: number; natives: number; comments: number; known: number }
  ready: boolean
  directoryOpen: boolean
  onChangeGame: (game: string) => void
  onSearch: (value: string) => void
  onToggleDirectory: () => void
}

export default function DatabaseHeader({
  game,
  search,
  stats,
  ready,
  directoryOpen,
  onChangeGame,
  onSearch,
  onToggleDirectory,
}: DatabaseHeaderProps) {
  const { t, locale, setLocale } = useI18n()
  const sdkHeader = game === 'GTAVI-Xbox'
    ? import.meta.env.BASE_URL + 'data/' + game + '/natives.h'
    : undefined
  const exportLabel = t(sdkHeader ? 'headerDownload' : 'headerExport')
  const exportContents = (
    <>
      <i className="mdi mdi-download" aria-hidden="true" />
      <span className="export-full">{exportLabel}</span>
      <span className="export-short">natives.h</span>
    </>
  )
  const searchInput = useRef<HTMLInputElement>(null)
  const exportRequest = useRef<AbortController | null>(null)
  const [exportStatus, setExportStatus] = useState<'idle' | 'loading' | 'failed'>('idle')
  useEffect(() => () => exportRequest.current?.abort(), [game])

  async function exportGame() {
    if (exportRequest.current) return
    const request = new AbortController()
    exportRequest.current = request
    setExportStatus('loading')
    try {
      const records = await loadExport(game, request.signal)
      if (request.signal.aborted) return
      downloadNatives(records)
      setExportStatus('idle')
    } catch {
      if (!request.signal.aborted) setExportStatus('failed')
    } finally {
      exportRequest.current = null
    }
  }

  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark')
  const theme = dark ? 'dark' : 'light'
  const logo = `/native-db-gamepad-${theme}.png`
  const gameTitle = t(game)
  const formatNumber = (number: number) =>
    ready ? number.toLocaleString(languageTag(locale)) : '—'

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.setAttribute('href', logo)
  }, [theme, logo])

  useEffect(() => {
    const systemTheme = window.matchMedia('(prefers-color-scheme: dark)')
    let stored: string | null = null
    try {
      stored = localStorage.getItem('nativedb-theme')
    } catch {
      /* Follow system when storage is unavailable. */
    }
    setDark(stored === 'dark' || (stored !== 'light' && systemTheme.matches))
    const syncSystem = (event: MediaQueryListEvent) => {
      try {
        if (localStorage.getItem('nativedb-theme')) return
      } catch {
        /* Follow system. */
      }
      setDark(event.matches)
    }
    const focusSearch = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (
        event.key !== '/' ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        target?.closest('input, textarea, select, [contenteditable="true"]')
      )
        return
      event.preventDefault()
      searchInput.current?.focus()
    }
    systemTheme.addEventListener('change', syncSystem)
    window.addEventListener('keydown', focusSearch)
    return () => {
      systemTheme.removeEventListener('change', syncSystem)
      window.removeEventListener('keydown', focusSearch)
    }
  }, [])

  function toggleTheme() {
    const value = !dark
    setDark(value)
    try {
      localStorage.setItem('nativedb-theme', value ? 'dark' : 'light')
    } catch {
      /* Theme remains active for this session. */
    }
  }

  return (
    <header className="database-header">
      <div className="header-main">
        <div className="brand-group">
          <Button
            className="icon-button directory-toggle"
            aria-label={t('headerDirectory')}
            title={t('headerDirectory')}
            aria-expanded={directoryOpen}
            aria-controls="directory-sidebar"
            onClick={onToggleDirectory}
          >
            <i className="mdi mdi-menu" aria-hidden="true" />
          </Button>
          <Link className="brand" to={`/${locale}`} aria-label="Native DB">
            <img className="brand-icon" src={logo} width={32} height={32} alt="" />
            <span className="brand-text">
              <strong>Native DB</strong>
              <span>nativedb.aoe.top</span>
            </span>
          </Link>
          <select
            className="game-select"
            data-game={game}
            value={game}
            aria-label={t('headerGame')}
            onChange={(event) => onChangeGame(event.target.value)}
          >
            {games.map((id) => (
              <option key={id} value={id}>
                {gameLabels[id]}
              </option>
            ))}
          </select>
        </div>
        <form className="global-search" role="search" onSubmit={(event) => event.preventDefault()}>
          <i className="mdi mdi-magnify" aria-hidden="true" />
          <Input
            ref={searchInput}
            type="search"
            value={search}
            aria-label={t('headerSearch')}
            placeholder={t('headerSearchPlaceholder')}
            onChange={(event) => onSearch(event.target.value)}
          />
          <kbd aria-hidden="true">/</kbd>
        </form>
        <div className="utility-actions">
          <GitHubLink className="icon-button" />
          <Button
            className="icon-button"
            aria-label={t('headerTheme')}
            title={t('headerTheme')}
            onClick={toggleTheme}
          >
            <i
              className={`mdi ${dark ? 'mdi-white-balance-sunny' : 'mdi-weather-night'}`}
              aria-hidden="true"
            />
          </Button>
          <label className="language-control icon-button" title={t('headerLanguage')}>
            <i className="mdi mdi-translate" aria-hidden="true" />
            <select
              aria-label={t('headerLanguage')}
              value={locale}
              onChange={(event) => setLocale(event.target.value as Locale)}
            >
              {(Object.entries(languageNames) as [Locale, string][]).map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <Button
            asChild={Boolean(sdkHeader)}
            className="export-button"
            aria-label={exportLabel}
            disabled={exportStatus === 'loading'}
            aria-busy={exportStatus === 'loading'}
            title={exportLabel}
            onClick={sdkHeader ? undefined : exportGame}
          >
            {sdkHeader ? (
              <a href={sdkHeader} download="natives.h">{exportContents}</a>
            ) : exportContents}
          </Button>
        </div>
      </div>
      {exportStatus !== 'idle' && (
        <div className="export-status" role="status">
          {t('headerExport')} · {t(exportStatus)}
          {exportStatus === 'failed' && <button onClick={exportGame}>{t('retry')}</button>}
        </div>
      )}
      <div className="stats-strip">
        <div className="stats-inner">
          <strong className="game-title">{gameTitle}</strong>
          <span className="stats-separator" aria-hidden="true">
            |
          </span>
          <span>
            {t('headerNamespaces')}: <strong>{formatNumber(stats.namespaces)}</strong>
          </span>
          <span>
            {t('headerNatives')}: <strong>{formatNumber(stats.natives)}</strong>
          </span>
          <span>
            {t('headerComments')}: <strong>{formatNumber(stats.comments)}</strong>
          </span>
          <span>
            {t('headerKnown')}: <strong>{formatNumber(stats.known)}</strong>
          </span>
        </div>
      </div>
    </header>
  )
}
