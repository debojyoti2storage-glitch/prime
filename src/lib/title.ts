import { getUnit, project, typeLabel } from '../data'

const PAGES: Record<string, string> = { list: 'All flats', shortlist: 'Shortlist', compare: 'Compare flats', enquire: 'Enquire' }

/** Title for the browser tab, so that bookmarks and history tell the flats apart. */
export function pageTitle(pathname: string): string {
  const [page = '', id] = pathname.split('/').filter(Boolean)
  const unit = page === 'flat' ? getUnit(id) : undefined
  const own = unit ? `Flat ${unit.id}, ${typeLabel(unit)}` : page === 'floor' && id ? `Floor ${id}` : PAGES[page]
  const site = `${project.name}, ${project.block}`
  return own ? `${own} · ${site}` : site
}
