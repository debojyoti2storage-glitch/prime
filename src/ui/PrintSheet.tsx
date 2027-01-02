// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { isDivided, project, typeLabel, units } from '../data'
import type { Unit } from '../data/schema'
import { siteRoot } from '../lib/env'
import { COMPASS_NAMES, formatSqft, ordinal } from '../lib/format'
import { Compass } from './Compass'
import { FlatPlan } from './FlatPlan'
import { FloorPlan } from './FloorPlan'
import { LegalNote } from './LegalNote'
import { t } from '../lib/lang'
import '../styles/print.css'

export default function PrintSheet({ unit, onReady, onFail }: { unit: Unit; onReady: () => void; onFail: () => void }) {
  const sheet = useRef<HTMLDivElement>(null)
  const kind = typeLabel(unit)
  const others = units.filter((u) => u.floor === unit.floor && u.id !== unit.id && typeLabel(u) === kind).map((u) => u.id)

  const divided = units.filter((u) => u.floor === unit.floor && isDivided(u)).map((u) => u.id)

  useEffect(() => {
    let on = true
    Promise.all([...sheet.current!.querySelectorAll('img')].map((img) => img.decode())).then(
      () => on && onReady(),
      () => on && onFail(),
    )
    return () => {
      on = false
    }
  }, [onReady, onFail])

  const picture = (state: 'furnished' | 'unfurnished') => (
    <img src={`${import.meta.env.BASE_URL}print/${unit.position}-${state}.webp`} alt={t(state === 'furnished' ? 'Flat {id} from above, furnished, with room names and sizes' : 'Flat {id} from above, unfurnished, with room names and sizes', { id: unit.id })} />
  )
  const pages = [
    { title: t('2D plan'), body: <><FlatPlan unit={unit} furnished={false} /><Compass plan /></> },
    { title: t('From above, furnished (example furniture)'), body: picture('furnished') },
    { title: t('From above, unfurnished'), body: picture('unfurnished') },
    {
      title: t('Where it is on the {nth} floor', { nth: ordinal(unit.floor), n: unit.floor }),
      body: (
        <div className="print__floor">
          <FloorPlan unit={unit} />
          <div className="print__key">
            <p><i className="is-this" /> {t('Flat {id}', { id: unit.id })}, {kind}</p>
            {others.length > 0 && <p><i className="is-same" /> {t('Other {type} flats on this floor: {ids}', { type: kind, ids: others.join(', ') })}</p>}
            <p><i /> {t('Other flats')}</p>
            <p><svg viewBox="0 0 24 24"><path d="M1 1h22v22H1zM1 6.5h22M1 12h22M1 17.5h22" /></svg> {t('Stairs 1 and 2')}</p>
            <p><svg viewBox="0 0 24 24"><path d="M1 1h22v22H1zL23 23M23 1L1 23" /></svg> {t('Lifts 1 and 2')}</p>
            {divided.length > 0 && <p>{divided.join(' + ')}: {t('one flat divided into two. The walls inside are not drawn yet.')}</p>}
            <p className="print__road">{t('The road is at the lower end of the drawing.')}</p>
            <Compass plan />
          </div>
        </div>
      ),
    },
  ]
  return createPortal(
    <div className="print" ref={sheet}>
      {pages.map((p, i) => (
        <section key={p.title} className="print__page">
          <header>
            <div>
              <strong>{project.name}</strong>
              <span>{t(project.block)} · {t(project.address.locality)}</span>
            </div>
            <div>
              <strong>{t('Flat {id}', { id: unit.id })} · {kind}</strong>
              <span>
                {t('{nth} floor', { nth: ordinal(unit.floor), n: unit.floor })} · {t('{area} carpet', { area: formatSqft(unit.carpetArea) })} + {t('{area} balcony', { area: formatSqft(unit.verandahArea) })} · {t('{side} facing', { side: t(COMPASS_NAMES[unit.facing]).toLowerCase() })}
              </span>
            </div>
          </header>
          <h2>{p.title}</h2>
          <div className="print__body">{p.body}</div>
          <LegalNote />
          <p className="print__end">
            <span>{project.contacts.phones.join(' · ')} · {siteRoot().replace(/^https?:\/\//, '')}/flat/{unit.id}</span>
            <span>{t('Page {n} of {all}', { n: i + 1, all: pages.length })} · {t('printed')} {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
          </p>
        </section>
      ))}
    </div>,
    document.body,
  )
}
