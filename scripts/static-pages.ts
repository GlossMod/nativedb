import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import {
  gamePath,
  games,
  languageTag,
  locales,
  nativePath,
  nativeSignature,
  type Game,
  type Locale,
} from '../src/data/routes'
import en from '../src/i18n/en_US'
import zh from '../src/i18n/zh_CN'

interface Native {
  name: string
  return_type: string
  params: { type: string; name: string }[]
  comment: string
  variadic?: boolean
  jhash?: string
  gta_hash?: string
}
type Records = Record<string, Record<string, Native>>
const origin = 'https://nativedb.aoe.top'
const escape = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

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
export async function generateStaticPages(output: string, root: string) {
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
  function render(
    locale: Locale,
    game: Game,
    path: string,
    title: string,
    description: string,
    content: string,
    alternatePath: (locale: Locale) => string,
  ) {
    const alternate = locales
      .map(
        (lang) =>
          `<link rel="alternate" hreflang="${languageTag(lang)}" href="${escape(origin + alternatePath(lang))}">`,
      )
      .join('')
    const defaultLanguage = `<link rel="alternate" hreflang="x-default" href="${escape(origin + alternatePath('en'))}">`
    const fallback = `<div id="app"><main><h1>${escape(title)}</h1>${content}<p><a href="${gamePath(locale, game)}">Native DB</a></p></main></div>`
    return base
      .replace(/<html lang="[^"]*"/, `<html lang="${languageTag(locale)}"`)
      .replace(/<title>[^<]*<\/title>/, () => `<title>${escape(title)}</title>`)
      .replace(
        /<meta name="description" content="[^"]*">/,
        () => `<meta name="description" content="${escape(description)}">`,
      )
      .replace(
        /<link rel="canonical" href="[^"]*">/,
        () => `<link rel="canonical" href="${escape(origin + path)}">`,
      )
      .replace('</head>', `${alternate}${defaultLanguage}</head>`)
      .replace('<div id="app"></div>', () => fallback)
  }
  const messages = new Map<Locale, Record<string, string>>()
  for (const locale of locales)
    messages.set(
      locale,
      locale === 'en'
        ? en
        : locale === 'zh'
          ? zh
          : JSON.parse(
              await readFile(
                join(root, 'src/i18n/locales', locale + '.json'),
                'utf8',
              ),
            ),
    )
  for (const game of games) {
    const records: Records = JSON.parse(
      await readFile(join(root, 'public/data', game, 'natives.json'), 'utf8'),
    )
    const seen = new Set<string>()
    for (const [namespace, natives] of Object.entries(records)) {
      for (const native of Object.values(natives)) {
        const path = nativePath('en', game, namespace, native.name)
        if (seen.has(path)) throw new Error('Duplicate native route: ' + path)
        seen.add(path)
      }
    }
    for (const locale of locales) {
      const text = messages.get(locale)!
      const landing = gamePath(locale, game)
      const title = text[game] + ' - Native DB'
      const description = text.seoDescription.replace('{game}', text[game])
      await write(
        join(landing, 'index.html'),
        render(
          locale,
          game,
          landing,
          title,
          description,
          '<p>' + escape(description) + '</p>',
          (lang) => gamePath(lang, game),
        ),
      )
      pages++
      await addUrl(landing)
      let batch: Promise<void>[] = []
      for (const [namespace, natives] of Object.entries(records)) {
        for (const [hash, native] of Object.entries(natives)) {
          const path = nativePath(locale, game, namespace, native.name)
          const signature = nativeSignature(native)
          const title = `${namespace}::${native.name} · ${text[game]} - Native DB`
          const description = signature
          const content = [
            `<p>${escape(text[game] + ' / ' + namespace)}</p>`,
            `<pre><code>${escape(signature + ';')}</code></pre>`,
            `<dl><dt>Hash</dt><dd>${escape(hash)}</dd>`,
            native.jhash
              ? `<dt>JHash</dt><dd>${escape(native.jhash)}</dd>`
              : '',
            native.gta_hash
              ? `<dt>GTA hash</dt><dd>${escape(native.gta_hash)}</dd>`
              : '',
            '</dl>',
            native.comment
              ? `<pre style="white-space:pre-wrap">${escape(native.comment)}</pre>`
              : '',
          ].join('')
          batch.push(
            write(
              join(path, 'index.html'),
              render(locale, game, path, title, description, content, (lang) =>
                nativePath(lang, game, namespace, native.name),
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
