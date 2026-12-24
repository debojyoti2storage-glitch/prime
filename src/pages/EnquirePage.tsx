import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { project, typeLabel } from '../data'
import type { Unit } from '../data/schema'
import type { Lead } from '../lib/enquiry'
import { flatsFromParam } from '../lib/shortlist'
import { useUnits } from '../state/staff'
import { ContactButtons } from '../ui/ContactButtons'
import { EnquiryForm } from '../ui/EnquiryForm'
import { LegalNote } from '../ui/LegalNote'
import { OfferNote } from '../ui/OfferNote'
import { StatusBadge } from '../ui/StatusBadge'

const inWords = new Intl.ListFormat('en-IN', { type: 'conjunction' })

function heading(ids: string[]): string {
  if (ids.length === 0) return `Enquire about ${project.name}`
  if (ids.length === 1) return `Enquire about flat ${ids[0]}`
  return ids.length <= 3 ? `Enquire about flats ${inWords.format(ids)}` : `Enquire about ${ids.length} flats`
}

export function EnquirePage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [sent, setSent] = useState<Lead | null>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const ids = flatsFromParam(params.get('flats'))
  const units = useUnits()
  const flats = ids.flatMap((id) => units.find((u) => u.id === id) ?? [])

  // The form has gone, so take keyboard and screen-reader users to the thank-you.
  useEffect(() => {
    if (sent) title.current?.focus()
  }, [sent])

  function remove(id: string) {
    const rest = ids.filter((x) => x !== id)
    // Not setSearchParams: it would turn the commas into %2C.
    void navigate({ search: rest.length ? `?flats=${rest.join(',')}` : '' }, { replace: true })
    title.current?.focus()
  }

  if (sent) {
    return (
      <main className="page enquire">
        <h1 ref={title} tabIndex={-1}>
          Thank you, {sent.name}
        </h1>
        <p>
          Your enquiry about {sent.flats.length ? `flat${sent.flats.length > 1 ? 's' : ''} ${inWords.format(sent.flats)}` : project.name} has been
          sent.
        </p>
        <div className="actions">
          <Link className="btn btn--primary" to="/">
            Back to the building
          </Link>
          <Link className="btn" to="/list">
            List of all flats
          </Link>
        </div>
        <LegalNote />
      </main>
    )
  }

  return (
    <main className="page enquire">
      <nav className="page-nav" aria-label="Back">
        <Link to="/">← Building</Link>
        <Link to="/list">List of all flats</Link>
      </nav>
      <h1 ref={title} tabIndex={-1}>
        {heading(ids)}
      </h1>
      <p className="muted enquire__sub">
        {project.block}, {project.address.line}, {project.address.locality}
      </p>

      <div className="enquire__cols">
        <div className="enquire__main">
          <ChosenFlats flats={flats} onRemove={remove} />
          <OfferNote flats={flats} />
          <EnquiryForm flats={ids} onSent={setSent} />
        </div>
        <aside className="enquire__aside" aria-labelledby="other-ways">
          <h2 id="other-ways">Or contact us directly</h2>
          <ContactButtons flats={flats} />
        </aside>
      </div>
      <LegalNote />
    </main>
  )
}

function ChosenFlats({ flats, onRemove }: { flats: Unit[]; onRemove: (id: string) => void }) {
  if (flats.length === 0) {
    return (
      <div className="enquire__general">
        <p>This is a general enquiry. You can also ask about a certain flat.</p>
        <Link className="btn" to="/list">
          Choose a flat from the list
        </Link>
      </div>
    )
  }
  const sold = flats.filter((u) => u.status === 'sold').map((u) => u.id)
  return (
    <>
      <ul className="chosen" aria-label="Chosen flats">
        {flats.map((u) => (
          <li key={u.id}>
            <strong>{u.id}</strong> <span className="muted">{typeLabel(u)}</span> <StatusBadge status={u.status} />
            <button type="button" aria-label={`Remove flat ${u.id}`} onClick={() => onRemove(u.id)}>
              <span aria-hidden="true">×</span>
            </button>
          </li>
        ))}
      </ul>
      {sold.length > 0 && (
        <p>
          {sold.length === 1 ? `Flat ${sold[0]} is` : `Flats ${inWords.format(sold)} are`} sold. You can still ask about similar flats.
        </p>
      )}
    </>
  )
}
