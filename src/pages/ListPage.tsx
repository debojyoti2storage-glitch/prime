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
import { LegalNote } from '../ui/LegalNote'
import { Price } from '../ui/Price'
import { SaveButton } from '../ui/SaveButton'
import { ShortlistLink } from '../ui/ShortlistLink'
import { SampleTag, StatusBadge } from '../ui/StatusBadge'

export function ListPage() {
  const [params] = useSearchParams()
  const [query, setQuery] = useState('')
  const { filters, clear } = useFilters()
  const phone = usePhone()
  const units = useUnits()
  const staff = useStaff((s) => s.password !== null)
  const search = useRef<HTMLInputElement>(null)

  const rows = useMemo(() => units.filter((u) => matchesFilters(u, filters) && matchesSearch(u, query)), [units, filters, query])
  const active = activeFilters(filters)

  return (
    <main className="page page--list">
      {params.has('no3d') && (
        <p className="notice" role="status">
          Your browser can&rsquo;t show the 3D view, so here is the full list of flats.
        </p>
      )}
      <header className="page__head">
        <div>
          <h1 className="list-title">
            <img src={`${import.meta.env.BASE_URL}logo-mark.png`} alt="" width="35" height="32" />
            <span>
              {project.name} · {project.block}
            </span>
          </h1>
          <p className="muted">
            {project.address.line}, {project.address.locality}, {project.address.district} · {units.length} flats on{' '}
            {project.building.residentialFloors} floors above {project.building.groundFloorUse.toLowerCase()}
          </p>
        </div>
        <nav className="list-nav" aria-label="Views">
          <ShortlistLink />
          <Link className="btn" to="/enquire" aria-label="Ask us a question">
            Ask us
          </Link>
          <Link className="btn" to="/">
            3D view
          </Link>
        </nav>
      </header>

      <form className="list-filters" role="search" onSubmit={(e) => e.preventDefault()}>
        <label className="filter-field list-filters__search">
          Search
          <input
            ref={search}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. 7C, 3BHK, floor 5, sold"
          />
        </label>
        {phone ? (
          <details className="list-filters__fold">
            <summary className="btn">
              Filters
              {active > 0 && (
                <span className="count">
                  {active}
                  <span className="sr-only"> on</span>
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
        Showing {rows.length} of {units.length} flats. {isSampleData && <SampleTag>Prices and areas are sample data</SampleTag>}
      </p>

      <StaleNote />
      <StaffBar />

      {rows.length === 0 && (
        <div className="list-empty">
          <p>No flats match. Try a wider choice.</p>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setQuery('')
              clear()
              search.current?.focus()
            }}
          >
            Clear search and filters
          </button>
        </div>
      )}

      <div className="table-wrap" hidden={rows.length === 0}>
        <table className={`flats${staff ? ' flats--staff' : ''}`}>
          <thead>
            <tr>
              <th scope="col" className="flats__save">
                <span className="sr-only">Save</span>
              </th>
              <th scope="col">Flat</th>
              <th scope="col">Type</th>
              <th scope="col">Price</th>
              <th scope="col">Status</th>
              <th scope="col">Carpet area</th>
              <th scope="col">Floor</th>
              <th scope="col">Facing</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id}>
                <td className="flats__save">
                  <SaveButton id={u.id} compact />
                </td>
                <th scope="row">
                  <Link to={`/flat/${u.id}`}>Flat {u.id}</Link>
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
                <td>{COMPASS_NAMES[u.facing]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <LegalNote />
    </main>
  )
}
