import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { floors, project, typeLabel } from '../data'
import { formatSqft, STATUS_ICON, STATUS_LABEL } from '../lib/format'
import { hasWebGL } from '../lib/env'
import { matchingIds } from '../lib/filters'
import { usePhone } from '../lib/usePhone'
import { useFilters } from '../state/filters'
import { useUnit, useUnits } from '../state/staff'
import { useUi } from '../state/store'
import type { SceneMode } from '../three/Scene'
import { Greeting } from '../festive/Greeting'
import { Compass } from '../ui/Compass'
import { FilterPanel } from '../ui/FilterPanel'
import { FlatDetails } from '../ui/FlatDetails'
import { LegalNote } from '../ui/LegalNote'
import { Poster } from '../ui/Poster'
import { SceneBoundary } from '../ui/SceneBoundary'
import { StatusBadge } from '../ui/StatusBadge'
import { FlatFallbackPage } from './FlatFallbackPage'

const Scene = lazy(() => import('../three/Scene'))

export function ExplorePage() {
  const params = useParams()
  const navigate = useNavigate()
  const webgl = useMemo(() => hasWebGL(), [])
  const phone = usePhone()
  const filters = useFilters((s) => s.filters)
  const units = useUnits()
  const matches = useMemo(() => matchingIds(units, filters), [units, filters])
  const [cover, setCover] = useState<'on' | 'leaving' | 'off'>('on')
  const onReady = useCallback(() => {
    setCover('leaving')
    window.setTimeout(() => setCover('off'), 700)
  }, [])

  const flatId = params.flatId
  const floorParam = params.floor ? Number(params.floor) : null
  const unit = useUnit(flatId)

  if (flatId && !unit) return <NotFound what={`Flat ${flatId}`} />
  if (floorParam !== null && !floors.includes(floorParam)) return <NotFound what={`Floor ${params.floor}`} />
  if (!webgl) {
    if (unit) return <FlatFallbackPage unit={unit} />
    return <Navigate to="/list?no3d=1" replace />
  }

  const mode: SceneMode = unit
    ? { kind: 'flat', id: unit.id }
    : floorParam !== null
      ? { kind: 'floor', floor: floorParam }
      : { kind: 'building' }
  const activeFloor = unit ? unit.floor : floorParam

  return (
    <div className={`explore${unit ? ' has-panel' : ''}`}>
      <div className="explore__canvas">
        <SceneBoundary><Suspense fallback={null}>
          <Scene onReady={onReady} mode={mode} matches={matches} onSelectFlat={(id) => navigate(`/flat/${id}`)} />
        </Suspense>
          {cover !== 'off' && <Poster leaving={cover === 'leaving'} />}
          {cover === 'on' && (
            <div className="loading">
              <span className="loading__note">Loading 3D view…</span>
            </div>
          )}
        </SceneBoundary>
      </div>

      <header className="topbar">
        <Link to="/" className="brand brand--logo" aria-label={`${project.name}, ${project.block}: whole building`}>
          <img src={`${import.meta.env.BASE_URL}logo-mark.png`} alt="" width="35" height="32" />
          <span>
            <span className="brand__name">{project.name}</span>
            <span className="brand__sub">
              {project.block} · {project.address.locality}
            </span>
          </span>
        </Link>
        <nav className="topbar__nav" aria-label="Views">
          <Compass />
          {activeFloor !== null && (
            <Link className="btn btn--ghost" to="/" aria-label="Whole building">
              ← <span className="wide-only">Whole building</span>
              <span className="phone-only">Building</span>
            </Link>
          )}
          {activeFloor === null && (
            <Link className="btn btn--ghost" to="/enquire" aria-label="Ask us a question">
              Ask <span className="wide-only">us</span>
            </Link>
          )}
          <Link className="btn btn--ghost" to="/list" aria-label="List of all flats">
            List <span className="wide-only">of all flats</span>
          </Link>
        </nav>
      </header>

      {/* A new key closes the open filters when a flat opens, so they never cover its details. */}
      <FilterPanel key={unit ? 'flat' : 'building'} matches={matches}>
        {mode.kind === 'building' && <Greeting />}
        {mode.kind === 'building' && (
          <p className={matches ? 'hint' : 'hint hint--how'} role="note">
            {matches?.size === 0
              ? 'No flats match your filters. Try a wider choice.'
              : matches
                ? 'Flats in strong colour match your filters. Tap one or pick a floor.'
                : 'Drag to turn · pinch or scroll to zoom · tap a flat or pick a floor'}
          </p>
        )}
        {mode.kind === 'floor' && <FloorSummary floor={mode.floor} matches={matches} />}
      </FilterPanel>

      <FloorPicker active={activeFloor} phone={phone} matches={matches} />

      <Legend optional={mode.kind === 'building' && !matches} />
      <HoverCard />

      {unit && (
        <aside className="panel" aria-label={`Details of flat ${unit.id}`}>
          <Link className="panel__close" to={`/floor/${unit.floor}`} aria-label="Close flat details">
            ×
          </Link>
          <FlatDetails unit={unit} />
          {phone && <LegalNote />}
        </aside>
      )}

      {!(phone && unit) && <LegalNote compact={phone ? 'fold' : 'bar'} />}
    </div>
  )
}

