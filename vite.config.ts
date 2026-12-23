import { existsSync, readFileSync } from 'node:fs'
import { defineConfig } from 'vitest/config'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { launchBlockers } from './scripts/launch'
import { allPages, extraFiles, renderPage } from './scripts/pages'
import { projectElements, slimFiber } from './scripts/slim'
import { project, unitsFile } from './src/data'

/** The site is served from a folder on GitHub Pages; `npm run publish-site` sets this. */
const base = process.env.SITE_BASE ?? '/'

/** Writes one HTML page per address, once the files have their final names. */
function sitePages(): Plugin {
  return {
    name: 'site-pages',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const index = bundle['index.html']
      if (index?.type !== 'asset') return this.error('index.html is missing from the build')
      const chunks = Object.values(bundle).filter((f) => f.type === 'chunk')
      const entry = new Set(chunks.filter((c) => c.isEntry).flatMap((c) => [c.fileName, ...c.imports]))
      const preload = (name: string) => {
        const chunk = chunks.find((c) => c.isDynamicEntry && c.name === name)
        if (!chunk) return this.error(`the 3D file ${name} is missing from the build`)
        return [chunk.fileName, ...chunk.imports].filter((f) => !entry.has(f)).map((f) => base + f)
      }
      const label = 'public/share/registration.txt'
      const blockers = launchBlockers({
        project,
        units: unitsFile,
        today: new Date().toISOString().slice(0, 10),
        shareImagesFor: (existsSync(label) && readFileSync(label, 'utf8').trim()) || null,
      })
      const options = {
        site: project.site.url,
        open: blockers.length === 0,
        base,
        preload: { explore: preload('Scene'), inside: preload('InsideScene') },
      }
      const template = String(index.source)
      for (const path of allPages()) {
        const source = renderPage(template, path, options)
        if (path === '/') index.source = source
        else this.emitFile({ type: 'asset', fileName: `${path.slice(1)}.html`, source })
      }
      // Hosts show this for addresses they do not know; the app then finds the right page, e.g. for /flat/7c.
      this.emitFile({ type: 'asset', fileName: '404.html', source: renderPage(template, '/list', options) })
      for (const [fileName, source] of Object.entries(extraFiles(options))) this.emitFile({ type: 'asset', fileName, source })
    },
  }
}

function slimThree(): Plugin {
  return {
    name: 'slim-three',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (!/@react-three[\\/]fiber.*react-three-fiber\.esm\.js/.test(id)) return
      const slim = slimFiber(code, projectElements())
      if (!slim) this.warn('React Three Fiber has changed: the 3D library is sent whole. See scripts/slim.ts.')
      return slim ? { code: slim, map: null } : null
    },
  }
}

export default defineConfig({
  base,
  plugins: [react(), slimThree(), sitePages()],
  test: { include: ['tests/**/*.test.ts'] },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      output: {
        // Libraries keep their own files, so that a price change does not make visitors fetch them again.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|scheduler|zustand|use-sync-external-store)[\\/]/, priority: 2 },
            { name: 'three', test: /node_modules/, priority: 1 },
          ],
        },
      },
    },
  },
})
