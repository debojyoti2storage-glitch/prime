// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { existsSync, globSync, readFileSync } from 'node:fs'
import { defineConfig } from 'vitest/config'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { hiddenTexts, lockedData } from './scripts/protect'
import { launchBlockers } from './scripts/launch'
import { allPages, extraFiles, renderPage } from './scripts/pages'
import { projectElements, slimFiber } from './scripts/slim'
import { project, unitsFile } from './src/data'
import { turnBytes } from './src/lib/lock'

const base = process.env.SITE_BASE ?? '/'

const home = project.site.url && process.env.SITE_BASE ? `${project.site.url}/` : 'http://localhost/'
const host = new URL(home).hostname

const NOTICE = 'Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code.'

function version(): string {
  const hash = createHash('sha256')
  for (const f of [...globSync('src/**/*.{ts,tsx}'), ...globSync('data/*.json'), 'package-lock.json'].sort()) hash.update(readFileSync(f))
  return hash.digest('hex').slice(0, 12)
}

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
      const early = (...names: string[]) => Object.values(bundle).filter((f) => f.type === 'asset' && [...f.names, ...f.originalFileNames].some((n) => names.some((part) => n.includes(part)))).map((f) => base + f.fileName)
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
        preload: { explore: [...preload('Scene'), ...early('full.bin', 'assets/ground/', 'assets/drawn/street-')], inside: [...preload('InsideScene'), ...early('assets/light/room.bin', 'assets/drawn/rooms-')] },
      }
      const template = String(index.source).replace(/<!doctype html>/i, `$&\n<!-- ${NOTICE} -->`)
      for (const path of allPages()) {
        const source = renderPage(template, path, options)
        if (path === '/') index.source = source
        else this.emitFile({ type: 'asset', fileName: `${path.slice(1)}.html`, source })
      }
      this.emitFile({ type: 'asset', fileName: '404.html', source: renderPage(template, '/list', options) })
      for (const [fileName, source] of Object.entries(extraFiles(options))) this.emitFile({ type: 'asset', fileName, source })
    },
  }
}

function readyMade(): Plugin {
  const [name, id] = ['virtual:shapes', '\0virtual:shapes']
  let building = false
  return {
    name: 'ready-made-shapes',
    configResolved(c) {
      building = c.command === 'build'
    },
    resolveId: (source) => (source === name ? id : null),
    async load(asked) {
      if (asked !== id) return
      if (!building) return "export const full = ''; export const lite = ''; export const rooms = ''"
      const [{ readyShapes, readyRooms }, { pack }, { writeShapes }] = await Promise.all([import('./src/three/streetShapes'), import('./src/three/packShapes'), import('./src/lib/shapeFile')])
      const file = (name: string, things: unknown) => this.emitFile({ type: 'asset', name: `${name}.bin`, source: turnBytes(new Uint8Array(gzipSync(writeShapes(pack(things)), { level: 9 })), host) })
      return `export const full = import.meta.ROLLUP_FILE_URL_${file('full', readyShapes(false))}; export const lite = import.meta.ROLLUP_FILE_URL_${file('lite', readyShapes(true))}; export const rooms = import.meta.ROLLUP_FILE_URL_${file('rooms', readyRooms())}`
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
  define: process.env.NODE_ENV === 'production' || process.argv.includes('build') ? { __BUILD__: JSON.stringify(version()) } : {},
  plugins: [react(), readyMade(), slimThree(), lockedData(host), sitePages(), hiddenTexts(host, home, NOTICE)],
  test: { include: ['tests/**/*.test.ts'] },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      output: {
        postBanner: `/*! ${NOTICE} */`,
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
