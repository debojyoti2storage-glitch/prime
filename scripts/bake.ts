// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { chromium } from '@playwright/test'
import sharp from 'sharp'
import { createServer } from 'vite'
import { packLight } from '../src/lib/light'
import { drawnSource, lightSource } from './bake-source'

const server = await createServer({ server: { port: 4171, strictPort: true }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({ channel: 'chromium', args: ['--ignore-gpu-blocklist'] })
const page = await browser.newPage()
await page.goto('http://localhost:4171/list?visit=no')
mkdirSync('src/assets/light', { recursive: true })
for (const name of ['day', 'evening', 'night', 'room']) {
  const text = await page.evaluate(async (name) => {
    const { bakeLight } = await import(/* @vite-ignore */ '/src/three/' + 'bake.ts')
    const bytes = new Uint8Array(await new Blob(bakeLight(name).levels).arrayBuffer())
    let out = ''
    for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192))
    return btoa(out)
  }, name)
  const file = gzipSync(packLight(new Float32Array(new Uint8Array(Buffer.from(text, 'base64')).buffer)), { level: 9 })
  writeFileSync(`src/assets/light/${name}.bin`, file)
  console.log(name, Math.round(file.length / 1024), 'KB')
}
writeFileSync('src/assets/light/source.txt', lightSource() + '\n')

rmSync('src/assets/drawn', { recursive: true, force: true })
mkdirSync('src/assets/drawn')
const patterns = await page.evaluate(async () => {
  const { bakeDrawn } = await import(/* @vite-ignore */ '/src/three/' + 'bake.ts')
  return (bakeDrawn() as { name: string; width: number; height: number; points: Uint8ClampedArray }[]).map(({ points, ...rest }) => {
    let out = ''
    for (let i = 0; i < points.length; i += 8192) out += String.fromCharCode(...points.subarray(i, i + 8192))
    return { ...rest, points: btoa(out) }
  })
})
const QUICK = /plaster-256|fabric|grain|knit|art|tartan|tv/
for (const { name, width, height, points } of patterns) {
  const exact = name.startsWith('street-facade')
  if (!exact && QUICK.test(name)) continue
  const { size } = await sharp(Buffer.from(points, 'base64'), { raw: { width, height, channels: 4 } }).webp(exact ? { lossless: true, effort: 6 } : { quality: 96, smartSubsample: true, effort: 6 }).toFile(`src/assets/drawn/${name}.webp`)
  console.log(name, Math.round(size / 1024), 'KB')
}
writeFileSync('src/assets/drawn/source.txt', drawnSource() + '\n')
await browser.close()
await server.close()
