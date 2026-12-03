import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import {
  gamePath,
  games,
  isGame,
  isLocale,
  languageTag,
  locales,
  nativePath,
  nativeSignature,
  type Game,
  type Locale,
} from '../src/data/routes'
import en from '../src/i18n/en_US'
import zh from '../src/i18n/zh_CN'
import {
  createCatalog,
  createSearchIndex,
  databasePath,
  firstNative,
  namespacePath,
  readGameDatabase,
  type NativeRecord,
} from './database-data'

const origin = 'https://nativedb.aoe.top'
const escape = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

async function readMessages(root: string, locale: Locale): Promise<Record<string, string>> {
  if (locale === 'en') return en
  if (locale === 'zh') return zh
  return JSON.parse(await readFile(join(root, 'src/i18n/locales', locale + '.json'), 'utf8'))
}

interface PageRoute {
  locale: Locale
  game: Game
  path: string
  namespace?: string
  name?: string
}

function parsePageRoute(path: string): PageRoute | undefined {
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent)
  if (!parts.length || (parts.length === 1 && parts[0] === 'index.html')) {
    return { locale: 'en', game: 'GTAV', path: '/' }
  }
  const [locale, ...segments] = parts
  if (!isLocale(locale)) return
  const game = segments.length === 1 || segments.length === 3
    ? segments.shift()?.toUpperCase()
    : 'GTAV'
  if (!isGame(game) || (segments.length !== 0 && segments.length !== 2)) return
  const [namespace, name] = segments
  return { locale, game, namespace, name, path: namespace && name
    ? nativePath(locale, game, namespace, name)
    : gamePath(locale, game) }
}

