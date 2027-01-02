// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { Link } from 'react-router'
import { floorPlate, floors, getType, project, typeLabel } from '../data'
import { STATUS_ICON, STATUS_LABEL } from '../lib/format'
import { t } from '../lib/lang'
import { useUnits } from '../state/staff'

export function FloorChart({ shown }: { shown: Set<string> }) {
  const units = useUnits()
  const free = units.filter((u) => u.status === 'available' && shown.has(u.id)).length
  return (
    <section className="chart" aria-labelledby="chart-title">
      <h2 id="chart-title">{free === 1 ? t('1 free flat') : t('{n} free flats', { n: free })}</h2>
      <p className="muted">{t('Green is free: tap it to see the flat.')}</p>
      <table>
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">{t('Floor')}</span>
            </th>
            {floorPlate.slots.map((s) => (
              <th key={s.id} scope="col">
                {s.id} <small>{getType(s.type).label}</small>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...floors].reverse().map((f) => (
            <tr key={f}>
              <th scope="row">{f}</th>
              {floorPlate.slots.map((s) => (
                <td key={s.id}>
                  {units
                    .filter((u) => u.floor === f && u.position === s.id)
                    .map((u) => (
                      <Link key={u.id} to={`/flat/${u.id}`} className={`chart__flat is-${u.status}${shown.has(u.id) ? '' : ' is-out'}`} aria-label={`${u.id}, ${typeLabel(u)}, ${t(STATUS_LABEL[u.status])}`}>
                        {u.status === 'available' ? u.id : STATUS_ICON[u.status]}
                      </Link>
                    ))}
                </td>
              ))}
            </tr>
          ))}
          <tr className="chart__ground">
            <th scope="row">G</th>
            <td colSpan={floorPlate.slots.length}>{t(project.building.groundFloorUse)}</td>
          </tr>
        </tbody>
      </table>
      <ul className="chart__key" aria-label={t('Status colours')}>
        {(['available', 'on-hold', 'sold'] as const)
          .filter((s) => units.some((u) => u.status === s))
          .map((s) => (
            <li key={s}>
              <i className={`chart__flat is-${s}`} aria-hidden="true">
                {s === 'available' ? '' : STATUS_ICON[s]}
              </i>{' '}
              {t(STATUS_LABEL[s])}
            </li>
          ))}
      </ul>
    </section>
  )
}
