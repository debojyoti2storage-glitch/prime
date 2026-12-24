import { useId, useRef } from 'react'
import { floors, isPlaceholder, isSampleData, project, units } from '../data'
import type { Compass } from '../data/schema'
import { activeFilters, budgetSteps, withFloor, type Filters } from '../lib/filters'
import { COMPASS_NAMES, formatINR } from '../lib/format'
import { useFilters } from '../state/filters'
import { useUnits } from '../state/staff'
import { SampleTag } from './StatusBadge'

const TYPES: [Filters['type'], string][] = [
  ['all', 'All types'],
  ['1BHK', '1 BHK'],
  ['2BHK', '2 BHK'],
  ['3BHK', '3 BHK'],
]
const DIRECTIONS = (Object.keys(COMPASS_NAMES) as Compass[]).filter((c) => units.some((u) => u.facing === c))

const toNumber = (value: string) => (value === '' ? null : Number(value))

/** The filter controls, shared by the 3D view and the list. */
export function FilterFields() {
  const { filters, set, clear } = useFilters()
  const live = useUnits()
  const budgets = project.pricing.show ? budgetSteps(live) : []
  const id = useId()
  const first = useRef<HTMLSelectElement>(null)

  return (
    <div className="filter-fields">
      <div className="filter-field">
        <label htmlFor={`${id}type`}>Type</label>
        <select ref={first} id={`${id}type`} value={filters.type} onChange={(e) => set({ type: e.target.value as Filters['type'] })}>
          {TYPES.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="filter-field">
        <span className="filter-field__label">
          <label htmlFor={`${id}facing`}>Facing</label>
          {isPlaceholder('orientation.roadBearing') && <SampleTag>To confirm</SampleTag>}
        </span>
        <select id={`${id}facing`} value={filters.facing} onChange={(e) => set({ facing: e.target.value as Filters['facing'] })}>
          <option value="all">Any side</option>
          {DIRECTIONS.map((c) => (
            <option key={c} value={c}>
              {COMPASS_NAMES[c]}
            </option>
          ))}
        </select>
      </div>

      {(['minFloor', 'maxFloor'] as const).map((end) => (
        <div className="filter-field" key={end}>
          <label htmlFor={id + end}>{end === 'minFloor' ? 'Lowest floor' : 'Highest floor'}</label>
          <select id={id + end} value={filters[end] ?? ''} onChange={(e) => set(withFloor(filters, end, toNumber(e.target.value)))}>
            <option value="">Any</option>
            {floors.map((f) => (
              <option key={f} value={f}>
                Floor {f}
              </option>
            ))}
          </select>
        </div>
      ))}

      {budgets.length > 0 && (
        <div className="filter-field">
          <span className="filter-field__label">
            <label htmlFor={`${id}price`}>Highest price</label>
            {isSampleData && <SampleTag>Sample</SampleTag>}
          </span>
          <select id={`${id}price`} value={filters.maxPrice ?? ''} onChange={(e) => set({ maxPrice: toNumber(e.target.value) })}>
            <option value="">Any price</option>
            {budgets.map((p) => (
              <option key={p} value={p}>
                Up to {formatINR(p)}
              </option>
            ))}
          </select>
        </div>
      )}

      <label className="filter-check">
        <input type="checkbox" checked={filters.availableOnly} onChange={(e) => set({ availableOnly: e.target.checked })} />
        Available only
      </label>

      {activeFilters(filters) > 0 && (
        <button
          type="button"
          className="btn filter-fields__clear"
          onClick={() => {
            clear()
            // This button goes away, so keyboard users would lose their place.
            first.current?.focus()
          }}
        >
          Clear filters
        </button>
      )}
    </div>
  )
}
