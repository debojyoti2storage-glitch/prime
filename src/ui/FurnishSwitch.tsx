// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useLayoutEffect } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { viewSearch } from '../lib/furnished'
import { useUi } from '../state/store'
import { t } from '../lib/lang'

const CHOICES = [
  { furnished: true, label: 'Furnished' },
  { furnished: false, label: 'Unfurnished' },
] as const

export function FurnishSwitch() {
  const furnished = useUi((s) => s.furnished)
  const setFurnished = useUi((s) => s.setFurnished)
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const asked = new URLSearchParams(search).get('furnished') === 'no'

  useLayoutEffect(() => {
    if (asked) setFurnished(false)
    else if (!useUi.getState().furnished) void navigate({ pathname, search: viewSearch(search, false) }, { replace: true })
  }, [pathname, search])

  const choose = (next: boolean) => {
    setFurnished(next)
    void navigate({ pathname, search: viewSearch(search, next) }, { replace: true })
  }

  return (
    <div className="furnish__switch" role="group" aria-label={t('Show the rooms')}>
      {CHOICES.map((c) => (
        <button key={c.label} type="button" className="furnish__btn" aria-pressed={furnished === c.furnished} onClick={() => choose(c.furnished)}>
          {t(c.label)}
        </button>
      ))}
    </div>
  )
}

export function FittingsNote() {
  const furnished = useUi((s) => s.furnished)
  return furnished ? null : <p className="furnish__note">{t('Fittings shown are an example; ask us what is included.')}</p>
}
