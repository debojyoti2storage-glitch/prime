// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { readFileSync } from 'node:fs'
import { flatIdFrom, floors, getType, getUnit, isDivided, project, typeLabel, units } from '../src/data'
import { COMPASS_NAMES, formatSqft, ordinal } from '../src/lib/format'
import { pageTitle } from '../src/lib/title'
import { INTRO } from '../src/ui/introMarkup'

const EARLY =
  readFileSync('src/styles/intro.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/ ?([{};]) ?/g, '$1') +
  '.explore,.explore__canvas{position:fixed;inset:0;background:#f6f4ef}.topbar,.nearby,.poster{visibility:hidden}'

const VIEWS = ['inside', 'walk', 'plan', 'realistic']
const place = `${project.name}, ${project.block}, ${project.address.locality}`

export function allPages(): string[] {
  return [
    ...['/', '/list', '/shortlist', '/compare', '/enquire', '/pictures'],
    ...floors.map((f) => `/floor/${f}`),
    ...units.flatMap((u) => [`/flat/${u.id}`, ...(isDivided(u) ? [] : VIEWS.map((v) => `/flat/${u.id}/${v}`))]),
  ]
}

interface PageInfo {
  title: string
  description: string
  image: 'building' | '2bhk' | '3bhk'
  scene: 'explore' | 'inside' | 'picture' | null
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
      description: `${typeLabel(unit)} on the ${ordinal(unit.floor)} floor${area}, facing ${COMPASS_NAMES[unit.facing].toLowerCase()}. ${place}. Artist's impression.`,
      image: isDivided(unit) ? 'building' : type.id === '3BHK' ? '3bhk' : '2bhk',
      scene: view === 'plan' ? null : view === 'realistic' ? 'picture' : view ? 'inside' : 'explore',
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
  site: string | null
  open: boolean
  preload: { explore: string[]; inside: string[] }
  base?: string
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

function shell(info: PageInfo, base: string): string {
  const poster =
    info.scene === 'explore'
      ?
        `<script>(function(h){var t=h<6||h>18?'-night':h>16?'-evening':'';document.write('<picture class="poster"><source media="(max-width: 700px)" srcset="${base}poster/phone'+t+'.webp" /><img src="${base}poster/wide'+t+'.webp" alt="" fetchpriority="high" /></picture>')})(new Date().getHours())</script>`
      : ''
  const { name, block, address, contacts } = project
  const calls = contacts.phones.map((p) => `<a href="tel:${p.replace(/\s/g, '')}">${p}</a>`).join(' · ')
  const help = `<p>${esc(info.title)}</p><p>This site needs JavaScript. For the list of flats please call ${calls}.</p>`
  if (!info.scene) return `<main class="page"><h1>${esc(name)} · ${esc(block)}</h1><noscript>${help}</noscript></main>`
  return (
    `<div class="explore${info.scene === 'inside' ? ' inside' : ''}">${info.scene === 'explore' ? '<div class="nearby"></div>' : ''}<header class="topbar"><div class="brand brand--logo"><img src="${base}logo-mark.svg" alt="" width="35" height="32" />` +
    `<span><span class="brand__name">${esc(name)}</span><span class="brand__sub">${esc(block)} · ${esc(address.locality)}</span></span></div></header>` +
    `<div class="explore__canvas">${poster}<div class="intro" role="status" aria-label="${esc(name)}">${INTRO}</div><noscript><style>.intro{display:none}</style><div class="loading"><div class="loading__failed">${help}</div></div></noscript></div></div>`
  )
}

const AI_BOTS = ['GPTBot', 'ClaudeBot', 'CCBot', 'Google-Extended', 'PerplexityBot', 'Bytespider', 'Amazonbot', 'Applebot-Extended', 'meta-externalagent']

function early(f: string): string {
  if (f.endsWith('.webp') || /\/room-[^/]*\.bin$/.test(f)) return `<link rel="preload" as="fetch" crossorigin fetchpriority="low" href="${f}" />`
  if (!f.endsWith('.bin')) return `<link rel="modulepreload" crossorigin fetchpriority="low" href="${f}" />`
  return `<script>try{if(localStorage.shapes!=='${f}')document.head.append(Object.assign(document.createElement('link'),{rel:'preload',as:'fetch',crossOrigin:'',fetchPriority:'low',href:'${f}'}))}catch{}</script>`
}

export function renderPage(template: string, path: string, { site, open, preload, base = '/' }: RenderOptions): string {
  const info = pageInfo(path)
  const url = site && site + (path === '/' ? '/' : path)
  const og = (property: string, content: string) => `<meta property="og:${property}" content="${esc(content)}" />`
  const head = [
    `<meta name="description" content="${esc(info.description)}" />`,
    `<meta name="robots" content="${open ? '' : 'noindex, '}noai, noimageai" />`,
    ...AI_BOTS.map((name) => `<meta name="${name}" content="noindex, nofollow" />`),
    '<meta name="tdm-reservation" content="1" />',
    '<meta name="copyright" content="(c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted to copy or reuse this site, its code, plans or pictures." />',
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
    ...(info.scene && info.scene !== 'picture' ? preload[info.scene] : []).map(early),
    ...(info.scene ? [`<style>${EARLY}</style>`] : []),
  ].join('\n    ')
  const styles = info.scene ? (template.match(/<link rel="stylesheet"[^>]*>/g) ?? []).join('') : ''
  return template
    .replace(/<link rel="stylesheet"[^>]*>/g, (link) => (styles ? '' : link))
    .replace(/<meta\s+name="description"[^>]*>/, () => head)
    .replace(/<title>.*?<\/title>/s, () => `<title>${esc(info.title)}</title>`)
    .replace(/<noscript>.*?<\/noscript>/s, '')
    .replace('<div id="root"></div>', () => `<div id="root">${shell(info, base)}</div>${styles}`)
}

export function extraFiles({ site, open }: Pick<RenderOptions, 'site' | 'open'>): Record<string, string> {
  const old = floors.flatMap((f) =>
    [1, 2, 3, 4, 5, 6, 7, 8].flatMap((n) => {
      const id = flatIdFrom(`${f}0${n}`)
      return id ? [`/flat/${f}0${n} /flat/${id} 301`] : []
    }),
  )
  const files: Record<string, string> = { _redirects: old.join('\n') + '\n' }
  if (site && open) {
    const urls = allPages().filter((p) => !/^\/(shortlist|compare|enquire)|\/(inside|walk|plan|realistic)$/.test(p))
    files['sitemap.xml'] =
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      urls.map((p) => `<url><loc>${site}${p}</loc></url>`).join('\n') +
      '\n</urlset>\n'
    files['robots.txt'] = `${AI_BOTS.map((name) => `User-agent: ${name}\n`).join('')}Disallow: /\n\nUser-agent: *\nAllow: /\nSitemap: ${site}/sitemap.xml\n`
  }
  return files
}
