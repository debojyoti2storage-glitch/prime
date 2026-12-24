import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { getType, isDivided, isPlaceholder, isSampleData, project, typeLabel } from '../data'
import type { Room, Unit } from '../data/schema'
import { COMPASS_NAMES, formatRoomSize, formatSqft, ordinal } from '../lib/format'
import { FlatPlan } from './FlatPlan'
import { Price } from './Price'
import { SampleTag, StatusBadge } from './StatusBadge'

const TO_CONFIRM = 'To be confirmed'

/** Rooms with a size. A divided flat has no drawing of its own, so none are known (null). */
function roomsOf(unit: Unit): Room[] | null {
  return isDivided(unit) ? null : getType(unit.type).rooms.filter((r) => r.kind !== 'passage')
}

export function CompareTable({ flats, onRemove }: { flats: Unit[]; onRemove: (id: string) => void }) {
  const rooms = flats.map(roomsOf)
  // The flat with the most rooms sets the order, so Bedroom 3 comes right after Bedroom 2.
  const known = rooms
    .flatMap((r) => (r ? [r] : []))
    .sort((a, b) => b.length - a.length)
    .flat()
  const names = [...new Set(known.map((r) => r.name))]
  // A 1 BHK has one bedroom, so these rows are empty for a divided flat, not "to be confirmed".
  const furtherBedrooms = new Set([...new Set(known.filter((r) => r.kind === 'bedroom').map((r) => r.name))].slice(1))

  const row = (head: ReactNode, cell: (u: Unit, i: number) => ReactNode, className?: string) => (
    <tr className={className}>
      <th scope="row">{head}</th>
      {flats.map((u, i) => (
        <td key={u.id}>{cell(u, i)}</td>
      ))}
    </tr>
  )

  return (
    <>
      {flats.length > 2 && <p className="muted compare__hint">Slide the table sideways to see every flat.</p>}
      <div className={`table-wrap compare compare--${flats.length}`}>
        <table>
          <caption className="sr-only">Flats {flats.map((u) => u.id).join(', ')} side by side</caption>
          <thead>
            <tr>
              <td />
              {flats.map((u) => (
                <th key={u.id} scope="col">
                  <Link className="compare__flat" to={`/flat/${u.id}`}>
                    Flat {u.id}
                  </Link>
                  <span className="compare__type">{typeLabel(u)}</span>
                  <button type="button" className="btn compare__remove" aria-label={`Remove flat ${u.id} from the comparison`} onClick={() => onRemove(u.id)}>
                    <span aria-hidden="true">×</span> Remove
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {row('Plan', (u) =>
              isDivided(u) ? (
                <span className="compare__noplan">{TO_CONFIRM}</span>
              ) : (
                <Link className="compare__plan" to={`/flat/${u.id}/plan`} title="Open the larger plan">
                  <FlatPlan unit={u} />
                </Link>
              ),
            )}
            {row('Status', (u) => (
              <StatusBadge status={u.status} />
            ))}
            {row(
              <>Carpet area {isSampleData && <SampleTag>Calculated</SampleTag>}</>,
              (u) => formatSqft(u.carpetArea),
              'compare__main',
            )}
            {row(
              <>Price {isSampleData && flats.some((u) => typeof u.price === 'number') && <SampleTag />}</>,
              (u) => <Price unit={u} />,
              'compare__main',
            )}
            {row(
              <>
                Balcony <small>not in carpet area</small>
              </>,
              (u) => formatSqft(u.verandahArea),
            )}
            {row('Floor', (u) => `${ordinal(u.floor)} of ${project.building.residentialFloors}`)}
            {row(<>Facing {isPlaceholder('orientation.roadBearing') && <SampleTag>To confirm</SampleTag>}</>, (u) => COMPASS_NAMES[u.facing])}
            {/* A divided flat is a 1 BHK, so its one bedroom is known; its toilets are not. */}
            {row('Bedrooms', (u) => (isDivided(u) ? 1 : getType(u.type).bedrooms))}
            {row('Toilets', (u) => (isDivided(u) ? TO_CONFIRM : getType(u.type).bathrooms))}
          </tbody>
          <tbody>
            <tr className="compare__group">
              <th scope="rowgroup" colSpan={flats.length + 1}>
                <span>Room sizes, in feet and inches</span>
              </th>
            </tr>
            {names.length === 0 && row('All rooms', () => TO_CONFIRM)}
            {names.map((name) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                {flats.map((u, i) => (
                  <td key={u.id}>
                    <RoomSize rooms={rooms[i] ?? (furtherBedrooms.has(name) ? [] : null)} name={name} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tbody>
            {row(<span className="sr-only">Next steps</span>, (u) => (
              <div className="compare__links">
                {!isDivided(u) && (
                  <Link className="btn" to={`/flat/${u.id}/inside`} aria-label={`See inside flat ${u.id}`}>
                    See inside
                  </Link>
                )}
                <Link className="btn btn--primary" to={`/enquire?flats=${u.id}`} aria-label={`Enquire about flat ${u.id}`}>
                  Enquire
                </Link>
              </div>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function RoomSize({ rooms, name }: { rooms: Room[] | null; name: string }) {
  if (!rooms) return TO_CONFIRM
  const room = rooms.find((r) => r.name === name)
  if (room) return formatRoomSize(room.w, room.d)
  return (
    <>
      <span aria-hidden="true">-</span>
      <span className="sr-only">None</span>
    </>
  )
}
