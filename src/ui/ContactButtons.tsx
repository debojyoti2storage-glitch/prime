import { project } from '../data'
import type { Unit } from '../data/schema'
import { siteRoot } from '../lib/env'
import { enquiryText, whatsappLink } from '../lib/enquiry'

export function CallLinks() {
  const { phones } = project.contacts
  if (phones.length === 0) return null
  return (
    <p className="calls">
      <span>Call</span>
      {phones.map((phone) => (
        <a key={phone} href={`tel:${phone.replace(/\s/g, '')}`} aria-label={`Call ${phone}`}>
          {phone}
        </a>
      ))}
    </p>
  )
}

/** WhatsApp with a ready-made message about these flats (none = general), and the phone numbers. */
export function ContactButtons({ flats }: { flats: Unit[] }) {
  const link = whatsappLink(project.contacts.whatsapp, enquiryText(flats, siteRoot()))
  return (
    <div className="contact">
      {link ? (
        <a className="btn" href={link} target="_blank" rel="noreferrer">
          WhatsApp us
        </a>
      ) : (
        <button type="button" className="btn contact__off" disabled>
          WhatsApp number not added yet
        </button>
      )}
      <CallLinks />
    </div>
  )
}
