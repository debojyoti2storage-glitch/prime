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

export function FlatDetails({ unit, headingLevel = 2, show3d = true }: { unit: Unit; headingLevel?: 1 | 2; show3d?: boolean }) {
  // The flat as drawn. For a divided flat this is the undivided 2 BHK, so only its name may be shown.
  const drawn = getType(getSlot(unit.position).type)
  const divided = isDivided(unit)
  const sold = unit.status === 'sold'
  const note = rateNote(unit, useStaff((s) => s.prices))
  const H = headingLevel === 1 ? 'h1' : 'h2'

  return (
    <div className="flat-details">
      <div className="flat-details__head">
        <H className="flat-details__title">
          Flat {unit.id} <span className="muted">· {typeLabel(unit)}</span>
        </H>
        <PrintButton key={unit.id} id={unit.id} />
        <StatusBadge status={unit.status} />
      </div>
      <p className="flat-details__sub">
        {ordinal(unit.floor)} floor · {project.block}
      </p>

      <div className="actions actions--top">
        {show3d && !divided && (
          <>
            <Link className="btn" to={`/flat/${unit.id}/inside`}>
              See inside
            </Link>
            <Link className="btn" to={`/flat/${unit.id}/walk`}>
              Walk through
            </Link>
          </>
        )}
        <SaveButton id={unit.id} />
      </div>
      {show3d && !divided && (
        <p className="fine">
          Rooms can be seen furnished or <Link to={`/flat/${unit.id}/inside?furnished=no`}>unfurnished</Link>.
        </p>
      )}

      <StaleNote />
      {sold && <SoldNote unit={unit} />}
      {divided && (
        <p className="flat-details__note">
          This {typeLabel(unit)} is one half of the {drawn.label} flat {unit.floor}
          {unit.position}, divided for its buyer. Its layout and areas will be shown when the drawing is ready.
        </p>
      )}
      <OfferNote flats={[unit]} />

      <dl className="facts">
        <div>
          <dt>Carpet area {isSampleData && unit.carpetArea !== null && <SampleTag>Calculated</SampleTag>}</dt>
          <dd>
            {formatSqft(unit.carpetArea)} {unit.carpetArea !== null && <span className="muted">({formatSqm(unit.carpetArea)})</span>}
          </dd>
        </div>
        <div>
          <dt>Balcony (not in carpet area)</dt>
          <dd>{formatSqft(unit.verandahArea)}</dd>
        </div>
        <div>
          <dt>Price {isSampleData && typeof unit.price === 'number' && <SampleTag />}</dt>
          <dd className="price">
            <Price unit={unit} />
          </dd>
          {note && <dd className="fine">{note}.</dd>}
          {unit.price === 'locked' && <dd className="fine">Ask us for the price.</dd>}
        </div>
        <div>
          <dt>Facing {isPlaceholder('orientation.roadBearing') && <SampleTag>To confirm</SampleTag>}</dt>
          <dd>{COMPASS_NAMES[unit.facing]}</dd>
        </div>
        <div>
          <dt>Floor</dt>
          <dd>
            {ordinal(unit.floor)} of {project.building.residentialFloors}
          </dd>
        </div>
        {!divided && (
          <div>
            <dt>Bedrooms / toilets</dt>
            <dd>
              {drawn.bedrooms} / {drawn.bathrooms}
            </dd>
          </div>
        )}
      </dl>

      <div className="actions flat-details__ask">
        <Link className="btn btn--primary" to={`/enquire?flats=${unit.id}`}>
          {sold ? 'Ask about similar flats' : 'Enquire'}
        </Link>
        <ShareButton key={unit.id} id={unit.id} />
      </div>
      <ContactButtons flats={[unit]} />
      <BookingPanel unit={unit} />

      {!divided && <RoomSizes id={unit.id} type={drawn} />}
      {show3d && (
        <Link className="flat-details__floor" to={`/floor/${unit.floor}`}>
          See all of floor {unit.floor}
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
        <strong>Flat {unit.id} is sold.</strong>{' '}
        {similar.length > 0 ? `Similar ${typeLabel(unit)} flats still available:` : `No other ${typeLabel(unit)} flat is available right now.`}
      </p>
      {similar.length > 0 && (
        <ul className="similar" aria-label="Similar available flats">
          {similar.map((u) => (
            <li key={u.id}>
              <Link className="btn" to={`/flat/${u.id}`}>
                Flat {u.id}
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
      <summary>Room sizes</summary>
      <table>
        <caption className="sr-only">Room sizes for flat {id}</caption>
        <thead>
          <tr>
            <th scope="col">Room</th>
            <th scope="col">Feet</th>
            <th scope="col">Metres</th>
          </tr>
        </thead>
        <tbody>
          {type.rooms
            .filter((r) => r.kind !== 'passage')
            .map((r) => (
              <tr key={r.id}>
                <th scope="row">{r.name}</th>
                <td>{formatRoomSize(r.w, r.d)}</td>
                <td>
                  {r.w.toFixed(2)} × {r.d.toFixed(2)}
                </td>
              </tr>
            ))}
        </tbody>
      </table>
      <p className="fine">Clear room sizes from the typical floor wall layout plan.</p>
    </details>
  )
}
