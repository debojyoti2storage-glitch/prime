// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useLocation } from 'react-router'
import { LANGS, lang, type Lang } from '../lib/lang'
import { Symbol } from './Symbol'

export function LangSwitch() {
  const { search } = useLocation()
  const go = (l: string) => {
    const params = new URLSearchParams(search)
    params.set('lang', l)
    window.location.search = params.toString().replaceAll('%2C', ',')
  }
  return (
    <span className="lang">
      <Symbol name="globe" />
      <select aria-label="Language · ভাষা · भाषा" value={lang} onChange={(e) => go(e.target.value)}>
        {(Object.keys(LANGS) as Lang[]).map((l) => (
          <option key={l} value={l} lang={l}>
            {LANGS[l]}
          </option>
        ))}
      </select>
    </span>
  )
}