function FloorPicker({ active, phone, matches }: { active: number | null; phone: boolean; matches: Set<string> | null }) {
  const ref = useRef<HTMLElement>(null)
  const units = useUnits()
  // A side column reads top floor first; the phone strip reads left to right from floor 1.
  const ordered = phone ? floors : [...floors].reverse()
  const isEmpty = (f: number) => matches !== null && !units.some((u) => u.floor === f && matches.has(u.id))
  const all = (
    <li key="all">
      <Link to="/" className={`floors__btn floors__btn--all${active === null ? ' is-active' : ''}`} aria-label="Whole building, all floors">
        All
      </Link>
    </li>
  )
  useEffect(() => {
    if (!phone) return
    ref.current?.querySelector('.is-active')?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [active, phone])

  return (
    <nav ref={ref} className="floors" aria-label="Choose a floor">
      <span className="floors__label">Floor</span>
      <ol>
        {phone && all}
        {ordered.map((f) => (
          <li key={f}>
            <Link
              to={`/floor/${f}`}
              className={`floors__btn${active === f ? ' is-active' : ''}${isEmpty(f) ? ' is-empty' : ''}`}
              aria-current={active === f ? 'page' : undefined}
              aria-label={`Floor ${f}${isEmpty(f) ? ', no flats match your filters' : ''}`}
            >
              {f}
            </Link>
          </li>
        ))}
        {!phone && all}
      </ol>
      <span className="floors__ground" title={project.building.groundFloorUse}>
        G · Parking
      </span>
    </nav>
  )
}

function FloorSummary({ floor, matches }: { floor: number; matches: Set<string> | null }) {
  const onFloor = useUnits().filter((u) => u.floor === floor)
  const count = (s: string) => onFloor.filter((u) => u.status === s).length
  return (
    <section className="floor-summary" aria-live="polite">
      <h2>Floor {floor}</h2>
      <p>
        {count('available')} available · {count('on-hold')} on hold · {count('sold')} sold
      </p>
      {matches && (
        <p className="floor-summary__match">
          {onFloor.filter((u) => matches.has(u.id)).length} of {onFloor.length} match your filters
        </p>
      )}
      <p className="muted">Tap a flat to see its details.</p>
    </section>
  )
}

/** Key to the colours. The whole building shows its real paint until the visitor asks for availability. */
function Legend({ optional }: { optional: boolean }) {
  const on = useUi((s) => s.showStatus)
  const setOn = useUi((s) => s.setShowStatus)
  return (
    <div className="legend">
      {optional && (
        <button type="button" className="legend__toggle" aria-pressed={on} onClick={() => setOn(!on)}>
          Show available flats
        </button>
      )}
      {(on || !optional) && <StatusKey />}
    </div>
  )
}

function StatusKey() {
  return (
    <ul className="legend__key" aria-label="Status colours">
      {(['available', 'on-hold', 'sold'] as const).map((s) => (
        <li key={s} className={`legend__item status-${s}`}>
          <span className="legend__swatch" aria-hidden="true">
            {STATUS_ICON[s]}
          </span>
          {STATUS_LABEL[s]}
        </li>
      ))}
    </ul>
  )
}

function HoverCard() {
  const hover = useUi((s) => s.hover)
  const unit = useUnit(hover?.id)
  if (!hover || !unit) return null
  return (
    <div className="hovercard" style={{ left: Math.min(hover.x + 14, window.innerWidth - 270), top: Math.min(hover.y + 14, window.innerHeight - 70) }} role="status">
      <strong>Flat {unit.id}</strong> · {typeLabel(unit)}
      <br />
      {formatSqft(unit.carpetArea)} carpet · <StatusBadge status={unit.status} />
    </div>
  )
}

function NotFound({ what }: { what: string }) {
  return (
    <main className="page">
      <h1>{what} was not found</h1>
      <p>
        <Link to="/">Back to the building</Link> · <Link to="/list">List of all flats</Link>
      </p>
    </main>
  )
}
