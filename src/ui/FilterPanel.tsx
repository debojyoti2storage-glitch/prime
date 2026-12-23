import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { units } from '../data'
import { activeFilters } from '../lib/filters'
import { useFilters } from '../state/filters'
import { FilterFields } from './FilterFields'
import { ShortlistLink } from './ShortlistLink'
import { TimeSwitch } from './TimeSwitch'

/**
 * Left-hand column of the 3D view: the Filter and Shortlist buttons, and below them
 * either the open filter panel or `children` (the hint or the floor summary).
 */
export function FilterPanel({ matches, children }: { matches: Set<string> | null; children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const active = useFilters((s) => activeFilters(s.filters))
  const button = useRef<HTMLButtonElement>(null)
  const id = useId()
  const n = matches ? matches.size : units.length
  const flats = `${n} ${n === 1 ? 'flat' : 'flats'}`

  const close = () => {
    setOpen(false)
    button.current?.focus()
  }

  // On the document, because after turning the building the focus is no longer in the panel.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <div className="choose">
      <div className="choose__row">
        <button
          ref={button}
          type="button"
          className="btn btn--ghost"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={() => setOpen(!open)}
        >
          Filter
          {active > 0 && (
            <>
              <span className="count" aria-hidden="true">
                {active}
              </span>
              <span className="sr-only">, {active} on</span>
            </>
          )}
        </button>
        <ShortlistLink />
        <TimeSwitch />
      </div>
      {open ? (
        <section id={id} className="filter-panel" aria-label="Filter flats">
          <FilterFields />
          <div className="filter-panel__foot">
            <p role="status">{n === 0 ? 'No flats match' : `${flats} ${n === 1 ? 'matches' : 'match'}`}</p>
            <button type="button" className="btn btn--primary" onClick={close}>
              {n === 0 ? 'Close' : `Show ${flats}`}
            </button>
          </div>
        </section>
      ) : (
        children
      )}
    </div>
  )
}
