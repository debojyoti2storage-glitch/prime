/*
 * Makes the pictures shown when a link is shared, from the site's own 3D views.
 * Build first, then: npm run share-images
 */
import { mkdirSync, statSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { project } from '../src/data'

const SHOTS = [
  { file: 'building', path: '/', line: '2 and 3 BHK flats' },
  { file: '2bhk', path: '/flat/7C/inside', line: '2 BHK flat' },
  { file: '3bhk', path: '/flat/7A/inside', line: '3 BHK flat' },
]
const { name, block, address, rera } = project

mkdirSync('public/share', { recursive: true })
const server = await preview({ preview: { port: 4186, strictPort: true } })
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  const context = await browser.newContext({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' })
  for (const { file, path, line } of SHOTS) {
    const page = await context.newPage()
    await page.goto(`http://localhost:4186${path}?quality=full`)
    await page.waitForFunction(() => (window as unknown as { __scene?: { settled(): boolean } }).__scene?.settled(), null, { timeout: 60_000 })
    await page.waitForTimeout(1500)
    await page.addStyleTag({
      content: `.explore > :not(.explore__canvas), .explore__canvas button, .room-tag { display: none !important }
        .card { position: fixed; z-index: 99; background: #fffffff2; color: #1f2328; border-radius: 16px; padding: 16px 24px; font: 26px/1.3 system-ui, sans-serif }
        .card b { display: block; font: 600 42px/1.15 Georgia, serif }`,
    })
    // WBRERA order 492-RERA/L-01/2023: number and website at the top right, at least a third of the size of the name.
    const reg = rera.number ? `<div class="card" style="right:32px;top:32px;font-size:22px">WBRERA ${rera.number} · ${rera.website.replace('https://', '')}</div>` : ''
    await page.evaluate(
      (html) => document.body.insertAdjacentHTML('beforeend', html),
      `<div class="card" style="left:32px;bottom:32px"><b>${name}</b>${line} · ${block}, ${address.locality}</div>` +
        `<div class="card" style="right:32px;bottom:32px;font-size:18px;padding:8px 14px">Artist's impression</div>${reg}`,
    )
    const out = `public/share/${file}.jpg`
    await page.screenshot({ path: out, type: 'jpeg', quality: 80 })
    console.log(`${out}: ${Math.round(statSync(out).size / 1024)} KB`)
    await page.close()
  }
  writeFileSync('public/share/registration.txt', `${rera.number ?? ''}\n`)
} finally {
  await browser.close()
  await server.close()
}
