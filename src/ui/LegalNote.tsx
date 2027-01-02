// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import type { ReactNode } from 'react'
import { isSampleData, project } from '../data'
import { useUi } from '../state/store'
import { LangSwitch } from './LangSwitch'
import { t } from '../lib/lang'

function ReraNumber() {
  return <>{project.rera.number ?? <span className="blank">{t('not yet provided')}</span>}</>
}

function ReraLink() {
  const { website } = project.rera
  return (
    <a href={website} target="_blank" rel="noreferrer">
      {website.replace(/^https?:\/\//, '')}
    </a>
  )
}

function WeatherCredit() {
  if (!useUi((s) => s.weather)) return null
  return (
    <span title={t('The sky follows MET Norway’s forecast for Shyamnagar for this hour (CC BY 4.0, simplified). It can differ from the real weather.')}>
      {' '}
      · {t('Weather:')}{' '}
      <a href="https://api.met.no/doc/License" target="_blank" rel="noreferrer">
        MET Norway
      </a>
    </span>
  )
}

function Disclaimer() {
  return (
    <p>
      {t('Artist’s impression; furniture not included; Block 7 is proposed.')}{' '}
      {isSampleData
        ? t('Prices and carpet areas are sample data; please confirm availability with us.')
        : t('Prices, areas and availability can change; please confirm them with us.')}{' '}
      {t('Developer: {name}. © 2026, all rights reserved.', { name: project.developer.name })}
    </p>
  )
}

export function LegalNote({ compact = 'page', children }: { compact?: 'page' | 'bar' | 'fold'; children?: ReactNode }) {
  if (compact === 'fold') {
    return (
      <footer className="legal legal--compact legal--fold">
        <details>
          <summary>
            {t('WBRERA no.:')} <ReraNumber />
            <span className="legal__note"> · {t('Artist’s impression')}</span>
            {children}
          </summary>
          <p>
            {t('State regulator:')} <ReraLink />
            <WeatherCredit />
          </p>
          <Disclaimer />
        </details>
      </footer>
    )
  }
  return (
    <footer className={`legal${compact === 'bar' ? ' legal--compact' : ''}`}>
      <p>
        <strong>{t('WBRERA registration:')}</strong> <ReraNumber /> · <ReraLink />
        {compact === 'bar' && <WeatherCredit />}
        {children}
      </p>
      <Disclaimer />
      {compact === 'page' && <LangSwitch />}
    </footer>
  )
}
