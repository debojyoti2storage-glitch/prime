import { Link } from 'react-router'
import { isDivided } from '../data'
import type { Unit } from '../data/schema'
import { FlatDetails } from '../ui/FlatDetails'
import { FlatPlan } from '../ui/FlatPlan'
import { LegalNote } from '../ui/LegalNote'

/** Flat page for browsers without WebGL. */
export function FlatFallbackPage({ unit }: { unit: Unit }) {
  return (
    <main className="page">
      <nav className="page-nav" aria-label="Back">
        <Link to="/list">← List of all flats</Link>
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
