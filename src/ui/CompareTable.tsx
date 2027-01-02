// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { getType, isDivided, isPlaceholder, isSampleData, project, typeLabel } from '../data'
import type { Room, Unit } from '../data/schema'
import { COMPASS_NAMES, formatRoomSize, formatSqft, ordinal } from '../lib/format'
import { FlatPlan } from './FlatPlan'
import { Price } from './Price'
import { SampleTag, StatusBadge } from './StatusBadge'
import { t } from '../lib/lang'

function roomsOf(unit: Unit): Room[] | null {
  return isDivided(unit) ? null : getType(unit.type).rooms.filter((r) => r.kind !== 'passage')
}

export function CompareTable({ flats, onRemove }: { flats: Unit[]; onRemove: (id: string) => void }) {
  const rooms = flats.map(roomsOf)
  const known = rooms
    .flatMap((r) => (r ? [r] : []))
    .sort((a, b) => b.length - a.length)
    .flat()
  const names = [...new Set(known.map((r) => r.name))]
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
      {flats.length > 2 && <p className="muted compare__hint">{t('Slide the table sideways to see every flat.')}</p>}
      <div className={`table-wrap compare compare--${flats.length}`}>
        <table>
          <caption className="sr-only">{t('Flats {ids} side by side', { ids: flats.map((u) => u.id).join(', ') })}</caption>
          <thead>
            <tr>
              <td />
              {flats.map((u) => (
                <th key={u.id} scope="col">
                  <Link className="compare__flat" to={`/flat/${u.id}`}>
                    {t('Flat {id}', { id: u.id })}
                  </Link>
                  <span className="compare__type">{typeLabel(u)}</span>
                  <button type="button" className="btn compare__remove" aria-label={t('Remove flat {id} from the comparison', { id: u.id })} onClick={() => onRemove(u.id)}>
                    <span aria-hidden="true">×</span> {t('Remove')}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {row(t('Plan'), (u) =>
              isDivided(u) ? (
                <span className="compare__noplan">{t('To be confirmed')}</span>
              ) : (
                <Link className="compare__plan" to={`/flat/${u.id}/plan`} title={t('Open the larger plan')}>
                  <FlatPlan unit={u} />
                </Link>
              ),
            )}
            {row(t('Status'), (u) => (
              <StatusBadge status={u.status} />
            ))}
            {row(
              <>{t('Carpet area')} {isSampleData && <SampleTag>{t('Calculated')}</SampleTag>}</>,
              (u) => formatSqft(u.carpetArea),
              'compare__main',
            )}
            {row(
              <>{t('Price')} {isSampleData && flats.some((u) => typeof u.price === 'number') && <SampleTag />}</>,
              (u) => <Price unit={u} />,
              'compare__main',
            )}
            {row(
              <>
                {t('Balcony')} <small>{t('not in carpet area')}</small>
              </>,
              (u) => formatSqft(u.verandahArea),
            )}
            {row(t('Floor'), (u) => t('{nth} of {all}', { nth: ordinal(u.floor), n: u.floor, all: project.building.residentialFloors }))}
            {row(<>{t('Facing')} {isPlaceholder('orientation.roadBearing') && <SampleTag>{t('To confirm')}</SampleTag>}</>, (u) => t(COMPASS_NAMES[u.facing]))}
            {row(t('Bedrooms'), (u) => (isDivided(u) ? 1 : getType(u.type).bedrooms))}
            {row(t('Toilets'), (u) => (isDivided(u) ? t('To be confirmed') : getType(u.type).bathrooms))}
          </tbody>
          <tbody>
            <tr className="compare__group">
              <th scope="rowgroup" colSpan={flats.length + 1}>
                <span>{t('Room sizes, in feet and inches')}</span>
              </th>
            </tr>
            {names.length === 0 && row(t('All rooms'), () => t('To be confirmed'))}
            {names.map((name) => (
              <tr key={name}>
                <th scope="row">{t(name)}</th>
                {flats.map((u, i) => (
                  <td key={u.id}>
                    <RoomSize rooms={rooms[i] ?? (furtherBedrooms.has(name) ? [] : null)} name={name} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tbody>
            {row(<span className="sr-only">{t('Next steps')}</span>, (u) => (
              <div className="compare__links">
                {!isDivided(u) && (
                  <Link className="btn" to={`/flat/${u.id}/inside`} aria-label={t('See inside flat {id}', { id: u.id })}>
                    {t('See inside')}
                  </Link>
                )}
                <Link className="btn btn--primary" to={`/enquire?flats=${u.id}`} aria-label={t('Enquire about flat {id}', { id: u.id })}>
                  {t('Enquire')}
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
  if (!rooms) return t('To be confirmed')
  const room = rooms.find((r) => r.name === name)
  if (room) return formatRoomSize(room.w, room.d)
  return (
    <>
      <span aria-hidden="true">-</span>
      <span className="sr-only">{t('None')}</span>
    </>
  )
}
