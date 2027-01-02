// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useState } from 'react'
import nearby from '../../data/nearby.json'
import { driveTime } from '../lib/travel'
import { t } from '../lib/lang'

export function Nearby() {
  const [paused, setPaused] = useState(false)
  const list = (copy: boolean) => (
    <ul inert={copy}>
      {nearby.map((n) => (
        <li key={n.place}>
          <span aria-hidden="true">{n.icon}</span> {t(n.place)} <b>{driveTime(n.km)}</b> <small>{t('{n} km', { n: n.km })}</small>
        </li>
      ))}
      <li>
        <small>
          {t('About, by car in usual traffic. Roads:')} ©{' '}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            OpenStreetMap contributors
          </a>
        </small>
      </li>
    </ul>
  )
  return (
    <section className={`nearby${paused ? ' is-paused' : ''}`} aria-label={t('Time by car to the site')}>
      <strong>
        <span className="wide-only">{t('By car to the site')}</span>
        <span className="phone-only">{t('To the site')}</span>
      </strong>
      <div className="nearby__line">
        <div className="nearby__track">
          {list(false)}
          {list(true)}
        </div>
      </div>
      <button type="button" aria-label={paused ? t('Start the moving line') : t('Stop the moving line')} onClick={() => setPaused(!paused)}>
        <span aria-hidden="true">{paused ? '▶' : '❚❚'}</span>
      </button>
    </section>
  )
}
