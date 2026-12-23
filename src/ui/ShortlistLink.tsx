import { useState } from 'react'
import { Link } from 'react-router'
import { useShortlist } from '../state/shortlist'

export function ShortlistLink() {
  const n = useShortlist((s) => s.ids.length)
  const label = `Shortlist, ${n} ${n === 1 ? 'flat' : 'flats'}`
  // Screen readers hear the count only when it changes, not each time a page opens.
  const [seen, setSeen] = useState({ n, say: '' })
  if (seen.n !== n) setSeen({ n, say: label })
  return (
    <>
      <Link className="btn btn--ghost shortlist-link" to="/shortlist" aria-label={label} title="Your shortlist">
        <span className="save__heart" aria-hidden="true">
          {n > 0 ? '♥' : '♡'}
        </span>
        <span className="shortlist-link__count" aria-hidden="true">
          {n}
        </span>
      </Link>
      <span className="sr-only" role="status">
        {seen.say}
      </span>
    </>
  )
}
