import { describe, expect, it } from 'vitest'
import { allPages, extraFiles, pageInfo, renderPage } from '../scripts/pages'

const TEMPLATE = `<!doctype html><html><head><meta name="description" content="old" /><title>old</title><link rel="stylesheet" href="/assets/a.css" /></head><body><div id="root"></div></body></html>`
const render = (path: string, over = {}) =>
  renderPage(TEMPLATE, path, { site: 'https://example.in', open: false, preload: { explore: ['/assets/S.js'], inside: ['/assets/I.js'] }, ...over })

describe('a page for every address', () => {
  it('covers the building, every floor, every flat and the views inside', () => {
    const paths = allPages()
    for (const p of ['/', '/list', '/shortlist', '/compare', '/enquire', '/floor/11', '/flat/7C', '/flat/7C/inside', '/flat/7C/walk', '/flat/7C/plan', '/flat/1F1']) expect(paths, p).toContain(p)
    // A divided flat has no drawing, so it has no views inside.
    expect(paths).not.toContain('/flat/1F1/walk')
    expect(new Set(paths).size).toBe(paths.length)
    // Cloudflare takes at most 1,000 files by drag and drop.
    expect(paths.length).toBeLessThan(500)
  })

  it('says which flat it is, without the price or status, which go out of date', () => {
    const { title, description } = pageInfo('/flat/7C')
    expect(title).toBe('Flat 7C, 2 BHK · Shyam Residency Prime, Block 2B')
    expect(description).toMatch(/7th floor.*576 sq ft carpet area.*40 sq ft balcony.*south-west/i)
    expect(description).toMatch(/artist.s impression/i)
    for (const path of allPages()) {
      const p = pageInfo(path)
      expect(p.title + p.description, path).not.toMatch(/₹|lakh|sold|on hold|available now|null|undefined/i)
    }
    expect(pageInfo('/flat/1F1').description).not.toMatch(/sq ft/)
  })

  it('carries the tags WhatsApp and Facebook read, with whole addresses', () => {
    const html = render('/flat/7A/walk')
    expect(html).toContain('<title>Flat 7A, 3 BHK · Shyam Residency Prime, Block 2B</title>')
    expect(html).toContain('<meta property="og:url" content="https://example.in/flat/7A/walk" />')
    expect(html).toContain('<meta property="og:image" content="https://example.in/share/3bhk.jpg" />')
    expect(render('/flat/7C')).toContain('https://example.in/share/2bhk.jpg')
    expect(render('/')).toContain('https://example.in/share/building.jpg')
    expect(html.match(/name="description"/g)).toHaveLength(1)
  })

  it('leaves out whole addresses while the site has none', () => {
    const html = render('/', { site: null })
    expect(html).toContain('og:title')
    expect(html).not.toMatch(/og:image|og:url|canonical/)
  })

  it('stays out of search engines until nothing blocks the launch', () => {
    expect(render('/')).toContain('<meta name="robots" content="noindex" />')
    expect(render('/', { open: true })).not.toContain('noindex')
  })

  it('shows a picture of the building before any code has run, in the size the screen needs', () => {
    const html = render('/', { base: '/prime/' })
    expect(html).toContain('<source media="(max-width: 700px)" srcset="/prime/poster/phone.webp" />')
    expect(html).toContain('src="/prime/poster/wide.webp"')
    expect(html).toContain('fetchpriority="high"')
    // Rooms are not the building, and the list needs no picture.
    for (const path of ['/list', '/flat/7A/walk']) expect(render(path), path).not.toContain('/poster/')
  })

  it('shows the name at once, and fetches 3D early only where it is used', () => {
    expect(render('/')).toMatch(/<div id="root">.*Shyam Residency Prime.*Loading 3D view/s)
    expect(render('/')).toContain('<link rel="modulepreload" crossorigin href="/assets/S.js" />')
    expect(render('/flat/7A/walk')).toContain('/assets/I.js')
    expect(render('/list')).not.toMatch(/modulepreload|3D view/)
    expect(render('/flat/7A/plan')).not.toContain('modulepreload')
  })
})

describe('files for the host', () => {
  it('send older flat links on to the new name', () => {
    expect(extraFiles({ site: null, open: false })['_redirects']).toMatch(/^\/flat\/703 \/flat\/7C 301$/m)
  })
  it('give search engines a site map only once the site is open', () => {
    expect(extraFiles({ site: 'https://example.in', open: false })['sitemap.xml']).toBeUndefined()
    const files = extraFiles({ site: 'https://example.in', open: true })
    expect(files['sitemap.xml']).toContain('<loc>https://example.in/flat/7C</loc>')
    expect(files['robots.txt']).toContain('Sitemap: https://example.in/sitemap.xml')
  })
})
