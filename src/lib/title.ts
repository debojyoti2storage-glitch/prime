// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { getUnit, project, typeLabel } from '../data'
import { t } from './lang'

const PAGES: Record<string, string> = { list: 'All flats', shortlist: 'Shortlist', compare: 'Compare flats', enquire: 'Enquire', pictures: 'Realistic pictures' }

export function pageTitle(pathname: string): string {
  const [page = '', id] = pathname.split('/').filter(Boolean)
  const unit = page === 'flat' ? getUnit(id) : undefined
  const own = unit ? `${t('Flat {id}', { id: unit.id })}, ${typeLabel(unit)}` : page === 'floor' && id ? t('Floor {n}', { n: id }) : PAGES[page] && t(PAGES[page])
  const site = `${project.name}, ${t(project.block)}`
  return own ? `${own} · ${site}` : site
}
