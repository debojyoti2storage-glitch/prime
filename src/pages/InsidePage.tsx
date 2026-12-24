import { Suspense, lazy, useMemo } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router'
import { getType, isDivided, project } from '../data'
import type { Unit } from '../data/schema'
import { hasWebGL } from '../lib/env'
import { viewSearch } from '../lib/furnished'
import { formatRoomSize, formatSqft, ordinal } from '../lib/format'
import { roomAt } from '../lib/walk'
import { usePhone } from '../lib/usePhone'
import { useUnit } from '../state/staff'
import { useUi } from '../state/store'
import { useWalk } from '../state/walk'
import { Compass } from '../ui/Compass'
import { FittingsNote, FurnishSwitch } from '../ui/FurnishSwitch'
import { FlatPlan } from '../ui/FlatPlan'
import { LegalNote } from '../ui/LegalNote'
import { PrintButton } from '../ui/PrintButton'
import { SaveButton } from '../ui/SaveButton'
import { SceneBoundary } from '../ui/SceneBoundary'
import { StatusBadge } from '../ui/StatusBadge'
import { TimeSwitch } from '../ui/TimeSwitch'
import '../styles/inside.css'

const InsideScene = lazy(() => import('../three/InsideScene'))

const VIEWS = [
  { id: 'inside', label: 'From above' },
  { id: 'walk', label: 'Walk through' },
  { id: 'plan', label: '2D plan' },
] as const
type View = (typeof VIEWS)[number]['id']

/** Inside one flat: dollhouse, walk-through or 2D plan. */
export function InsidePage() {
  const { flatId, view } = useParams()
  const webgl = useMemo(() => hasWebGL(), [])
  const { search } = useLocation()
  const phone = usePhone()
  const furnished = useUi((s) => s.furnished)
  const unit = useUnit(flatId)
  const known = VIEWS.some((v) => v.id === view)

  // A divided flat has no drawing of its own yet, so there is nothing true to walk through.
  if (!unit || !known || isDivided(unit)) return <Navigate to={unit ? `/flat/${unit.id}` : '/list'} replace />
  // The plan needs no 3D, so it stands in where 3D cannot run.
  const shown: View = webgl ? (view as View) : 'plan'

  return (
    <div className={`explore inside inside--${shown}`}>
      {shown === 'plan' ? (
        <PlanView unit={unit} />
      ) : (
        <div className="explore__canvas">
          <SceneBoundary><Suspense fallback={<div className="loading">Loading the flat…</div>}>
            <InsideScene unit={unit} view={shown} />
          </Suspense></SceneBoundary>
        </div>
      )}

      <header className="topbar">
        <Link to={`/flat/${unit.id}`} className="brand" aria-label={`Back to the details of flat ${unit.id}`}>
          <span className="brand__name">← Flat {unit.id}</span>
          <span className="brand__sub">
            {getType(unit.type).label} · {ordinal(unit.floor)} floor
            <span className="wide-only"> · {formatSqft(unit.carpetArea)} carpet</span>
          </span>
        </Link>
        <PrintButton key={unit.id} id={unit.id} />
        <nav className="topbar__nav" aria-label="Views">
          <Compass plan={shown === 'plan'} />
          <span className="wide-only inside__status">
            <StatusBadge status={unit.status} />
          </span>
          {shown !== 'plan' && <TimeSwitch compact />}
          <SaveButton id={unit.id} compact={phone} />
          <Link className="btn btn--ghost" to="/list" aria-label="List of all flats">
            List <span className="wide-only">of all flats</span>
          </Link>
        </nav>
      </header>

      {webgl && (
        <nav className="views" aria-label="Ways to see the flat">
          {VIEWS.map((v) => (
            <Link
              key={v.id}
              to={{ pathname: `/flat/${unit.id}/${v.id}`, search: viewSearch(search, furnished) }}
              replace
              className={`views__btn${v.id === shown ? ' is-active' : ''}`}
              aria-current={v.id === shown ? 'page' : undefined}
            >
              {v.label}
            </Link>
          ))}
        </nav>
      )}

      <div className="furnish">
        <FurnishSwitch />
        {shown !== 'plan' && <FittingsNote />}
      </div>

      {shown === 'inside' && (
        <p className="hint hint--low" role="note">
          Drag to turn · pinch or scroll to zoom
        </p>
      )}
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
    <section className="walk" aria-label="Move around the flat">
      <div className="walk__map">
        <FlatPlan unit={unit} furnished={furnished} onPick={(p) => goTo(unit, p)} />
      </div>
      <div className="walk__side">
        <p className="walk__hint">
          <span className="wide-only">Drag to look · click the floor or use the arrow keys (or W A S D) to move</span>
          <span className="phone-only">Drag to look · tap the floor or the map to move</span>
        </p>
        <ul className="walk__rooms" aria-label="Go to a room">
          {type.rooms
            .filter((r) => r.kind !== 'passage')
            .map((r) => (
              <li key={r.id}>
                <button type="button" className="chip" aria-pressed={here === r.id} onClick={() => goToRoom(unit, r.id)}>
                  {r.kind === 'verandah' ? 'Balcony view' : r.kind === 'living' ? 'Living' : r.name}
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
        Floor plan of flat {unit.id}, {project.block}
      </h1>
      <FittingsNote />
      <div className="plan-page__sheet">
        <FlatPlan unit={unit} furnished={furnished} />
      </div>
      <table className="plan-page__rooms">
        <caption>Clear room sizes from the typical floor plan</caption>
        <tbody>
          {type.rooms
            .filter((r) => r.kind !== 'passage')
            .map((r) => (
              <tr key={r.id}>
                <th scope="row">{r.name}</th>
                <td>{formatRoomSize(r.w, r.d)}</td>
                <td>
                  {r.w.toFixed(2)} × {r.d.toFixed(2)} m
                </td>
              </tr>
            ))}
        </tbody>
      </table>
      <LegalNote />
    </main>
  )
}
