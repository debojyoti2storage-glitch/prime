// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { units } from '../data'
import { activeFilters } from '../lib/filters'
import { usePhone } from '../lib/usePhone'
import { useFilters } from '../state/filters'
import { FilterFields } from './FilterFields'
import { LangSwitch } from './LangSwitch'
import { ShortlistLink } from './ShortlistLink'
import { Symbol } from './Symbol'
import { TimeSwitch } from './TimeSwitch'
import { t } from '../lib/lang'

export function FilterPanel({ matches, children }: { matches: Set<string> | null; children?: ReactNode }) {
  const phone = usePhone()
  const [open, setOpen] = useState(false)
  const active = useFilters((s) => activeFilters(s.filters))
  const button = useRef<HTMLButtonElement>(null)
  const id = useId()
  const n = matches ? matches.size : units.length
  const flats = n === 1 ? t('1 flat') : t('{n} flats', { n })

  const close = () => {
    setOpen(false)
    button.current?.focus()
  }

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
          className="btn btn--icon"
          title={t('Filter flats')}
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={() => setOpen(!open)}
        >
          <Symbol name="filter" />
          <span className="sr-only">{t('Filter')}</span>
          {active > 0 && (
            <>
              <span className="count" aria-hidden="true">
                {active}
              </span>
              <span className="sr-only">, {t('{n} on', { n: active })}</span>
            </>
          )}
        </button>
        <ShortlistLink />
        <TimeSwitch />
        {!phone && <LangSwitch />}
      </div>
      {open ? (
        <section id={id} className="filter-panel" aria-label={t('Filter flats')}>
          <FilterFields />
          <div className="filter-panel__foot">
            <p role="status">{n === 0 ? t('No flats match') : n === 1 ? t('1 flat matches') : t('{n} flats match', { n })}</p>
            <button type="button" className="btn btn--primary" onClick={close}>
              {n === 0 ? t('Close') : t('Show {flats}', { flats })}
            </button>
          </div>
        </section>
      ) : (
        children
      )}
    </div>
  )
}
