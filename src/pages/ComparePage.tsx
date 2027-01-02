// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { flatIdFrom, project } from '../data'
import { siteRoot } from '../lib/env'
import { flatsFromParam, MAX_COMPARE } from '../lib/shortlist'
import { useUnits } from '../state/staff'
import { CompareTable } from '../ui/CompareTable'
import { LegalNote } from '../ui/LegalNote'
import { t } from '../lib/lang'

export function ComparePage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const param = params.get('flats')
  const named = flatsFromParam(param)
  const ids = flatsFromParam(param, MAX_COMPARE)
  const units = useUnits()
  const flats = ids.flatMap((id) => units.find((u) => u.id === id) ?? [])
  const unknown = (param ?? '').split(',').filter((s) => s.trim() && !flatIdFrom(s.trim())).length

  const leftOut = [
    named.length > MAX_COMPARE && t('The link had more than three flats, so only the first three are shown.'),
    unknown > 0 && (unknown === 1 ? t('One flat in the link was not found.') : t('{n} flats in the link were not found.', { n: unknown })),
  ].filter(Boolean)

  const path = (list: string[]) => `/compare?flats=${list.join(',')}`

  return (
    <main className="page">
      <header className="page__head">
        <div>
          <h1>{t('Compare flats')}</h1>
          <p className="muted">
            {project.name} · {t(project.block)}
          </p>
        </div>
        <div className="actions shortlist__nav">
          {flats.length >= 2 && <ShareLink key={ids.join()} url={siteRoot() + path(ids)} />}
          <Link className="btn" to="/shortlist">
            {t('Your shortlist')}
          </Link>
        </div>
      </header>

      {leftOut.length > 0 && (
        <p className="notice" role="note">
          {leftOut.join(' ')}
        </p>
      )}

      {flats.length >= 2 ? (
        <CompareTable flats={flats} onRemove={(id) => void navigate(path(ids.filter((x) => x !== id)))} />
      ) : (
        <section className="blank-state">
          <p>
            {t('Choose at least two flats to compare them side by side.')}
            {flats[0] && ` ${t('So far there is only flat {id}.', { id: flats[0].id })}`}
          </p>
          <p className="blank-state__links">
            <Link className="btn btn--primary" to="/list">
              {t('Choose from the list')}
            </Link>
            <Link className="btn" to="/shortlist">
              {t('Open your shortlist')}
            </Link>
          </p>
        </section>
      )}
      <LegalNote />
    </main>
  )
}

function ShareLink({ url }: { url: string }) {
  const [result, setResult] = useState<'none' | 'copied' | 'show'>('none')
  const canShare = typeof navigator.share === 'function'

  const send = async () => {
    if (canShare) {
      try {
        await navigator.share({ title: t('Flats at {place}', { place: `${project.name}, ${t(project.block)}` }), url })
        return
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setResult('copied')
    } catch {
      setResult('show')
    }
  }

  return (
    <div className="share">
      <button type="button" className="btn" onClick={() => void send()}>
        {canShare ? t('Share') : t('Copy link')}
      </button>
      <span className="share__said" role="status">
        {result === 'copied' && `✓ ${t('Link copied')}`}
      </span>
      {result === 'show' && (
        <label className="share__link">
          {t('Link to this comparison: copy it from here')}
          <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
        </label>
      )}
    </div>
  )
}
