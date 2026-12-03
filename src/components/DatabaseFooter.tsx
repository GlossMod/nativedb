import { useEffect, useState } from 'react'
import GitHubLink from '@/components/GitHubLink'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n'
import './database-chrome.css'

interface FriendLink {
  name: string
  url: string
}

export default function DatabaseFooter() {
  const { t } = useI18n()
  const [links, setLinks] = useState<FriendLink[]>([])
  const [opened, setOpened] = useState(false)
  const [pending, setPending] = useState(true)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setPending(true)
    setFailed(false)
    async function load() {
      try {
        const response = await fetch('https://api.aoe.top/api/friendly/links', {
          signal: controller.signal,
        })
        if (!response.ok) throw new Error('Links unavailable')
        const result: unknown = await response.json()
        setLinks(
          Array.isArray(result)
            ? result.filter((link): link is FriendLink =>
                Boolean(
                  link &&
                  typeof link.name === 'string' &&
                  typeof link.url === 'string' &&
                  /^https?:\/\//i.test(link.url),
                ),
              )
            : [],
        )
      } catch {
        if (!controller.signal.aborted) setFailed(true)
      } finally {
        if (!controller.signal.aborted) setPending(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [attempt])

  return (
    <footer className="database-footer">
      <div className="footer-inner">
        <div className="footer-bar">
          <div className="footer-info">
            <span>Native DB &nbsp; {t('database')}</span>
            <span>© {new Date().getFullYear()} {t('copyright')}</span>
            <a
              href="https://beian.miit.gov.cn/"
              target="_blank"
              rel="noopener noreferrer"
              lang="zh-CN"
            >
              湘ICP备2021011453号-1
            </a>
          </div>
          <div className="footer-actions">
            <GitHubLink />
            <Button
              aria-expanded={opened}
              aria-controls="friend-links"
              onClick={() => setOpened(!opened)}
            >
              {t('links')}
              {links.length > 0 ? ` (${links.length})` : ''}
              <i
                className={`mdi ${opened ? 'mdi-chevron-up' : 'mdi-chevron-down'}`}
                aria-hidden="true"
              />
            </Button>
          </div>
        </div>
        {opened && (
          <div id="friend-links" className="friend-links">
            {pending ? (
              <span role="status">{t('linksLoading')}</span>
            ) : failed ? (
              <>
                <span role="status">{t('linksFailed')}</span>
                <Button onClick={() => setAttempt((value) => value + 1)}>{t('retry')}</Button>
              </>
            ) : !links.length ? (
              <span>{t('linksEmpty')}</span>
            ) : (
              links.map((link) => (
                <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer">
                  {link.name}
                </a>
              ))
            )}
          </div>
        )}
      </div>
    </footer>
  )
}
