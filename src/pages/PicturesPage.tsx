// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { Link } from 'react-router'
import { project } from '../data'
import { LegalNote } from '../ui/LegalNote'
import { t } from '../lib/lang'
import '../styles/pictures.css'

const FILES = import.meta.glob<string>('../assets/outside/*.webp', { query: '?url', import: 'default', eager: true })
const VIEWS = [
  ['road', 'From the road side'],
  ['front', 'Front'],
  ['gate', 'Gate'],
  ['street', 'Along the road'],
  ['air', 'From the air'],
  ['back', 'Back'],
] as const

export function PicturesPage() {
  return (
    <main className="page">
      <header className="page__head">
        <div>
          <h1>{t('{block} in pictures', { block: t(project.block) })}</h1>
          <p className="muted">{t('Artist’s impression. The surroundings are examples. Tap a picture to see it large.')}</p>
        </div>
        <nav className="actions" aria-label={t('Other pages')}>
          <Link className="btn" to="/">
            {t('3D view')}
          </Link>
          <Link className="btn" to="/list">
            {t('List of all flats')}
          </Link>
        </nav>
      </header>
      <ul className="pictures">
        {VIEWS.map(([id, label]) => (
          <li key={id}>
            <a href={FILES[`../assets/outside/${id}.webp`]}>
              <img src={FILES[`../assets/outside/${id}-small.webp`]} alt={`${t(project.block)}: ${t(label).toLowerCase()}`} width="900" height="506" loading="lazy" />
              {t(label)}
            </a>
          </li>
        ))}
      </ul>
      <p className="muted">{t('To see the rooms, open a flat and choose “Realistic”.')}</p>
      <LegalNote />
    </main>
  )
}
