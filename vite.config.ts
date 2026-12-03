import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { generateStaticPages } from './scripts/static-pages'

function searchablePages(): Plugin {
  let output: string
  let root: string
  return {
    name: 'localized-static-pages',
    apply: 'build',
    configResolved(config) {
      output = config.build.outDir
      root = config.root
    },
    async closeBundle() {
      const result = await generateStaticPages(output, root)
      console.info(
        `Generated ${result.pages} static pages and ${result.sitemaps} sitemap shards (${Math.round(result.bytes / 1e6)} MB total).`,
      )
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), searchablePages()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
})