function renderPage(
  base: string,
  basePath: string,
  route: PageRoute,
  text: Record<string, string>,
  record?: NativeRecord,
) {
  const { locale, game, path } = route
  const title = route.name && record
    ? `${record.namespace}::${record.native.name} · ${text[game]} - Native DB`
    : `${text[game]} - Native DB`
  const description = route.name && record
    ? nativeSignature(record.native)
    : text.seoDescription.replace('{game}', text[game])
  const alternatePath = (language: Locale) => route.name && record
    ? nativePath(language, game, record.namespace, record.native.name)
    : gamePath(language, game)
  const alternate = [...locales.map((lang) => [languageTag(lang), alternatePath(lang)]),
    ['x-default', alternatePath('en')]]
    .map(([lang, href]) => `<link rel="alternate" hreflang="${lang}" href="${escape(origin + href)}">`)
    .join('')

  const dataPath = basePath + databasePath(game)
  const preloads = ['catalog.json', ...(record ? [namespacePath(record.namespace)] : [])]
    .map((file) => `<link rel="preload" as="fetch" href="${escape(dataPath + file)}" crossorigin>`)
    .join('')
  const payload = record
    ? JSON.stringify({ game, ...record }).replace(/</g, '\\u003c')
    : ''
  const bootstrap = payload ? `<script id="native-bootstrap" type="application/json">${payload}</script>` : ''

  const content = record ? renderNative(record, text[game]) : `<h1>${escape(title)}</h1><p>${escape(description)}</p>`
  const fallback =
    `<div id="app"><header class="database-header"><div class="header-main"><a class="brand" href="${gamePath(locale, game)}">Native DB</a></div></header>` +
    `<div class="workspace"><main class="native-inspector" style="grid-column:-2/-1">${content}</main></div></div>`
  return base
    .replace(/<html lang="[^"]*"/, `<html lang="${languageTag(locale)}"`)
    .replace(/<title>[^<]*<\/title>/, () => path === '/' ? '<title>Native DB</title>' : `<title>${escape(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, (tag) => path === '/'
      ? tag
      : `<meta name="description" content="${escape(description)}">`)
    .replace(/<link rel="canonical" href="[^"]*">/, () => `<link rel="canonical" href="${escape(origin + path)}">`)
    .replace(/<meta charset="[^"]*">/, (tag) => tag + preloads)
    .replace('</head>', () => `${alternate}${bootstrap}</head>`)
    .replace('<div id="app"></div>', () => fallback)
}

function renderNative({ namespace, hash, native }: NativeRecord, gameName: string) {
  const comment = native.comment.trim()
  const firstLine = comment.split(/\r?\n/, 1)[0]
  const summary = firstLine.length <= 240 ? firstLine : ''
  const notes = summary ? comment.slice(summary.length).trim() : comment
  return [
    `<div class="breadcrumbs">${escape(gameName)} / <span class="namespace">${escape(namespace)}</span></div>`,
    '<div class="function-header"><div class="title-row">',
    `<h1>${escape(`${namespace}::${native.name}`)}</h1><code class="hash-button">${escape(hash)}</code></div>`,
    summary ? `<p class="summary">${escape(summary)}</p>` : '',
    '</div>',
    `<div class="signature-panel"><pre><code>${escape(nativeSignature(native) + ';')}</code></pre></div>`,
    native.jhash || native.gta_hash
      ? '<div class="breadcrumbs">' + [
          native.jhash ? `<span>JHash <code>${escape(native.jhash)}</code></span>` : '',
          native.gta_hash ? `<span>GTA hash <code>${escape(native.gta_hash)}</code></span>` : '',
        ].join('') + '</div>'
      : '',
    notes ? `<div class="notes">${escape(notes)}</div>` : '',
  ].join('')
}

export async function renderDevPage(
  template: string,
  basePath: string,
  url: string,
  getDatabase: (game: Game) => Promise<INatives>,
  root: string,
) {
  const path = new URL(url, origin).pathname
  if (!path.startsWith(basePath)) return
  const route = parsePageRoute(path.slice(basePath.length))
  if (!route) return
  const [records, text] = await Promise.all([getDatabase(route.game), readMessages(root, route.locale)])
  if (!route.name || !route.namespace) return renderPage(template, basePath, route, text, firstNative(records))
  const natives = records[route.namespace]
  const entry = Object.entries(natives ?? {}).find(([, native]) => native.name === route.name)
  if (!entry) return
  return renderPage(template, basePath, route, text, { namespace: route.namespace, hash: entry[0], native: entry[1] })
}

async function directoryBytes(directory: string): Promise<number> {
  let total = 0
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    total += entry.isDirectory()
      ? await directoryBytes(path)
      : (await stat(path)).size
  }
  return total
}

/** Write incrementally: at most 16 page strings and one sitemap shard are retained. */
export async function generateStaticPages(outDir: string, root: string, basePath: string) {
  const output = resolve(root, outDir)
  const base = await readFile(join(output, 'index.html'), 'utf8')
  let bytes = await directoryBytes(output)
  let pages = 0
  async function write(path: string, text: string) {
    bytes += Buffer.byteLength(text)
    await mkdir(dirname(join(output, path)), { recursive: true })
    await writeFile(join(output, path), text)
  }
  let sitemapEntries: string[] = []
  const sitemapNames: string[] = []
  async function flushSitemap() {
    if (!sitemapEntries.length) return
    const name = `sitemap-${sitemapNames.length + 1}.xml`
    await write(
      name,
      '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        sitemapEntries.join('') +
        '</urlset>',
    )
    sitemapNames.push(name)
    sitemapEntries = []
  }
  async function addUrl(path: string) {
    sitemapEntries.push('<url><loc>' + escape(origin + path) + '</loc></url>')
    if (sitemapEntries.length >= 5000) await flushSitemap()
  }
  const messages = await Promise.all(locales.map(async (locale) => ({
    locale,
    text: await readMessages(root, locale),
  })))
  for (const game of games) {
    const records = await readGameDatabase(root, game)
    const seen = new Set<string>()
    for (const [namespace, natives] of Object.entries(records)) {
      for (const native of Object.values(natives)) {
        const path = nativePath('en', game, namespace, native.name)
        if (seen.has(path)) throw new Error('Duplicate native route: ' + path)
        seen.add(path)
      }
    }
    const dataPath = databasePath(game)
    await write(dataPath + 'catalog.json', JSON.stringify(createCatalog(records)))
    for (const [namespace, natives] of Object.entries(records)) {
      await write(dataPath + namespacePath(namespace), JSON.stringify(natives))
    }
    await write(dataPath + 'search.json', JSON.stringify(createSearchIndex(records)))

    const first = firstNative(records)
    if (game === 'GTAV') {
      bytes -= Buffer.byteLength(base)
      await write('index.html', renderPage(base, basePath, { locale: 'en', game, path: '/' }, en, first))
      pages++
    }
    for (const { locale, text } of messages) {
      const landing = gamePath(locale, game)
      await write(
        join(landing, 'index.html'),
        renderPage(base, basePath, { locale, game, path: landing }, text, first),
      )
      pages++
      await addUrl(landing)
      let batch: Promise<void>[] = []
      for (const [namespace, natives] of Object.entries(records)) {
        for (const [hash, native] of Object.entries(natives)) {
          const path = nativePath(locale, game, namespace, native.name)
          batch.push(
            write(
              join(path, 'index.html'),
              renderPage(base, basePath, { locale, game, path, namespace, name: native.name }, text,
                { namespace, hash, native },
              ),
            ),
          )
          pages++
          await addUrl(path)
          if (batch.length === 16) {
            await Promise.all(batch)
            batch = []
          }
        }
      }
      await Promise.all(batch)
    }
  }
  await flushSitemap()
  await write(
    'sitemap.xml',
    '<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      sitemapNames
        .map(
          (name) => '<sitemap><loc>' + origin + '/' + name + '</loc></sitemap>',
        )
        .join('') +
      '</sitemapindex>',
  )
  await write('404.html', base)
  return { pages, sitemaps: sitemapNames.length, bytes }
}
