// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { floors, project, typeLabel } from '../data'
import { formatSqft, STATUS_ICON, STATUS_LABEL } from '../lib/format'
import { recall } from '../lib/kept'
import { fetchLight } from '../lib/light'
import { logoAge } from '../lib/logoAge'
import { needsLiteGraphics, painted, useWebGL } from '../lib/env'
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
import { Intro } from '../ui/Intro'
import { LangSwitch } from '../ui/LangSwitch'
import { LegalNote } from '../ui/LegalNote'
import { Nearby } from '../ui/Nearby'
import { Poster } from '../ui/Poster'
import { SceneBoundary } from '../ui/SceneBoundary'
import { VisitCount } from '../ui/VisitCount'
import { Rain } from '../ui/Rain'
import { StatusBadge } from '../ui/StatusBadge'
import { Symbol } from '../ui/Symbol'
import { FlatFallbackPage } from './FlatFallbackPage'
import { t } from '../lib/lang'

const stuff = () => painted().then(() => Promise.all([recall(['street', 'front']), needsLiteGraphics() ? null : fetchLight(useUi.getState().time)]))
const Scene = lazy(async () => (await Promise.all([import('../three/Scene'), stuff()]))[0])

const LOGO_WHOLE = 2100
const LOGO_FADE = 600

export function ExplorePage() {
  const params = useParams()
  const navigate = useNavigate()
  const webgl = useWebGL()
  const phone = usePhone()
  const filters = useFilters((s) => s.filters)
  const units = useUnits()
  const matches = useMemo(() => matchingIds(units, filters), [units, filters])
  const [cover, setCover] = useState<'on' | 'leaving' | 'off'>('on')
  const [logo, setLogo] = useState<'on' | { goesIn: number } | 'off'>(() => (document.querySelector('.intro') ? 'on' : 'off'))
  const [whole] = useState(() => {
    const age = logoAge()
    return performance.now() + (age === null ? 0 : Math.max(0, LOGO_WHOLE - age))
  })
  useEffect(() => {
    let timer = 0
    document.querySelector<HTMLImageElement>('.poster img')?.decode().then(() => {
      const goesIn = Math.max(0, whole - performance.now())
      setLogo((was) => (was === 'on' ? { goesIn } : was))
      timer = window.setTimeout(() => setLogo('off'), goesIn + LOGO_FADE)
    }, () => {})
    return () => window.clearTimeout(timer)
  }, [whole])
  const onReady = useCallback(() => {
    if (performance.now() > whole + LOGO_FADE) setLogo((was) => (was === 'on' ? was : 'off'))
    setCover('leaving')
    window.setTimeout(() => setCover('off'), 700)
  }, [whole])


  const flatId = params.flatId
  const floorParam = params.floor ? Number(params.floor) : null
  const unit = useUnit(flatId)

  if (flatId && !unit) return <NotFound what={t('Flat {id}', { id: flatId })} />
  if (floorParam !== null && !floors.includes(floorParam)) return <NotFound what={t('Floor {n}', { n: floorParam })} />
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
      <Nearby />
      <div className="explore__canvas">
        <SceneBoundary><Suspense fallback={null}>
          <Scene onReady={onReady} mode={mode} matches={matches} onSelectFlat={(id) => navigate(`/flat/${id}`)} />
        </Suspense>
          {cover === 'off' && <Rain />}
          {cover !== 'off' && <Poster leaving={cover === 'leaving'} />}
          {cover !== 'off' && logo !== 'off' && <Intro leaving={cover === 'leaving'} goesIn={logo === 'on' ? undefined : logo.goesIn} />}
        </SceneBoundary>
      </div>

      <header className="topbar">
        <Link to="/" className="brand brand--logo" aria-label={`${project.name}, ${t(project.block)}: ${t('Whole building').toLowerCase()}`}>
          <img src={`${import.meta.env.BASE_URL}logo-mark.svg`} alt="" width="35" height="32" />
          <span>
            <span className="brand__name">{project.name}</span>
            <span className="brand__sub">
              {t(project.block)} · {t(project.address.locality)}
            </span>
          </span>
        </Link>
        <nav className="topbar__nav" aria-label={t('Views')}>
          <Compass />
          {activeFloor !== null && (
            <Link className="btn btn--icon" to="/" aria-label={t('Whole building')} title={t('Whole building')}>
              <Symbol name="building" />
            </Link>
          )}
          {activeFloor === null && (
            <Link className="btn btn--icon" to="/enquire" aria-label={t('Ask us a question')} title={t('Ask us a question')}>
              <Symbol name="ask" />
            </Link>
          )}
          <Link className="btn btn--icon" to="/list" aria-label={t('List of all flats')} title={t('List of all flats')}>
            <Symbol name="list" />
          </Link>
        </nav>
      </header>

      <FilterPanel key={unit ? 'flat' : 'building'} matches={matches}>
        {mode.kind === 'building' && <Greeting />}
        {mode.kind === 'building' && cover !== 'on' && (
          <p className={matches ? 'hint' : 'hint hint--how'} role="note">
            {matches?.size === 0
              ? t('No flats match your filters. Try a wider choice.')
              : matches
                ? t('Flats in strong colour match your filters. Tap one or pick a floor.')
                : t('Drag to turn · pinch or scroll to zoom · tap a flat or pick a floor')}
          </p>
        )}
        {mode.kind === 'floor' && <FloorSummary floor={mode.floor} matches={matches} />}
      </FilterPanel>

      <FloorPicker active={activeFloor} phone={phone} matches={matches} />

      <Legend optional={mode.kind === 'building' && !matches}>{phone && mode.kind === 'building' && <LangSwitch />}</Legend>
      <HoverCard />

      {unit && (
        <aside className="panel" aria-label={t('Details of flat {id}', { id: unit.id })}>
          <Link className="panel__close" to={`/floor/${unit.floor}`} aria-label={t('Close flat details')}>
            ×
          </Link>
          <FlatDetails unit={unit} />
          {phone && <LegalNote />}
        </aside>
      )}

      {!(phone && unit) && <LegalNote compact={phone ? 'fold' : 'bar'}>{mode.kind === 'building' && cover === 'off' && <VisitCount />}</LegalNote>}
    </div>
  )
}

