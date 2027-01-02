// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useId, useRef } from 'react'
import { floors, isPlaceholder, isSampleData, project, units } from '../data'
import type { Compass } from '../data/schema'
import { activeFilters, budgetSteps, withFloor, type Filters } from '../lib/filters'
import { COMPASS_NAMES, formatINR } from '../lib/format'
import { useFilters } from '../state/filters'
import { useUnits } from '../state/staff'
import { SampleTag } from './StatusBadge'
import { t } from '../lib/lang'

const TYPES: [Filters['type'], string][] = [
  ['all', 'All types'],
  ['1BHK', '1 BHK'],
  ['2BHK', '2 BHK'],
  ['3BHK', '3 BHK'],
]
const DIRECTIONS = (Object.keys(COMPASS_NAMES) as Compass[]).filter((c) => units.some((u) => u.facing === c))

const toNumber = (value: string) => (value === '' ? null : Number(value))

export function FilterFields() {
  const { filters, set, clear } = useFilters()
  const live = useUnits()
  const budgets = project.pricing.show ? budgetSteps(live) : []
  const id = useId()
  const first = useRef<HTMLSelectElement>(null)

  return (
    <div className="filter-fields">
      <div className="filter-field">
        <label htmlFor={`${id}type`}>{t('Type')}</label>
        <select ref={first} id={`${id}type`} value={filters.type} onChange={(e) => set({ type: e.target.value as Filters['type'] })}>
          {TYPES.map(([value, label]) => (
            <option key={value} value={value}>
              {t(label)}
            </option>
          ))}
        </select>
      </div>

      <div className="filter-field">
        <span className="filter-field__label">
          <label htmlFor={`${id}facing`}>{t('Facing')}</label>
          {isPlaceholder('orientation.roadBearing') && <SampleTag>{t('To confirm')}</SampleTag>}
        </span>
        <select id={`${id}facing`} value={filters.facing} onChange={(e) => set({ facing: e.target.value as Filters['facing'] })}>
          <option value="all">{t('Any side')}</option>
          {DIRECTIONS.map((c) => (
            <option key={c} value={c}>
              {t(COMPASS_NAMES[c])}
            </option>
          ))}
        </select>
      </div>

      {(['minFloor', 'maxFloor'] as const).map((end) => (
        <div className="filter-field" key={end}>
          <label htmlFor={id + end}>{end === 'minFloor' ? t('Lowest floor') : t('Highest floor')}</label>
          <select id={id + end} value={filters[end] ?? ''} onChange={(e) => set(withFloor(filters, end, toNumber(e.target.value)))}>
            <option value="">{t('Any')}</option>
            {floors.map((f) => (
              <option key={f} value={f}>
                {t('Floor {n}', { n: f })}
              </option>
            ))}
          </select>
        </div>
      ))}

      {budgets.length > 0 && (
        <div className="filter-field">
          <span className="filter-field__label">
            <label htmlFor={`${id}price`}>{t('Highest price')}</label>
            {isSampleData && <SampleTag>{t('Sample')}</SampleTag>}
          </span>
          <select id={`${id}price`} value={filters.maxPrice ?? ''} onChange={(e) => set({ maxPrice: toNumber(e.target.value) })}>
            <option value="">{t('Any price')}</option>
            {budgets.map((p) => (
              <option key={p} value={p}>
                {t('Up to {price}', { price: formatINR(p) })}
              </option>
            ))}
          </select>
        </div>
      )}

      <label className="filter-check">
        <input type="checkbox" checked={filters.availableOnly} onChange={(e) => set({ availableOnly: e.target.checked })} />
        {t('Available only')}
      </label>

      {activeFilters(filters) > 0 && (
        <button
          type="button"
          className="btn filter-fields__clear"
          onClick={() => {
            clear()
            first.current?.focus()
          }}
        >
          {t('Clear filters')}
        </button>
      )}
    </div>
  )
}
