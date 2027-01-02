// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useUi } from '../state/store'

export function Rain() {
  const weather = useUi((s) => s.weather)
  if (!weather?.rain) return null
  return (
    <div className="rain" aria-hidden="true">
      <i style={{ opacity: 0.25 + 0.45 * weather.rain }} />
      <i style={{ opacity: 0.15 + 0.35 * weather.rain }} />
      {weather.thunder && <b />}
    </div>
  )
}
