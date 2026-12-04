import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { isNamedNative } from '@/data/database-format'
import { gameLabels, nativePath, type Game } from '@/data/routes'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useI18n } from '@/i18n'
import './native-inspector.css'

interface NativeInspectorProps {
  game: Game
  namespace: string
  hash: string
  native: INative
  related: { namespace: string; hash: string; name: string }[]
  onSelect: (namespace: string, hash: string) => void
}

const languages = [
  { id: 'cpp', name: 'C++' },
  { id: 'csharp', name: 'C#' },
  { id: 'lua', name: 'Lua' },
] as const

type SyntaxKind = 'keyword' | 'type' | 'function' | 'literal' | 'comment'
type SignaturePart = string | { kind: SyntaxKind; text: string }

function token(kind: SyntaxKind, text: string) {
  return { kind, text }
}

function signatureText(parts: SignaturePart[]) {
  return parts.map((part) => typeof part === 'string' ? part : part.text).join('')
}

function CopyIcon() {
  return <i className="mdi mdi-content-copy" aria-hidden="true" />
}

export function NativeInspector({
  game,
  namespace,
  hash,
  native,
  related,
  onSelect,
}: NativeInspectorProps) {
  const { t, locale } = useI18n()
  const [language, setLanguage] = useState('cpp')
  const [feedback, setFeedback] = useState('')
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const gameName = gameLabels[game]
  const name = native.name || hash
  const fullName = `${namespace}::${name}`
  const known = isNamedNative(native.name)
  const comment = (native.comment || '').trim()
  const firstLine = comment.split(/\r?\n/, 1)[0] || ''
  const summary = firstLine.length <= 240 ? firstLine : ''
  const notes = summary ? comment.slice(summary.length).trim() : comment
  const sdkMetadata = ([
    ['inspectorNameConfidence', native.name_confidence],
    ['inspectorHandlerRva', native.handler_rva],
    ['inspectorArgumentCells', native.argument_cells],
    ['inspectorResultCells', native.result_cells],
    ['inspectorParameterCells', native.parameter_cells && '[' + native.parameter_cells.join(', ') + ']'],
  ] as const).filter(([, value]) => value !== undefined)
  const isEllipsis = (param: IParams) =>
    param.name.trim() === '...' || param.type.trim() === '...'
  // RDR 2's variadic records already include { type: '', name: '...' }.
  const needsVariadicParameter = Boolean(native.variadic) && !native.params.some(isEllipsis)
  const parameters = needsVariadicParameter
    ? [...native.params, { type: '', name: '...' }]
    : native.params
  const parameterDeclarations: SignaturePart[] = []
  const argumentsList: string[] = []
  for (const [index, param] of parameters.entries()) {
    if (index > 0) parameterDeclarations.push(', ')
    const ellipsis = isEllipsis(param)
    const paramName = ellipsis ? '...' : param.name
    if (!ellipsis && param.type) {
      parameterDeclarations.push(token('type', param.type))
      if (paramName) parameterDeclarations.push(' ')
    }
    parameterDeclarations.push(paramName)
    argumentsList.push(paramName)
  }
  const metadata = [hash, native.jhash, native.build ? `b${native.build}` : '']
    .filter(Boolean)
    .join(' ')
  const argumentsSuffix = argumentsList.length ? `, ${argumentsList.join(', ')}` : ''
  const returnsValue = native.return_type !== 'void'
  const returnNote = `${t('inspectorReturn')}: ${native.return_type}`
  // These are explicit pseudocode calls: the database does not contain SDK bindings.
  const signatures: Record<string, SignaturePart[]> = {
    cpp: [
      token('keyword', 'static'), ' ', token('type', native.return_type), ' ',
      token('function', name), '(', ...parameterDeclarations, '); ', token('comment', `// ${metadata}`),
    ],
    csharp: [
      token('comment', `// ${returnNote}`), '\n',
      ...(returnsValue ? [token('keyword', 'var'), ' result = '] : []),
      token('function', 'InvokeNative'), '(', token('literal', hash), argumentsSuffix, ');',
    ],
    lua: [
      token('comment', `-- ${returnNote}`), '\n',
      ...(returnsValue ? [token('keyword', 'local'), ' result = '] : []),
      token('function', 'invoke_native'), '(', token('literal', `"${hash}"`), argumentsSuffix, ')',
    ],
  }

  useEffect(() => {
    setFeedback('')
    clearTimeout(feedbackTimer.current)
  }, [game, hash])
  useEffect(() => () => clearTimeout(feedbackTimer.current), [])

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setFeedback(t('inspectorCopied'))
    } catch {
      setFeedback(t('inspectorCopyFailed'))
    }
    clearTimeout(feedbackTimer.current)
    feedbackTimer.current = setTimeout(() => setFeedback(''), 3500)
  }

  return (
    <main className="native-inspector">
      <div className="metadata-row">
        <nav className="breadcrumbs" aria-label={t('inspectorPath')}>
          <span>{gameName}</span>
          <span aria-hidden="true">/</span>
          <span className="namespace">{namespace}</span>
          <span aria-hidden="true">/</span>
          <span className="crumb-name">{name}</span>
        </nav>
        <div className="badges">
          {native.build && <span className="badge build">Build b{native.build}+</span>}
          <span className={`badge${known ? '' : ' unidentified'}`}>
            {t(known ? 'inspectorNamed' : 'inspectorUnknown')}
          </span>
        </div>
      </div>

      <section className="function-header">
        <div className="title-row">
          <div className="title-name">
            <h1>{fullName}</h1>
            <Button
              variant="ghost"
              size="icon"
              className="icon-button"
              title={t('inspectorCopyName')}
              aria-label={t('inspectorCopyName')}
              onClick={() => void copy(fullName)}
            >
              <CopyIcon />
            </Button>
          </div>
          <div className="copy-actions">
            <Button
              variant="outline"
              className="hash-button"
              title={t('inspectorCopyHash')}
              onClick={() => void copy(hash)}
            >
              <CopyIcon />
              <span>{hash}</span>
            </Button>
          </div>
        </div>
        {summary && <p className="summary">{summary}</p>}
      </section>

      <section aria-label={t('inspectorSignature')}>
        <Tabs value={language} onValueChange={setLanguage}>
          <div className="signature-toolbar">
            <TabsList className="language-tabs" aria-label={t('inspectorBindings')}>
              {languages.map((item) => (
                <TabsTrigger key={item.id} value={item.id}>
                  {item.name}
                </TabsTrigger>
              ))}
            </TabsList>
            <Button
              variant="ghost"
              className="text-button"
              onClick={() => void copy(signatureText(signatures[language]))}
            >
              <CopyIcon />
              {t('inspectorCopySignature')}
            </Button>
          </div>
          {languages.map((item) => (
            <TabsContent key={item.id} value={item.id} className="signature-panel" tabIndex={0}>
              <pre>
                <code>
                  {signatures[item.id].map((part, index) =>
                    typeof part === 'string' ? part : (
                      <span key={index} className={`syntax-${part.kind}`}>{part.text}</span>
                    ),
                  )}
                </code>
              </pre>
            </TabsContent>
          ))}
        </Tabs>
        {language !== 'cpp' && <p className="binding-note">{t('inspectorPseudo')}</p>}
      </section>

      <div className="detail-cards">
        <article className="detail-card">
          <header>
            <h2>{t('inspectorParameters')}</h2>
            <p>{t('inspectorParametersHint')}</p>
          </header>
          <div className="parameter-list">
            {native.params.map((param, index) => (
              <div key={`${index}-${param.name}`} className="parameter">
                <div className="parameter-heading">
                  <code>{isEllipsis(param) ? '...' : param.name}</code>
                  {param.type && !isEllipsis(param) && (
                    <code className="type-badge">{param.type}</code>
                  )}
                </div>
              </div>
            ))}
            {!native.params.length && !needsVariadicParameter && (
              <p className="empty-note">{t('inspectorNoParameters')}</p>
            )}
            {needsVariadicParameter && <code className="variadic">...</code>}
          </div>
        </article>
        <article className="detail-card">
          <header>
            <h2>{t('inspectorNotes')}</h2>
            <p>{t('inspectorNotesHint')}</p>
          </header>
          <div className="return-type">
            <span>{t('inspectorReturn')}</span>
            <code>{native.return_type}</code>
          </div>
          {sdkMetadata.length > 0 && (
            <dl className="parameter-list">
              {sdkMetadata.map(([label, value]) => (
                <div className="return-type" key={label}>
                  <dt>{t(label)}</dt>
                  <dd><code>{value}</code></dd>
                </div>
              ))}
            </dl>
          )}
          {Boolean(native.unused) && (
            <p className="unused-note">
              <i className="mdi mdi-information-outline" aria-hidden="true" />{' '}
              {t('inspectorUnused')}
            </p>
          )}
          {notes && <div className="notes">{notes}</div>}
          {!comment && <p className="empty-note">{t('inspectorNoComment')}</p>}
        </article>
      </div>

      {(Boolean(native.old_names?.length) || native.gta_hash) && (
        <section className="record-metadata">
          {Boolean(native.old_names?.length) && (
            <div>
              <h2>{t('inspectorOldNames')}</h2>
              <ul className="old-names">
                {native.old_names?.map((oldName, index) => (
                  <li key={`${index}-${oldName}`}>
                    <code>{oldName}</code>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {native.gta_hash && (
            <div>
              <h2>{t('inspectorGtaHash')}</h2>
              <Button
                variant="outline"
                className="hash-button"
                title={t('inspectorCopyHash')}
                onClick={() => void copy(native.gta_hash!)}
              >
                <CopyIcon />
                <span>{native.gta_hash}</span>
              </Button>
            </div>
          )}
        </section>
      )}

      {Boolean(related.length) && (
        <section className="related">
          <h2>{t('inspectorRelated')}</h2>
          <div className="related-list">
            {related.map((item) => (
              <Button
                variant="outline"
                key={`${item.namespace}-${item.hash}`}
                asChild
              >
                <Link
                  to={nativePath(locale, game, item.namespace, item.name || item.hash)}
                  onClick={(event) => {
                    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                    onSelect(item.namespace, item.hash)
                  }}
                >
                  {item.namespace}::{item.name || item.hash}
                </Link>
              </Button>
            ))}
          </div>
        </section>
      )}
      {feedback && (
        <div className="clipboard-feedback" role="status" aria-live="polite">
          {feedback}
        </div>
      )}
    </main>
  )
}

export default NativeInspector
