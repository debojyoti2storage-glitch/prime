import { project } from '../data'
import { compassPoint, worldToBearing } from '../lib/compass'
import { COMPASS_NAMES } from '../lib/format'
import { useCompass } from '../state/compass'

/** The top of the 2D plan is the side of the block away from the road. */
const PLAN_UP = worldToBearing(0, -1, project.orientation.roadBearing)
const POINTS = [['N', 0], ['E', 90], ['S', 180], ['W', 270]] as const

/** A dial that turns with the view. The mark at the top is where you look; the middle names that direction. */
export function Compass({ plan = false }: { plan?: boolean }) {
  const camera = useCompass((s) => s.bearing)
  const bearing = plan ? PLAN_UP : camera
  if (bearing === null) return null
  const point = compassPoint(bearing)
  const name = COMPASS_NAMES[point].toLowerCase()
  const label = plan ? `Compass: the top of the plan is ${name}` : `Compass: looking ${name}`
  return (
    <div className="compass" role="img" aria-label={label} title={label}>
      <svg viewBox="-50 -50 100 100" aria-hidden="true">
        <g transform={`rotate(${(-bearing).toFixed(1)})`}>
          {[45, 135, 225, 315].map((a) => (
            <line key={a} className="compass__tick" y1="-42" y2="-35" transform={`rotate(${a})`} />
          ))}
          {POINTS.map(([letter, a]) => (
            // Each letter goes round with the dial but stays upright.
            <g key={letter} transform={`rotate(${a}) translate(0 -34) rotate(${(bearing - a).toFixed(1)})`}>
              <text className={`compass__letter${letter === 'N' ? ' compass__letter--north' : ''}`}>{letter}</text>
            </g>
          ))}
        </g>
        <path className="compass__mark" d="M0 -50L6 -41H-6Z" transform="translate(0 -0.5)" />
        <text className="compass__point">{point}</text>
      </svg>
    </div>
  )
}