function FloorPicker({ active, phone, matches }: { active: number | null; phone: boolean; matches: Set<string> | null }) {
  const ref = useRef<HTMLElement>(null)
  const units = useUnits()
  const ordered = phone ? floors : [...floors].reverse()
  const isEmpty = (f: number) => matches !== null && !units.some((u) => u.floor === f && matches.has(u.id))
  const all = (
    <li key="all">
      <Link to="/" className={`floors__btn floors__btn--all${active === null ? ' is-active' : ''}`} aria-label={t('Whole building, all floors')}>
        {t('All')}
      </Link>
    </li>
  )
  useEffect(() => {
    if (!phone) return
    ref.current?.querySelector('.is-active')?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [active, phone])

  return (
    <nav ref={ref} className="floors" aria-label={t('Choose a floor')}>
      <span className="floors__label">{t('Floor')}</span>
      <ol>
        {phone && all}
        {ordered.map((f) => (
          <li key={f}>
            <Link
              to={`/floor/${f}`}
              className={`floors__btn${active === f ? ' is-active' : ''}${isEmpty(f) ? ' is-empty' : ''}`}
              aria-current={active === f ? 'page' : undefined}
              aria-label={t('Floor {n}', { n: f }) + (isEmpty(f) ? `, ${t('no flats match your filters')}` : '')}
            >
              {f}
            </Link>
          </li>
        ))}
        {!phone && all}
      </ol>
      <span className="floors__ground" title={t(project.building.groundFloorUse)}>
        {t('G · Parking')}
      </span>
    </nav>
  )
}

function FloorSummary({ floor, matches }: { floor: number; matches: Set<string> | null }) {
  const onFloor = useUnits().filter((u) => u.floor === floor)
  const count = (s: string) => onFloor.filter((u) => u.status === s).length
  return (
    <section className="floor-summary" aria-live="polite">
      <h2>{t('Floor {n}', { n: floor })}</h2>
      <p>
        {t('{free} available · {hold} on hold · {sold} sold', { free: count('available'), hold: count('on-hold'), sold: count('sold') })}
      </p>
      {matches && (
        <p className="floor-summary__match">
          {t('{n} of {all} match your filters', { n: onFloor.filter((u) => matches.has(u.id)).length, all: onFloor.length })}
        </p>
      )}
      <p className="muted">{t('Tap a flat to see its details.')}</p>
    </section>
  )
}

function Legend({ optional, children }: { optional: boolean; children: ReactNode }) {
  const on = useUi((s) => s.showStatus)
  const setOn = useUi((s) => s.setShowStatus)
  return (
    <div className="legend">
      {optional && (
        <button type="button" className="legend__toggle" aria-pressed={on} onClick={() => setOn(!on)}>
          <Symbol name="available" />
          {t('Show available flats')}
        </button>
      )}
      {(on || !optional) && <StatusKey />}
      {children}
    </div>
  )
}

function StatusKey() {
  return (
    <ul className="legend__key" aria-label={t('Status colours')}>
      {(['available', 'on-hold', 'sold'] as const).map((s) => (
        <li key={s} className={`legend__item status-${s}`}>
          <span className="legend__swatch" aria-hidden="true">
            {STATUS_ICON[s]}
          </span>
          {t(STATUS_LABEL[s])}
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
      <strong>{t('Flat {id}', { id: unit.id })}</strong> · {typeLabel(unit)}
      <br />
      {t('{area} carpet', { area: formatSqft(unit.carpetArea) })} · <StatusBadge status={unit.status} />
    </div>
  )
}

function NotFound({ what }: { what: string }) {
  return (
    <main className="page">
      <h1>{t('{what} was not found', { what })}</h1>
      <p>
        <Link to="/">{t('Back to the building')}</Link> · <Link to="/list">{t('List of all flats')}</Link>
      </p>
    </main>
  )
}
