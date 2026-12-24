import { project } from '../data'
import { compassPoint, worldToBearing } from '../lib/compass'
import { COMPASS_NAMES } from '../lib/format'
import { useCompass } from '../state/compass'

/** The top of the 2D plan is the side of the block away from the road. */
const PLAN_UP = worldToBearing(0, -1, project.orientation.roadBearing)

/** A plain white disc with a needle, as on online maps: the red end always points north while the view turns. */
export function Compass({ plan = false }: { plan?: boolean }) {
  const camera = useCompass((s) => s.bearing)
  const bearing = plan ? PLAN_UP : camera
  if (bearing === null) return null
  const name = COMPASS_NAMES[compassPoint(bearing)].toLowerCase()
  const label = plan ? `Compass: the top of the plan is ${name}` : `Compass: looking ${name}`
  return (
    <div className="compass" role="img" aria-label={label}>
      <svg viewBox="-24 -24 48 48" aria-hidden="true">
        {/* Set straight from the view, without a transition: it never lags, nor turns the long way round past north. */}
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
