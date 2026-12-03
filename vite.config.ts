import { extname } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { games, isGame, type Game } from './src/data/routes'
import { createCatalog, createSearchIndex, databaseSource, readGameDatabase } from './scripts/database-data'
import { generateStaticPages, renderDevPage } from './scripts/static-pages'

function searchablePages(): Plugin {
  let output: string
  let root: string
  let basePath: string
  const databases = new Map<Game, Promise<INatives>>()
  function getDatabase(game: Game) {
    const cached = databases.get(game)
    if (cached) return cached
    const pending = readGameDatabase(root, game)
    databases.set(game, pending)
    void pending.catch(() => {
      if (databases.get(game) === pending) databases.delete(game)
    })
    return pending
  }
  return {
    name: 'localized-static-pages',
    configResolved(config) {
      output = config.build.outDir
      root = config.root
      basePath = config.base
    },
    configureServer(server) {
      const sources = new Map(games.map((game) => [databaseSource(root, game), game]))
      server.watcher.add([...sources.keys()])
      server.watcher.on('all', (_event, path) => {
        const game = sources.get(path)
        if (game) databases.delete(game)
      })
      server.middlewares.use(async (request, response, next) => {
        if (request.method !== 'GET' && request.method !== 'HEAD') return next()
        const path = new URL(request.url ?? '/', 'http://localhost').pathname
        if (!path.startsWith(basePath)) return next()
        const match = /^data\/([^/]+)\/(catalog|search|namespaces\/[^/]+)\.json$/.exec(path.slice(basePath.length))
        if (!match) return next()
        const [, game, file] = match
        try {
          if (!isGame(game)) {
            response.statusCode = 404
            response.end()
            return
          }
          const records = await getDatabase(game)
          const namespace = file.startsWith('namespaces/') ? decodeURIComponent(file.slice('namespaces/'.length)) : ''
          const data = file === 'catalog' ? createCatalog(records)
            : file === 'search' ? createSearchIndex(records)
              : Object.hasOwn(records, namespace) ? records[namespace] : undefined
          if (!data) {
            response.statusCode = 404
            response.end()
            return
          }
          response.setHeader('Content-Type', 'application/json; charset=utf-8')
          response.setHeader('Cache-Control', 'no-cache')
          response.end(request.method === 'HEAD' ? undefined : JSON.stringify(data))
        } catch (error) {
          next(error)
        }
      })
    },
    transformIndexHtml(html, context) {
      if (context.server) return renderDevPage(html, basePath, context.originalUrl ?? context.path, getDatabase, root)
    },
    configurePreviewServer(server) {
      server.middlewares.use((request, _response, next) => {
        if (request.method === 'GET' || request.method === 'HEAD') {
          const { pathname, search } = new URL(request.url ?? '/', 'http://localhost')
          if (pathname.startsWith(basePath) && !pathname.endsWith('/') && !extname(pathname)) {
            request.url = `${pathname}/index.html${search}`
          }
        }
        next()
      })
    },
    async writeBundle() {
      const result = await generateStaticPages(output, root, basePath)
      console.info(
        `Generated ${result.pages} static pages and ${result.sitemaps} sitemap shards (${Math.round(result.bytes / 1e6)} MB total).`,
      )
    },
  }
}

export default defineConfig(({ isPreview }) => ({
  appType: isPreview ? 'mpa' : 'spa',
  plugins: [react(), tailwindcss(), searchablePages()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
}))
