/*
 * Makes the pictures shown when a link is shared, and the cover shown while the 3D view loads, from the site's own 3D views.
 * Build first, then: npm run share-images (add `-- share` or `-- poster` for one kind only)
 */
import { mkdirSync, statSync, writeFileSync } from 'node:fs'
import { chromium, type Page } from '@playwright/test'
import { preview } from 'vite'
import { project } from '../src/data'

const SHOTS = [
  { file: 'building', path: '/', line: '2 and 3 BHK flats' },
  { file: '2bhk', path: '/flat/7C/inside', line: '2 BHK flat' },
  { file: '3bhk', path: '/flat/7A/inside', line: '3 BHK flat' },
]
/** The first view as it stands on a phone and on a computer, so that the 3D view can take over unnoticed. */
const COVERS = [
  { file: 'phone', width: 390, height: 844, scale: 1.5 },
  { file: 'wide', width: 1440, height: 900, scale: 1 },
]
const { name, block, address, rera } = project
const only = process.argv[2]

/** Opens a view in full quality and waits for its finest picture. */
async function open(page: Page, path: string) {
  await page.goto(`http://localhost:4186${path}?quality=full&still=20`)
  await page.waitForFunction(() => {
    const s = (window as unknown as { __scene?: { settled(): boolean; refined(): boolean } }).__scene
    return s?.settled() && s.refined()
  }, null, { timeout: 400_000, polling: 1000 })
}

mkdirSync('public/share', { recursive: true })
mkdirSync('public/poster', { recursive: true })
const server = await preview({ preview: { port: 4186, strictPort: true } })
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  for (const { file, width, height, scale } of only === 'share' ? [] : COVERS) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, reducedMotion: 'reduce' })
    await open(page, '/')
    await page.addStyleTag({ content: '.explore > :not(.explore__canvas), .explore__canvas button, .poster { display: none !important }' })
    const png = (await page.screenshot()).toString('base64')
    const webp = await page.evaluate(async (data) => {
      const img = new Image()
      img.src = `data:image/png;base64,${data}`
      await img.decode()
      const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height })
      c.getContext('2d')!.drawImage(img, 0, 0)
      return c.toDataURL('image/webp', 0.72).split(',')[1]!
    }, png)
    const out = `public/poster/${file}.webp`
    writeFileSync(out, Buffer.from(webp, 'base64'))
    console.log(`${out}: ${Math.round(statSync(out).size / 1024)} KB`)
    await page.close()
  }
  const context = await browser.newContext({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' })
  for (const { file, path, line } of only === 'poster' ? [] : SHOTS) {
    const page = await context.newPage()
    await open(page, path)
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
  if (only !== 'poster') writeFileSync('public/share/registration.txt', `${rera.number ?? ''}\n`)
} finally {
  await browser.close()
  await server.close()
}
