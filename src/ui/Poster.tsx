// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { PHONE_QUERY } from '../lib/usePhone'
import { useUi } from '../state/store'

export function Poster({ leaving = false }: { leaving?: boolean }) {
  const base = import.meta.env.BASE_URL
  const time = useUi((s) => (s.time === 'day' ? '' : `-${s.time}`))
  return (
    <picture className={`poster${leaving ? ' is-leaving' : ''}`}>
      <source media={PHONE_QUERY} srcSet={`${base}poster/phone${time}.webp`} />
      <img src={`${base}poster/wide${time}.webp`} alt="" fetchPriority="high" />
    </picture>
  )
}
