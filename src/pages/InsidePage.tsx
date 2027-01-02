// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { Suspense, lazy, use, useState, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router'
import { getType, isDivided, project } from '../data'
import type { Unit } from '../data/schema'
import { needsLiteGraphics, useWebGL } from '../lib/env'
import { viewSearch } from '../lib/furnished'
import { recall, type Group } from '../lib/kept'
import { fetchLight } from '../lib/light'
import { formatRoomSize, formatSqft, ordinal } from '../lib/format'
import { spotsOf } from '../lib/roomPictures'
import { roomAt } from '../lib/walk'
import { usePhone } from '../lib/usePhone'
import { useUnit } from '../state/staff'
import { useUi } from '../state/store'
import { useWalk } from '../state/walk'
import { Compass } from '../ui/Compass'
import { FittingsNote, FurnishSwitch } from '../ui/FurnishSwitch'
import { FlatPlan } from '../ui/FlatPlan'
import { Intro } from '../ui/Intro'
import { LegalNote } from '../ui/LegalNote'
import { WalkKeys } from '../ui/WalkKeys'
import { PrintButton } from '../ui/PrintButton'
import { SaveButton } from '../ui/SaveButton'
import { SceneBoundary } from '../ui/SceneBoundary'
import { StatusBadge } from '../ui/StatusBadge'
import { SunInFlat } from '../ui/SunInFlat'
import { Symbol } from '../ui/Symbol'
import { TimeSwitch } from '../ui/TimeSwitch'
import { t } from '../lib/lang'
import '../styles/inside.css'

const InsideScene = lazy(() => import('../three/InsideScene'))
const RoomPicture = lazy(() => import('../three/RoomPicture'))

let asked: Promise<void> | undefined
const roomLight = () => (asked ??= needsLiteGraphics() ? Promise.resolve() : fetchLight('room'))

function Recalled({ type, view, children }: { type: string; view: string; children: ReactNode }) {
  const [groups] = useState<Group[]>(() => (view === 'realistic' ? [] : ['rooms', `flat-${type}`, ...(view === 'walk' ? (['street'] as const) : [])]))
  const both = [recall(groups), roomLight()] as const
  use(both[0])
  use(both[1])
  return children
}

const VIEWS = [
  { id: 'inside', label: 'From above' },
  { id: 'walk', label: 'Walk through' },
  { id: 'plan', label: '2D plan' },
  { id: 'realistic', label: 'Realistic' },
] as const
type View = (typeof VIEWS)[number]['id']

export function InsidePage() {
  const { flatId, view } = useParams()
  const webgl = useWebGL()
  const { search } = useLocation()
  const phone = usePhone()
  const furnished = useUi((s) => s.furnished)
  const unit = useUnit(flatId)
  const [room, setRoom] = useState('living')
  const known = VIEWS.some((v) => v.id === view)

  if (!unit || !known || isDivided(unit)) return <Navigate to={unit ? `/flat/${unit.id}` : '/list'} replace />
  const shown: View = webgl ? (view as View) : 'plan'

  return (
    <div className={`explore inside inside--${shown}`}>
      {shown === 'plan' ? (
        <PlanView unit={unit} />
      ) : (
        <div className="explore__canvas">
          <SceneBoundary><Suspense fallback={<Intro />}>
            <Recalled type={unit.type} view={shown}>
              {shown === 'realistic' ? <RoomPicture unit={unit} room={room} onGo={setRoom} /> : <InsideScene unit={unit} view={shown} />}
            </Recalled>
          </Suspense></SceneBoundary>
        </div>
      )}

      <header className="topbar">
        <Link to={`/flat/${unit.id}`} className="brand" aria-label={t('Back to the details of flat {id}', { id: unit.id })}>
          <span className="brand__name">← {t('Flat {id}', { id: unit.id })}</span>
          <span className="brand__sub">
            {getType(unit.type).label} · {t('{nth} floor', { nth: ordinal(unit.floor), n: unit.floor })}
            <span className="wide-only"> · {t('{area} carpet', { area: formatSqft(unit.carpetArea) })}</span>
          </span>
        </Link>
        <PrintButton key={unit.id} id={unit.id} />
        <nav className="topbar__nav" aria-label={t('Views')}>
          <Compass plan={shown === 'plan'} />
          <span className="wide-only inside__status">
            <StatusBadge status={unit.status} />
          </span>
          {shown !== 'plan' && shown !== 'realistic' && <TimeSwitch compact />}
          <SaveButton id={unit.id} compact />
          <Link className="btn btn--icon" to="/list" aria-label={t('List of all flats')} title={t('List of all flats')}>
            <Symbol name="list" />
          </Link>
        </nav>
      </header>

      {webgl && (
        <nav className="views" aria-label={t('Ways to see the flat')}>
          {VIEWS.map((v) => (
            <Link
              key={v.id}
              to={{ pathname: `/flat/${unit.id}/${v.id}`, search: viewSearch(search, furnished) }}
              replace
              className={`views__btn${v.id === shown ? ' is-active' : ''}`}
              aria-current={v.id === shown ? 'page' : undefined}
            >
              {t(v.label)}
            </Link>
          ))}
        </nav>
      )}

      <div className="furnish">
        {shown === 'realistic' ? (
          <p className="furnish__note">{t('Furniture and view outside are examples')}</p>
        ) : (
          <>
            <FurnishSwitch />
            {shown !== 'plan' && <FittingsNote />}
          </>
        )}
      </div>

      {shown === 'inside' && (
        <p className="hint hint--low" role="note">
          {t('Drag to turn · pinch or scroll to zoom')}
        </p>
      )}
      {shown === 'realistic' && <PicturePanel unit={unit} room={room} onGo={setRoom} />}
      {shown === 'walk' && <WalkPanel unit={unit} />}
      {shown !== 'plan' && <LegalNote compact={phone ? 'fold' : 'bar'} />}
    </div>
  )
}

