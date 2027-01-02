// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { isPlaceholder, isSampleData, typeLabel } from '../data'
import type { Unit } from '../data/schema'
import { COMPASS_NAMES, formatSqft, ordinal } from '../lib/format'
import { MAX_COMPARE, similarAvailable, toggled } from '../lib/shortlist'
import { useShortlist } from '../state/shortlist'
import { useUnits } from '../state/staff'
import { LegalNote } from '../ui/LegalNote'
import { Price } from '../ui/Price'
import { SaveButton } from '../ui/SaveButton'
import { SampleTag, StatusBadge } from '../ui/StatusBadge'
import { t } from '../lib/lang'

export function ShortlistPage() {
  const ids = useShortlist((s) => s.ids)
  const clear = useShortlist((s) => s.clear)
  const restore = useShortlist((s) => s.restore)
  const [ticked, setTicked] = useState<string[] | null>(null)
  const [cleared, setCleared] = useState<string[]>([])
  const heading = useRef<HTMLHeadingElement>(null)
  const count = useRef(ids.length)

  useEffect(() => {
    if (ids.length < count.current && document.activeElement === document.body) heading.current?.focus({ preventScroll: true })
    count.current = ids.length
  }, [ids])

  const units = useUnits()
  const saved = ids.flatMap((id) => units.find((u) => u.id === id) ?? [])
  const chosen = ticked ? ids.filter((id) => ticked.includes(id)) : ids.slice(0, MAX_COMPARE)
  const full = chosen.length >= MAX_COMPARE
  const othersOff = full && saved.length > chosen.length

  return (
    <main className="page">
      <header className="page__head">
        <div>
          <h1 ref={heading} tabIndex={-1} className="shortlist__title">
            {t('Your shortlist')}
          </h1>
          <p className="muted">{t('Saved in this browser only. It will not show on your other devices.')}</p>
        </div>
        <nav className="actions shortlist__nav" aria-label={t('Find flats')}>
          <Link className="btn" to="/">
            {t('3D view')}
          </Link>
          <Link className="btn" to="/list">
            {t('List of all flats')}
          </Link>
        </nav>
      </header>

      {saved.length === 0 ? (
        <section className="blank-state">
          <p className="blank-state__heart" aria-hidden="true">
            ♡
          </p>
          <p>{t('You have not saved any flats yet. Tap the heart on a flat to keep it here.')}</p>
          {cleared.length > 0 && (
            <p>
              {t('Shortlist cleared.')}{' '}
              <button
                type="button"
                className="btn"
                onClick={() => {
                  restore(cleared)
                  setCleared([])
                }}
              >
                {t('Undo')}
              </button>
            </p>
          )}
          <p className="blank-state__links">
            <Link className="btn btn--primary" to="/">
              {t('Choose in the 3D view')}
            </Link>
            <Link className="btn" to="/list">
              {t('See the list')}
            </Link>
          </p>
        </section>
      ) : (
        <>
          <div className="shortlist__bar">
            {chosen.length >= 2 ? (
              <Link className="btn btn--primary" to={`/compare?flats=${chosen.join(',')}`}>
                {t('Compare {n} flats', { n: chosen.length })}
              </Link>
            ) : (
              <button type="button" className="btn btn--primary" disabled aria-describedby="compare-help">
                {t('Compare flats')}
              </button>
            )}
            <Link className="btn" to={`/enquire?flats=${ids.join(',')}`}>
              {ids.length === 1 ? t('Enquire about this flat') : t('Enquire about these flats')}
            </Link>
            <button
              type="button"
              className="btn shortlist__clear"
              onClick={() => {
                setCleared(ids)
                setTicked(null)
                clear()
              }}
            >
              {t('Clear shortlist')}
            </button>
          </div>
          <p id="compare-help" className="muted shortlist__help" role="status">
            {saved.length < 2
              ? t('Save one more flat to compare them side by side.')
              : chosen.length < 2
                ? t('Tick at least two flats to compare them.')
                : othersOff
                  ? t('You can compare up to three flats. Untick one to choose another.')
                  : ''}
          </p>

          <ul className="saved">
            {saved.map((u) => (
              <SavedFlat
                key={u.id}
                unit={u}
                ticked={chosen.includes(u.id)}
                off={full && !chosen.includes(u.id)}
                onTick={() => setTicked(toggled(chosen, u.id))}
              />
            ))}
          </ul>
        </>
      )}
      <LegalNote />
    </main>
  )
}

function SavedFlat({ unit, ticked, off, onTick }: { unit: Unit; ticked: boolean; off: boolean; onTick: () => void }) {
  const units = useUnits()
  const similar = unit.status === 'sold' ? similarAvailable(units, unit, 2) : []
  return (
    <li className={`saved__card${ticked ? ' is-ticked' : ''}`}>
      <div className="saved__head">
        <div>
          <h2 className="saved__title">
            <Link to={`/flat/${unit.id}`}>{t('Flat {id}', { id: unit.id })}</Link>
          </h2>
          <p className="muted saved__sub">
            {typeLabel(unit)} · {t('{nth} floor', { nth: ordinal(unit.floor), n: unit.floor })}
          </p>
        </div>
        <SaveButton id={unit.id} />
      </div>
      <StatusBadge status={unit.status} />
      {unit.status === 'sold' && (
        <p className="saved__sold">
          {t('This flat has been sold.')}
          {similar.length > 0 && (
            <span className="saved__similar">
              {t('Similar and available:')}
              {similar.map((s) => (
                <Link key={s.id} to={`/flat/${s.id}`} aria-label={t('Similar flat {id}', { id: s.id })}>
                  {s.id}
                </Link>
              ))}
            </span>
          )}
        </p>
      )}
      <dl className="facts saved__facts">
        <div>
          <dt>{t('Carpet area')} {isSampleData && unit.carpetArea !== null && <SampleTag>{t('Calculated')}</SampleTag>}</dt>
          <dd className="saved__area">{formatSqft(unit.carpetArea)}</dd>
        </div>
        <div>
          <dt>{t('Price')} {isSampleData && typeof unit.price === 'number' && <SampleTag />}</dt>
          <dd>
            <Price unit={unit} />
          </dd>
        </div>
        <div>
          <dt>{t('Facing')} {isPlaceholder('orientation.roadBearing') && <SampleTag>{t('To confirm')}</SampleTag>}</dt>
          <dd>{t(COMPASS_NAMES[unit.facing])}</dd>
        </div>
      </dl>
      <label className={`saved__tick${off ? ' is-off' : ''}`}>
        <input type="checkbox" checked={ticked} disabled={off} onChange={onTick} aria-label={t('Compare flat {id}', { id: unit.id })} aria-describedby={off ? 'compare-help' : undefined} />
        {t('Compare')}
      </label>
    </li>
  )
}
