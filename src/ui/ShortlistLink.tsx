// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useState } from 'react'
import { Link } from 'react-router'
import { useShortlist } from '../state/shortlist'
import { Symbol } from './Symbol'
import { t } from '../lib/lang'

export function ShortlistLink() {
  const n = useShortlist((s) => s.ids.length)
  const label = n === 1 ? t('Shortlist, 1 flat') : t('Shortlist, {n} flats', { n })
  const [seen, setSeen] = useState({ n, say: '' })
  if (seen.n !== n) setSeen({ n, say: label })
  return (
    <>
      <Link className="btn btn--icon" to="/shortlist" aria-label={label} title={t('Your shortlist')}>
        <Symbol name="heart" filled={n > 0} />
        {n > 0 && (
          <span className="count" aria-hidden="true">
            {n}
          </span>
        )}
      </Link>
      <span className="sr-only" role="status">
        {seen.say}
      </span>
    </>
  )
}
