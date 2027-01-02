// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { getType, isPlaceholder } from '../data'
import type { Unit } from '../data/schema'
import { compassPoint } from '../lib/compass'
import { COMPASS_NAMES } from '../lib/format'
import { t } from '../lib/lang'
import { DAY, SEASONS, STEPS, sunAt, sunHours, sunlit, type Season } from '../lib/sun'
import { FlatPlan } from './FlatPlan'
import { SampleTag } from './StatusBadge'
import '../styles/sun.css'

const SEASON_LABELS: Record<Season, string> = { summer: 'Summer, 15 May', winter: 'Winter, 21 December' }
const CELL = 0.125
const HALF = ['', '¼', '½', '¾']

const clock = (minutes: number) => new Date(2026, 0, 1, 0, minutes).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
const percent = (step: number) => `${(Math.min(STEPS, Math.max(0, step)) / STEPS) * 100}%`

function now(): { season: Season; step: number } {
  const d = new Date()
  const minutes = d.getHours() * 60 + d.getMinutes()
  return {
    season: d.getMonth() >= 3 && d.getMonth() <= 8 ? 'summer' : 'winter',
    step: ((minutes >= 7 * 60 && minutes <= 16 * 60 ? Math.round(minutes / DAY.step) * DAY.step : 9 * 60) - DAY.from) / DAY.step,
  }
}

function stretches(day: boolean[]): [number, number][] {
  const out: [number, number][] = []
  day.forEach((on, i) => {
    if (!on) return
    if (out.length && out.at(-1)![1] === i - 0.5) out.at(-1)![1] = i + 0.5
    else out.push([i - 0.5, i + 0.5])
  })
  return out
}

function hoursOf(day: boolean[]): string {
  const quarters = day.filter(Boolean).length * (DAY.step / 15)
  if (quarters === 0) return t('no direct sun')
  const whole = Math.floor(quarters / 4)
  return t('{n} h', { n: `${whole || ''}${HALF[quarters % 4]}` })
}

export function SunInFlat({ unit, furnished }: { unit: Unit; furnished: boolean }) {
  const [{ season, step }, set] = useState(now)
  const minutes = DAY.from + step * DAY.step
  const drawn = useDeferredValue(minutes)
  const lit = useMemo(() => sunlit(unit, SEASONS[season], drawn, CELL), [unit, season, drawn])
  const [hours, setHours] = useState<{ of: string; day: Map<string, boolean[]> } | null>(null)
  const wanted = `${unit.id} ${season}`
  useEffect(() => {
    const id = setTimeout(() => setHours({ of: wanted, day: sunHours(unit, season) }), 50)
    return () => clearTimeout(id)
  }, [wanted])

  const sun = sunAt(SEASONS[season], minutes)
  const place =
    sun.altitude < 3
      ? t('The sun is too low or not up.')
      : t('Sun in the {side}, {n}° high', { side: t(COMPASS_NAMES[compassPoint(sun.bearing)]).toLowerCase(), n: Math.round(sun.altitude) })

  return (
    <div className="sun-page">
      <div className="plan-page__sheet">
        <FlatPlan unit={unit} furnished={furnished} sun={{ lit, cell: CELL }} />
      </div>
      <section className="sun" aria-labelledby="sun-title">
        <div className="sun__head">
          <h2 id="sun-title">{t('Sun in flat {id}', { id: unit.id })}</h2>
          {isPlaceholder('orientation.roadBearing') && <SampleTag>{t('To confirm')}</SampleTag>}
          <div className="furnish__switch" role="group" aria-label={t('Time of year')}>
            {(Object.keys(SEASONS) as Season[]).map((s) => (
              <button key={s} type="button" className="furnish__btn" aria-pressed={s === season} onClick={() => set({ season: s, step })}>
                {t(SEASON_LABELS[s])}
              </button>
            ))}
          </div>
        </div>
        <p className="sun__now" role="status">
          <strong>{clock(minutes)}</strong> · {place}
        </p>
        <div className="sun__day" style={{ '--at': percent(step) } as React.CSSProperties}>
          <input
            type="range"
            min={0}
            max={STEPS}
            value={step}
            aria-label={t('Time of day')}
            aria-valuetext={clock(minutes)}
            onChange={(e) => set({ season, step: Number(e.target.value) })}
          />
          <div className="sun__hours" aria-hidden="true">
            {[6, 9, 12, 15, 18].map((h) => (
              <span key={h} style={{ left: percent((h * 60 - DAY.from) / DAY.step) }}>
                {h > 12 ? h - 12 : h} {h < 12 ? 'am' : 'pm'}
              </span>
            ))}
          </div>
          <ul>
            {getType(unit.type)
              .rooms.filter((r) => r.kind !== 'passage')
              .map((r) => {
                const day = hours?.of === wanted ? hours.day.get(r.id) : undefined
                return (
                  <li key={r.id}>
                    <span className="sun__room">{t(r.name)}</span> <span className="sun__total">{day ? hoursOf(day) : '…'}</span>
                    <span className="sun__track" aria-hidden="true">
                      {day && stretches(day).map(([from, to]) => <i key={from} style={{ left: percent(from), right: `calc(100% - ${percent(to)})` }} />)}
                    </span>
                  </li>
                )
              })}
          </ul>
        </div>
        <p className="fine">
          {t('Yellow is sun on the floor; pale yellow is sun higher up, on beds, tables and walls.')}{' '}
          {t('Worked out from the direction of our building, its windows and sunshades and the blocks around it, for a clear sky with the doors open. Block 7, which is proposed, is counted in. Trees and curtains are not.')}
        </p>
      </section>
    </div>
  )
}
