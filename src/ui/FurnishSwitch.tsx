import { useLayoutEffect } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { viewSearch } from '../lib/furnished'
import { useUi } from '../state/store'

const CHOICES = [
  { furnished: true, label: 'Furnished' },
  { furnished: false, label: 'Unfurnished' },
] as const

/** Furnished or empty rooms. The choice is kept between views and flats, and in the address. */
export function FurnishSwitch() {
  const furnished = useUi((s) => s.furnished)
  const setFurnished = useUi((s) => s.setFurnished)
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const asked = new URLSearchParams(search).get('furnished') === 'no'

  // An address that asks for the empty flat decides; otherwise the visitor's last choice is written into it.
  useLayoutEffect(() => {
    if (asked) setFurnished(false)
    else if (!useUi.getState().furnished) void navigate({ pathname, search: viewSearch(search, false) }, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new address may change the choice
  }, [pathname, search])

  const choose = (next: boolean) => {
    setFurnished(next)
    void navigate({ pathname, search: viewSearch(search, next) }, { replace: true })
  }

  // Two buttons rather than radio buttons, because in walk mode the arrow keys must go on walking.
  return (
    <div className="furnish__switch" role="group" aria-label="Show the rooms">
      {CHOICES.map((c) => (
        <button key={c.label} type="button" className="furnish__btn" aria-pressed={furnished === c.furnished} onClick={() => choose(c.furnished)}>
          {c.label}
        </button>
      ))}
    </div>
  )
}

export function FittingsNote() {
  const furnished = useUi((s) => s.furnished)
  return furnished ? null : <p className="furnish__note">Fittings shown are an example; ask us what is included.</p>
}
