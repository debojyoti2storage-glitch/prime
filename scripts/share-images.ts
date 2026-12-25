/*
 * Makes the pictures shown when a link is shared, and the cover shown while the 3D view loads, from the site's own 3D views.
 * Also the views from above on the printed pages. Build first, then: npm run share-images
 * (add `-- share`, `-- poster` or `-- print` for one kind only)
 */
import { mkdirSync, statSync, writeFileSync } from 'node:fs'
import { chromium, type Page } from '@playwright/test'
import { preview } from 'vite'
import { floorPlate, getType, project } from '../src/data'
import { shell } from '../src/lib/interior'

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
async function open(page: Page, path: string, more = '') {
  await page.goto(`http://localhost:4186${path}?quality=full&still=20&festive=no${more}`)
  await page.waitForFunction(() => {
    const s = (window as unknown as { __scene?: { settled(): boolean; refined(): boolean } }).__scene
    return s?.settled() && s.refined()
  }, null, { timeout: 400_000, polling: 1000 })
}

/** Turns a screenshot into the smaller WebP format. */
const toWebp = async (page: Page, png: Buffer, quality: number) => {
  const webp = await page.evaluate(async ({ data, quality }) => {
    const img = new Image()
    img.src = `data:image/png;base64,${data}`
    await img.decode()
    const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height })
    c.getContext('2d')!.drawImage(img, 0, 0)
    return c.toDataURL('image/webp', quality).split(',')[1]!
  }, { data: png.toString('base64'), quality })
  return Buffer.from(webp, 'base64')
}

mkdirSync('public/print', { recursive: true })
mkdirSync('public/share', { recursive: true })
mkdirSync('public/poster', { recursive: true })
const server = await preview({ preview: { port: 4186, strictPort: true } })
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  for (const { file, width, height, scale } of only && only !== 'poster' ? [] : COVERS) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, reducedMotion: 'reduce' })
    await open(page, '/')
    await page.addStyleTag({ content: '.explore > :not(.explore__canvas), .explore__canvas button, .poster { display: none !important }' })
    const out = `public/poster/${file}.webp`
    writeFileSync(out, await toWebp(page, await page.screenshot(), 0.72))
    console.log(`${out}: ${Math.round(statSync(out).size / 1024)} KB`)
    await page.close()
  }
  // The flats of every floor look the same from above, so the seventh floor stands for all.
  for (const slot of only && only !== 'print' ? [] : floorPlate.slots.filter((s) => !process.argv[3] || process.argv[3].includes(s.id)))
    for (const state of ['furnished', 'unfurnished']) {
      const page = await browser.newPage({ viewport: { width: 1300, height: 880 }, deviceScaleFactor: 1.5, reducedMotion: 'reduce' })
      await open(page, `/flat/7${slot.id}/inside`, state === 'furnished' ? '' : '&furnished=no')
      await page.addStyleTag({ content: '.explore > :not(.explore__canvas) { display: none !important }' })
      const parts = shell(getType(slot.type))
      const [x0, x1] = [Math.min(...parts.map((r) => r.minX)), Math.max(...parts.map((r) => r.maxX))]
      const [z0, z1] = [Math.min(...parts.map((r) => r.minZ)), Math.max(...parts.map((r) => r.maxZ))]
      const clip = await page.evaluate((corners) => {
        const { floorPos } = (window as unknown as { __scene: { floorPos(x: number, z: number): { x: number; y: number } } }).__scene
        const tags = [...document.querySelectorAll('.room-tag')].map((t) => t.getBoundingClientRect())
        const xs = [...corners.map(([x, z]) => floorPos(x!, z!).x), ...tags.flatMap((t) => [t.left, t.right])]
        const ys = tags.flatMap((t) => [t.top, t.bottom])
        const [left, top] = [Math.max(0, Math.min(...xs) - 60), Math.max(0, Math.min(...ys) - 24)]
        return { x: left, y: top, width: Math.min(innerWidth, Math.max(...xs) + 60) - left, height: Math.min(innerHeight, Math.max(...ys) + 24) - top }
      }, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]])
      const out = `public/print/${slot.id}-${state}.webp`
      writeFileSync(out, await toWebp(page, await page.screenshot({ clip }), 0.8))
      console.log(`${out}: ${Math.round(statSync(out).size / 1024)} KB`)
      await page.close()
    }
  const context = await browser.newContext({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' })
  for (const { file, path, line } of only && only !== 'share' ? [] : SHOTS) {
    const page = await context.newPage()
    await open(page, path)
    await page.addStyleTag({
      content: `.explore > :not(.explore__canvas), .explore__canvas button, .room-tag, .room-lines { display: none !important }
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
  if (!only || only === 'share') writeFileSync('public/share/registration.txt', `${rera.number ?? ''}\n`)
} finally {
  await browser.close()
  await server.close()
}
