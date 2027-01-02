// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { isSampleData, project, typeLabel } from '../data'
import { activeFilters, matchesFilters, matchesSearch } from '../lib/filters'
import { COMPASS_NAMES, formatSqft } from '../lib/format'
import { usePhone } from '../lib/usePhone'
import { useFilters } from '../state/filters'
import { useStaff, useUnits } from '../state/staff'
import { BookingSwitch, StaffBar, StaleNote } from '../ui/Booking'
import { FilterFields } from '../ui/FilterFields'
import { FloorChart } from '../ui/FloorChart'
import { LangSwitch } from '../ui/LangSwitch'
import { LegalNote } from '../ui/LegalNote'
import { Price } from '../ui/Price'
import { SaveButton } from '../ui/SaveButton'
import { ShortlistLink } from '../ui/ShortlistLink'
import { SampleTag, StatusBadge } from '../ui/StatusBadge'
import { t } from '../lib/lang'

export function ListPage() {
  const [params] = useSearchParams()
  const [query, setQuery] = useState('')
  const { filters, clear } = useFilters()
  const phone = usePhone()
  const units = useUnits()
  const staff = useStaff((s) => s.prices !== null)
  const search = useRef<HTMLInputElement>(null)

  const rows = useMemo(() => units.filter((u) => matchesFilters(u, filters) && matchesSearch(u, query)), [units, filters, query])
  const active = activeFilters(filters)

  return (
    <main className="page page--list">
      {params.has('no3d') && (
        <p className="notice" role="status">
          {t('Your browser can’t show the 3D view, so here is the full list of flats.')}
        </p>
      )}
      <header className="page__head">
        <div>
          <h1 className="list-title">
            <img src={`${import.meta.env.BASE_URL}logo-mark.svg`} alt="" width="35" height="32" />
            <span>
              {project.name} · {t(project.block)}
            </span>
          </h1>
          <p className="muted">
            {t(project.address.line)}, {t(project.address.locality)}, {t(project.address.district)} ·{' '}
            {t('{n} flats on {floors} floors above {ground}', { n: units.length, floors: project.building.residentialFloors, ground: t(project.building.groundFloorUse).toLowerCase() })}
          </p>
        </div>
        <nav className="list-nav" aria-label={t('Views')}>
          <ShortlistLink />
          <Link className="btn" to="/enquire" aria-label={t('Ask us a question')}>
            {t('Ask us')}
          </Link>
          <Link className="btn" to="/">
            {t('3D view')}
          </Link>
          <LangSwitch />
        </nav>
      </header>

      {phone && <FloorChart shown={new Set(rows.map((u) => u.id))} />}

      <form className="list-filters" role="search" onSubmit={(e) => e.preventDefault()}>
        <label className="filter-field list-filters__search">
          {t('Search')}
          <input
            ref={search}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('e.g. 7C, 3BHK, floor 5, sold')}
          />
        </label>
        {phone ? (
          <details className="list-filters__fold">
            <summary className="btn">
              {t('Filters')}
              {active > 0 && (
                <span className="count">
                  {active}
                  <span className="sr-only"> {t('on')}</span>
                </span>
              )}
            </summary>
            <FilterFields />
          </details>
        ) : (
          <FilterFields />
        )}
      </form>

      <p className="muted" aria-live="polite">
        {t('Showing {n} of {all} flats.', { n: rows.length, all: units.length })} {isSampleData && <SampleTag>{t('Prices and areas are sample data')}</SampleTag>}
      </p>

      <StaleNote />
      <StaffBar />

      {rows.length === 0 && (
        <div className="list-empty">
          <p>{t('No flats match. Try a wider choice.')}</p>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setQuery('')
              clear()
              search.current?.focus()
            }}
          >
            {t('Clear search and filters')}
          </button>
        </div>
      )}

      <div className="table-wrap" hidden={rows.length === 0}>
        <table className={`flats${staff ? ' flats--staff' : ''}`}>
          <thead>
            <tr>
              <th scope="col" className="flats__save">
                <span className="sr-only">{t('Save')}</span>
              </th>
              <th scope="col">{t('Flat')}</th>
              <th scope="col">{t('Type')}</th>
              <th scope="col">{t('Price')}</th>
              <th scope="col">{t('Status')}</th>
              <th scope="col">{t('Carpet area')}</th>
              <th scope="col">{t('Floor')}</th>
              <th scope="col">{t('Facing')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id}>
                <td className="flats__save">
                  <SaveButton id={u.id} compact />
                </td>
                <th scope="row">
                  <Link to={`/flat/${u.id}`}>{t('Flat {id}', { id: u.id })}</Link>
                </th>
                <td>{typeLabel(u)}</td>
                <td className="flats__price">
                  <Price unit={u} />
                </td>
                <td>
                  <StatusBadge status={u.status} />
                  {staff && <BookingSwitch unit={u} />}
                </td>
                <td>{formatSqft(u.carpetArea)}</td>
                <td>{u.floor}</td>
                <td>{t(COMPASS_NAMES[u.facing])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <LegalNote />
    </main>
  )
}
