// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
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
import { lang, t } from '../lib/lang'

const inWords = new Intl.ListFormat(lang === 'en' ? 'en-IN' : lang, { type: 'conjunction' })

function heading(ids: string[]): string {
  if (ids.length === 0) return t('Enquire about {what}', { what: project.name })
  if (ids.length === 1) return t('Enquire about flat {id}', { id: ids[0]! })
  return ids.length <= 3 ? t('Enquire about flats {ids}', { ids: inWords.format(ids) }) : t('Enquire about {n} flats', { n: ids.length })
}

export function EnquirePage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [sent, setSent] = useState<Lead | null>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const ids = flatsFromParam(params.get('flats'))
  const units = useUnits()
  const flats = ids.flatMap((id) => units.find((u) => u.id === id) ?? [])

  useEffect(() => {
    if (sent) title.current?.focus()
  }, [sent])

  function remove(id: string) {
    const rest = ids.filter((x) => x !== id)
    void navigate({ search: rest.length ? `?flats=${rest.join(',')}` : '' }, { replace: true })
    title.current?.focus()
  }

  if (sent) {
    return (
      <main className="page enquire">
        <h1 ref={title} tabIndex={-1}>
          {t('Thank you, {name}', { name: sent.name })}
        </h1>
        <p>
          {t('Your enquiry about {what} has been sent.', {
            what: sent.flats.length === 0 ? project.name : t(sent.flats.length === 1 ? 'flat {ids}' : 'flats {ids}', { ids: inWords.format(sent.flats) }),
          })}
        </p>
        <div className="actions">
          <Link className="btn btn--primary" to="/">
            {t('Back to the building')}
          </Link>
          <Link className="btn" to="/list">
            {t('List of all flats')}
          </Link>
        </div>
        <LegalNote />
      </main>
    )
  }

  return (
    <main className="page enquire">
      <nav className="page-nav" aria-label={t('Back')}>
        <Link to="/">← {t('Building')}</Link>
        <Link to="/list">{t('List of all flats')}</Link>
      </nav>
      <h1 ref={title} tabIndex={-1}>
        {heading(ids)}
      </h1>
      <p className="muted enquire__sub">
        {t(project.block)}, {t(project.address.line)}, {t(project.address.locality)}
      </p>

      <div className="enquire__cols">
        <div className="enquire__main">
          <ChosenFlats flats={flats} onRemove={remove} />
          <OfferNote flats={flats} />
          <EnquiryForm flats={ids} onSent={setSent} />
        </div>
        <aside className="enquire__aside" aria-labelledby="other-ways">
          <h2 id="other-ways">{t('Or contact us directly')}</h2>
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
        <p>{t('This is a general enquiry. You can also ask about a certain flat.')}</p>
        <Link className="btn" to="/list">
          {t('Choose a flat from the list')}
        </Link>
      </div>
    )
  }
  const sold = flats.filter((u) => u.status === 'sold').map((u) => u.id)
  return (
    <>
      <ul className="chosen" aria-label={t('Chosen flats')}>
        {flats.map((u) => (
          <li key={u.id}>
            <strong>{u.id}</strong> <span className="muted">{typeLabel(u)}</span> <StatusBadge status={u.status} />
            <button type="button" aria-label={t('Remove flat {id}', { id: u.id })} onClick={() => onRemove(u.id)}>
              <span aria-hidden="true">×</span>
            </button>
          </li>
        ))}
      </ul>
      {sold.length > 0 && (
        <p>
          {sold.length === 1 ? t('Flat {id} is sold.', { id: sold[0]! }) : t('Flats {ids} are sold.', { ids: inWords.format(sold) })} {t('You can still ask about similar flats.')}
        </p>
      )}
    </>
  )
}
