// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { project } from '../data'
import { compassPoint, worldToBearing } from '../lib/compass'
import { COMPASS_NAMES } from '../lib/format'
import { useCompass } from '../state/compass'
import { t } from '../lib/lang'

const PLAN_UP = worldToBearing(0, -1, project.orientation.roadBearing)

export function Compass({ plan = false }: { plan?: boolean }) {
  const camera = useCompass((s) => s.bearing)
  const bearing = plan ? PLAN_UP : camera
  if (bearing === null) return null
  const name = t(COMPASS_NAMES[compassPoint(bearing)]).toLowerCase()
  const label = plan ? t('Compass: the top of the plan is {side}', { side: name }) : t('Compass: looking {side}', { side: name })
  return (
    <div className="compass" role="img" aria-label={label}>
      <svg viewBox="-24 -24 48 48" aria-hidden="true">
        <g className="compass__needle" transform={`rotate(${(-bearing).toFixed(1)})`}>
          <path fill="#ea4335" d="M0 -17L-6 0H0Z" />
          <path fill="#c5221f" d="M0 -17L6 0H0Z" />
          <path fill="#d5d8dc" d="M0 17L-6 0H0Z" />
          <path fill="#b4b9bf" d="M0 17L6 0H0Z" />
        </g>
      </svg>
    </div>
  )
}
