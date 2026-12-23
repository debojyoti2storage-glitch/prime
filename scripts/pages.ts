/**
 * Writes a real HTML page for every address of the site.
 * WhatsApp and Facebook read the title and picture of a shared link without running any JavaScript,
 * and a visitor sees the name of the project before the 3D files have arrived.
 */
import { flatIdFrom, floors, getType, getUnit, isDivided, project, typeLabel, units } from '../src/data'
import { COMPASS_NAMES, formatSqft, ordinal } from '../src/lib/format'
import { pageTitle } from '../src/lib/title'

const VIEWS = ['inside', 'walk', 'plan']
const place = `${project.name}, ${project.block}, ${project.address.locality}`

export function allPages(): string[] {
  return [
    ...['/', '/list', '/shortlist', '/compare', '/enquire'],
    ...floors.map((f) => `/floor/${f}`),
    ...units.flatMap((u) => [`/flat/${u.id}`, ...(isDivided(u) ? [] : VIEWS.map((v) => `/flat/${u.id}/${v}`))]),
  ]
}

interface PageInfo {
  title: string
  description: string
  image: 'building' | '2bhk' | '3bhk'
  /** Which 3D view the page opens with. */
  scene: 'explore' | 'inside' | null
}

export function pageInfo(path: string): PageInfo {
  const [page = '', id, view] = path.split('/').filter(Boolean)
  const title = pageTitle(path)
  const unit = page === 'flat' ? getUnit(id) : undefined
  if (unit) {
    const type = getType(unit.type === '1BHK' ? '2BHK' : unit.type)
    const area = isDivided(unit) ? '' : `, ${formatSqft(unit.carpetArea)} carpet area plus ${formatSqft(unit.verandahArea)} balcony`
    return {
      title,
      // No price or status: a shared link keeps its preview long after they have changed.
      description: `${typeLabel(unit)} on the ${ordinal(unit.floor)} floor${area}, facing ${COMPASS_NAMES[unit.facing].toLowerCase()}. ${place}. Artist's impression.`,
      image: isDivided(unit) ? 'building' : type.id === '3BHK' ? '3bhk' : '2bhk',
      scene: view === 'plan' ? null : view ? 'inside' : 'explore',
    }
  }
  return {
    title,
    description: `2 and 3 BHK flats at ${place}. See the building in 3D, walk through the flats and enquire. Artist's impression.`,
    image: 'building',
    scene: page === '' || page === 'floor' ? 'explore' : null,
  }
}

export interface RenderOptions {
  /** Public address without a slash at the end, or null while unknown. */
  site: string | null
  /** False keeps search engines away. */
  open: boolean
  /** 3D files to fetch early, for each kind of 3D view. */
  preload: { explore: string[]; inside: string[] }
  /** Folder the site is served from, with slashes at both ends. */
  base?: string
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/** What the visitor sees until the page's own code runs, and for good if it never does. */
function shell(info: PageInfo, base: string): string {
  // The same picture as in src/ui/Poster.tsx, so that nothing jumps when the app takes over.
  const poster =
    info.scene === 'explore'
      ? `<picture class="poster"><source media="(max-width: 700px)" srcset="${base}poster/phone.webp" /><img src="${base}poster/wide.webp" alt="" fetchpriority="high" /></picture>`
      : ''
  const { name, block, address, contacts } = project
  const calls = contacts.phones.map((p) => `<a href="tel:${p.replace(/\s/g, '')}">${p}</a>`).join(' · ')
  const noscript = `<noscript><p>${esc(info.title)}</p><p>This site needs JavaScript. For the list of flats please call ${calls}.</p></noscript>`
  if (!info.scene) return `<main class="page"><h1>${esc(name)} · ${esc(block)}</h1><p class="muted">Loading…</p>${noscript}</main>`
  return (
    `<div class="explore"><header class="topbar"><div class="brand brand--logo"><img src="${base}logo-mark.png" alt="" width="35" height="32" />` +
    `<span><span class="brand__name">${esc(name)}</span><span class="brand__sub">${esc(block)} · ${esc(address.locality)}</span></span></div></header>` +
    `<div class="explore__canvas">${poster}<div class="loading"><div class="loading__failed"><span class="loading__note">Loading 3D view…</span>${noscript}</div></div></div></div>`
  )
}

export function renderPage(template: string, path: string, { site, open, preload, base = '/' }: RenderOptions): string {
  const info = pageInfo(path)
  const url = site && site + (path === '/' ? '/' : path)
  const og = (property: string, content: string) => `<meta property="og:${property}" content="${esc(content)}" />`
  const head = [
    `<meta name="description" content="${esc(info.description)}" />`,
    ...(open ? [] : ['<meta name="robots" content="noindex" />']),
    ...[og('type', 'website'), og('site_name', project.name), og('title', info.title), og('description', info.description)],
    ...(url && site
      ? [
          `<link rel="canonical" href="${esc(url)}" />`,
          og('url', url),
          og('image', `${site}/share/${info.image}.jpg`),
          og('image:width', '1200'),
          og('image:height', '630'),
          og('image:alt', `Artist's impression, ${place}`),
          '<meta name="twitter:card" content="summary_large_image" />',
        ]
      : []),
    ...(info.scene ? preload[info.scene] : []).map((f) => `<link rel="modulepreload" crossorigin href="${f}" />`),
  ].join('\n    ')
  return template
    .replace(/<meta\s+name="description"[^>]*>/, () => head)
    .replace(/<title>.*?<\/title>/s, () => `<title>${esc(info.title)}</title>`)
    .replace(/<noscript>.*?<\/noscript>/s, '')
    .replace('<div id="root"></div>', () => `<div id="root">${shell(info, base)}</div>`)
}

/** Small files that hosts and search engines look for. */
export function extraFiles({ site, open }: Pick<RenderOptions, 'site' | 'open'>): Record<string, string> {
  // Links from before the flats got letters: /flat/703 is now 7C.
  const old = floors.flatMap((f) =>
    [1, 2, 3, 4, 5, 6, 7, 8].flatMap((n) => {
      const id = flatIdFrom(`${f}0${n}`)
      return id ? [`/flat/${f}0${n} /flat/${id} 301`] : []
    }),
  )
  const files: Record<string, string> = { _redirects: old.join('\n') + '\n' }
  if (site && open) {
    const urls = allPages().filter((p) => !/^\/(shortlist|compare|enquire)|\/(inside|walk|plan)$/.test(p))
    files['sitemap.xml'] =
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      urls.map((p) => `<url><loc>${site}${p}</loc></url>`).join('\n') +
      '\n</urlset>\n'
    files['robots.txt'] = `User-agent: *\nAllow: /\nSitemap: ${site}/sitemap.xml\n`
  }
  return files
}
