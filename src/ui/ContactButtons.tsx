// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { project } from '../data'
import type { Unit } from '../data/schema'
import { siteRoot } from '../lib/env'
import { enquiryText, whatsappLink } from '../lib/enquiry'
import { t } from '../lib/lang'

export function CallLinks() {
  const { phones } = project.contacts
  if (phones.length === 0) return null
  return (
    <p className="calls">
      <span>{t('Call')}</span>
      {phones.map((phone) => (
        <a key={phone} href={`tel:${phone.replace(/\s/g, '')}`} aria-label={t('Call {phone}', { phone })}>
          {phone}
        </a>
      ))}
    </p>
  )
}

export function ContactButtons({ flats }: { flats: Unit[] }) {
  const link = whatsappLink(project.contacts.whatsapp, enquiryText(flats, siteRoot()))
  return (
    <div className="contact">
      {link ? (
        <a className="btn" href={link} target="_blank" rel="noreferrer">
          {t('WhatsApp us')}
        </a>
      ) : (
        <button type="button" className="btn contact__off" disabled>
          {t('WhatsApp number not added yet')}
        </button>
      )}
      <CallLinks />
    </div>
  )
}
