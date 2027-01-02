// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { project } from '../data'
import type { Unit } from '../data/schema'
import { priceText, whatsappLink } from '../lib/enquiry'
import { siteRoot } from '../lib/env'
import { formatINR } from '../lib/format'
import { useStaff } from '../state/staff'
import { t } from '../lib/lang'

export function Price({ unit }: { unit: Unit }) {
  if (!project.pricing.show || unit.price === null) return t('Price on request')
  if (unit.price !== 'locked') return formatINR(unit.price)
  const blur = (
    <span className="price-hidden__blur" aria-hidden="true">
      ₹ 00.00 lakh
    </span>
  )
  const link = unit.status !== 'sold' && whatsappLink(project.contacts.whatsapp, priceText(unit, siteRoot()))
  if (!link)
    return (
      <span className="price-hidden">
        {blur}
        <span className="sr-only">{t('Hidden. Ask us for the price.')}</span>
      </span>
    )
  return (
    <a className="price-hidden" href={link} target="_blank" rel="noreferrer" title={t('Ask on WhatsApp')}>
      {blur}
      <span className="price-hidden__ask">
        {t('Get price')}
        <span className="sr-only"> {t('of flat {id} on WhatsApp', { id: unit.id })}</span>
      </span>
    </a>
  )
}

export function StaffButton({ children }: { children: string }) {
  const ask = useStaff((s) => s.ask)
  return (
    <button type="button" className="btn staff-btn" onClick={() => ask(true)}>
      <span aria-hidden="true">🔒</span> {children}
    </button>
  )
}
