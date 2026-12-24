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
import '../styles/print.css'

/** The four pages about one flat. They stay hidden on the screen; `onReady` says that all pictures are in. */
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
    <img src={`${import.meta.env.BASE_URL}print/${unit.position}-${state}.webp`} alt={`Flat ${unit.id} from above, ${state}, with room names and sizes`} />
  )
  const pages = [
    { title: '2D plan', body: <><FlatPlan unit={unit} furnished={false} /><Compass plan /></> },
    { title: 'From above, furnished (example furniture)', body: picture('furnished') },
    { title: 'From above, unfurnished', body: picture('unfurnished') },
    {
      title: `Where it is on the ${ordinal(unit.floor)} floor`,
      body: (
        <div className="print__floor">
          <FloorPlan unit={unit} />
          <div className="print__key">
            <p><i className="is-this" /> Flat {unit.id}, {kind}</p>
            {others.length > 0 && <p><i className="is-same" /> Other {kind} flats on this floor: {others.join(', ')}</p>}
            <p><i /> Other flats</p>
            <p><svg viewBox="0 0 24 24"><path d="M1 1h22v22H1zM1 6.5h22M1 12h22M1 17.5h22" /></svg> Stairs 1 and 2</p>
            <p><svg viewBox="0 0 24 24"><path d="M1 1h22v22H1zL23 23M23 1L1 23" /></svg> Lifts 1 and 2</p>
            {divided.length > 0 && <p>{divided.join(' and ')}: one flat divided into two. The walls inside are not drawn yet.</p>}
            <p className="print__road">The road is at the lower end of the drawing.</p>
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
              <span>{project.block} · {project.address.locality}</span>
            </div>
            <div>
              <strong>Flat {unit.id} · {kind}</strong>
              <span>
                {ordinal(unit.floor)} floor · {formatSqft(unit.carpetArea)} carpet + {formatSqft(unit.verandahArea)} balcony · {COMPASS_NAMES[unit.facing].toLowerCase()} facing
              </span>
            </div>
          </header>
          <h2>{p.title}</h2>
          <div className="print__body">{p.body}</div>
          <LegalNote />
          <p className="print__end">
            <span>{project.contacts.phones.join(' · ')} · {siteRoot().replace(/^https?:\/\//, '')}/flat/{unit.id}</span>
            <span>Page {i + 1} of {pages.length} · printed {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
          </p>
        </section>
      ))}
    </div>,
    document.body,
  )
}
