// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { Link } from 'react-router'
import { getSlot, getType, isDivided, isPlaceholder, typeLabel, isSampleData, project } from '../data'
import type { Unit, UnitType } from '../data/schema'
import { COMPASS_NAMES, formatRoomSize, formatSqft, formatSqm, ordinal } from '../lib/format'
import { rateNote } from '../lib/liveUnits'
import { similarAvailable } from '../lib/shortlist'
import { useStaff, useUnits } from '../state/staff'
import { BookingPanel, StaleNote } from './Booking'
import { ContactButtons } from './ContactButtons'
import { OfferNote } from './OfferNote'
import { Price } from './Price'
import { PrintButton } from './PrintButton'
import { SaveButton } from './SaveButton'
import { ShareButton } from './ShareButton'
import { SampleTag, StatusBadge } from './StatusBadge'
import { t } from '../lib/lang'

export function FlatDetails({ unit, headingLevel = 2, show3d = true }: { unit: Unit; headingLevel?: 1 | 2; show3d?: boolean }) {
  const drawn = getType(getSlot(unit.position).type)
  const divided = isDivided(unit)
  const sold = unit.status === 'sold'
  const note = rateNote(unit, useStaff((s) => s.prices))
  const H = headingLevel === 1 ? 'h1' : 'h2'

  return (
    <div className="flat-details">
      <div className="flat-details__head">
        <H className="flat-details__title">
          {t('Flat {id}', { id: unit.id })} <span className="muted">· {typeLabel(unit)}</span>
        </H>
        <PrintButton key={unit.id} id={unit.id} />
        <StatusBadge status={unit.status} />
      </div>
      <p className="flat-details__sub">
        {t('{nth} floor', { nth: ordinal(unit.floor), n: unit.floor })} · {t(project.block)}
      </p>

      <div className="actions actions--top">
        {show3d && !divided && (
          <>
            <Link className="btn" to={`/flat/${unit.id}/inside`}>
              {t('See inside')}
            </Link>
            <Link className="btn" to={`/flat/${unit.id}/walk`}>
              {t('Walk through')}
            </Link>
          </>
        )}
        <SaveButton id={unit.id} />
        {!divided && (
          <Link className="btn" to={`/flat/${unit.id}/plan`}>
            {t('Sun in this flat')}
          </Link>
        )}
      </div>
      {show3d && !divided && (
        <p className="fine">
          {t('Rooms can be seen furnished or')} <Link to={`/flat/${unit.id}/inside?furnished=no`}>{t('unfurnished')}</Link>{t('.')}
        </p>
      )}

      <StaleNote />
      {sold && <SoldNote unit={unit} />}
      {divided && (
        <p className="flat-details__note">
          {t('This {type} is one half of the {whole} flat {id}, divided for its buyer. Its layout and areas will be shown when the drawing is ready.', { type: typeLabel(unit), whole: drawn.label, id: `${unit.floor}${unit.position}` })}
        </p>
      )}
      <OfferNote flats={[unit]} />

      <dl className="facts">
        <div>
          <dt>{t('Carpet area')} {isSampleData && unit.carpetArea !== null && <SampleTag>{t('Calculated')}</SampleTag>}</dt>
          <dd>
            {formatSqft(unit.carpetArea)} {unit.carpetArea !== null && <span className="muted">({formatSqm(unit.carpetArea)})</span>}
          </dd>
        </div>
        <div>
          <dt>{t('Balcony (not in carpet area)')}</dt>
          <dd>{formatSqft(unit.verandahArea)}</dd>
        </div>
        <div>
          <dt>{t('Price')} {isSampleData && typeof unit.price === 'number' && <SampleTag />}</dt>
          <dd className="price">
            <Price unit={unit} />
          </dd>
          {note && <dd className="fine">{note}.</dd>}
        </div>
        <div>
          <dt>{t('Facing')} {isPlaceholder('orientation.roadBearing') && <SampleTag>{t('To confirm')}</SampleTag>}</dt>
          <dd>{t(COMPASS_NAMES[unit.facing])}</dd>
        </div>
        <div>
          <dt>{t('Floor')}</dt>
          <dd>
            {t('{nth} of {all}', { nth: ordinal(unit.floor), n: unit.floor, all: project.building.residentialFloors })}
          </dd>
        </div>
        {!divided && (
          <div>
            <dt>{t('Bedrooms / toilets')}</dt>
            <dd>
              {drawn.bedrooms} / {drawn.bathrooms}
            </dd>
          </div>
        )}
      </dl>

      <div className="actions flat-details__ask">
        <Link className="btn btn--primary" to={`/enquire?flats=${unit.id}`}>
          {sold ? t('Ask about similar flats') : t('Enquire')}
        </Link>
        <ShareButton key={unit.id} id={unit.id} />
      </div>
      <ContactButtons flats={[unit]} />
      <BookingPanel unit={unit} />

      {!divided && <RoomSizes id={unit.id} type={drawn} />}
      {show3d && (
        <Link className="flat-details__floor" to={`/floor/${unit.floor}`}>
          {t('See all of floor {n}', { n: unit.floor })}
        </Link>
      )}
    </div>
  )
}

function SoldNote({ unit }: { unit: Unit }) {
  const similar = similarAvailable(useUnits(), unit)
  return (
    <div className="flat-details__note">
      <p>
        <strong>{t('Flat {id} is sold.', { id: unit.id })}</strong>{' '}
        {similar.length > 0 ? t('Similar {type} flats still available:', { type: typeLabel(unit) }) : t('No other {type} flat is available right now.', { type: typeLabel(unit) })}
      </p>
      {similar.length > 0 && (
        <ul className="similar" aria-label={t('Similar available flats')}>
          {similar.map((u) => (
            <li key={u.id}>
              <Link className="btn" to={`/flat/${u.id}`}>
                {t('Flat {id}', { id: u.id })}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function RoomSizes({ id, type }: { id: string; type: UnitType }) {
  return (
    <details className="rooms">
      <summary>{t('Room sizes')}</summary>
      <table>
        <caption className="sr-only">{t('Room sizes for flat {id}', { id })}</caption>
        <thead>
          <tr>
            <th scope="col">{t('Room')}</th>
            <th scope="col">{t('Feet')}</th>
            <th scope="col">{t('Metres')}</th>
          </tr>
        </thead>
        <tbody>
          {type.rooms
            .filter((r) => r.kind !== 'passage')
            .map((r) => (
              <tr key={r.id}>
                <th scope="row">{t(r.name)}</th>
                <td>{formatRoomSize(r.w, r.d)}</td>
                <td>
                  {r.w.toFixed(2)} × {r.d.toFixed(2)}
                </td>
              </tr>
            ))}
        </tbody>
      </table>
      <p className="fine">{t('Clear room sizes from the typical floor wall layout plan.')}</p>
    </details>
  )
}
