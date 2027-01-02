// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { Link } from 'react-router'
import { isDivided } from '../data'
import type { Unit } from '../data/schema'
import { FlatDetails } from '../ui/FlatDetails'
import { FlatPlan } from '../ui/FlatPlan'
import { LegalNote } from '../ui/LegalNote'
import { t } from '../lib/lang'

export function FlatFallbackPage({ unit }: { unit: Unit }) {
  return (
    <main className="page">
      <nav className="page-nav" aria-label={t('Back')}>
        <Link to="/list">← {t('List of all flats')}</Link>
      </nav>
      <FlatDetails unit={unit} headingLevel={1} show3d={false} />
      {!isDivided(unit) && (
        <div className="plan-page__sheet">
          <FlatPlan unit={unit} />
        </div>
      )}
      <LegalNote />
    </main>
  )
}