function WalkPanel({ unit }: { unit: Unit }) {
  const type = getType(unit.type)
  const goTo = useWalk((s) => s.goTo)
  const goToRoom = useWalk((s) => s.goToRoom)
  const furnished = useUi((s) => s.furnished)
  const here = useWalk((s) => roomAt(type.rooms, s)?.id)
  return (
    <section className="walk" aria-label={t('Move around the flat')}>
      <div className="walk__map">
        <FlatPlan unit={unit} furnished={furnished} onPick={(p) => goTo(unit, p)} />
      </div>
      <div className="walk__side">
        <p className="walk__hint">
          <span className="wide-only">{t('Drag to look · click the floor or use the arrow keys (or W A S D) to move')}</span>
          <span className="phone-only">{t('Drag to look · tap the floor or the map to move')}</span>
        </p>
        <ul className="walk__rooms" aria-label={t('Go to a room')}>
          {type.rooms
            .filter((r) => r.kind !== 'passage')
            .map((r) => (
              <li key={r.id}>
                <button type="button" className="chip" aria-pressed={here === r.id} onClick={() => goToRoom(unit, r.id)}>
                  {r.kind === 'verandah' ? t('Balcony view') : r.kind === 'living' ? t('Living') : t(r.name)}
                </button>
              </li>
            ))}
        </ul>
      </div>
      <WalkKeys />
    </section>
  )
}

function PicturePanel({ unit, room, onGo }: { unit: Unit; room: string; onGo: (room: string) => void }) {
  const type = getType(unit.type)
  const rooms = type.rooms.filter((r) => spotsOf(type)[r.id])
  return (
    <section className="walk" aria-label={t('Move from room to room')}>
      <div className="walk__map">
        <FlatPlan
          unit={unit}
          onPick={(p) => {
            const there = roomAt(rooms, p)
            if (there) onGo(there.id)
          }}
        />
      </div>
      <div className="walk__side">
        <p className="walk__hint">{t('Drag to look around · tap a room to go there')}</p>
        <ul className="walk__rooms" aria-label={t('Go to a room')}>
          {rooms.map((r) => (
            <li key={r.id}>
              <button type="button" className="chip" aria-pressed={room === r.id} onClick={() => onGo(r.id)}>
                {r.kind === 'living' ? t('Living') : t(r.name)}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function PlanView({ unit }: { unit: Unit }) {
  const type = getType(unit.type)
  const furnished = useUi((s) => s.furnished)
  return (
    <main className="plan-page">
      <h1 className="sr-only">
        {t('Floor plan of flat {id}, {type}', { id: unit.id, type: type.label })}, {t(project.block)}
      </h1>
      <FittingsNote />
      <SunInFlat unit={unit} furnished={furnished} />
      <table className="plan-page__rooms">
        <caption>{t('Clear room sizes from the typical floor plan')}</caption>
        <tbody>
          {type.rooms
            .filter((r) => r.kind !== 'passage')
            .map((r) => (
              <tr key={r.id}>
                <th scope="row">{t(r.name)}</th>
                <td>{formatRoomSize(r.w, r.d)}</td>
                <td>
                  {t('{n} m', { n: `${r.w.toFixed(2)} × ${r.d.toFixed(2)}` })}
                </td>
              </tr>
            ))}
        </tbody>
      </table>
      <LegalNote />
    </main>
  )
}
