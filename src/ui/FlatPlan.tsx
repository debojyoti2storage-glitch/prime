import { useMemo } from 'react'
import { getSlot, getType } from '../data'
import type { Unit } from '../data/schema'
import { formatRoomSize } from '../lib/format'
import { inverseTransformPoint, roomRect, transformPoint, transformRect, type Rect, type Vec2 } from '../lib/geometry'
import { CEILING, wallParts } from '../lib/interior'
import { furnitureParts, shownFurniture } from '../lib/furniture'
import { useWalk } from '../state/walk'

// Centimetres, so that text sizes stay sensible numbers.
const S = 100
const box = (r: Rect) => ({ x: r.minX * S, y: r.minZ * S, width: (r.maxX - r.minX) * S, height: (r.maxZ - r.minZ) * S })

/**
 * 2D plan drawn from the same data as the 3D view, turned the way the flat sits in the building.
 * `furnished` draws the example furniture. With `onPick` it is a small map: it shows where the visitor stands and takes taps.
 */
export function FlatPlan({ unit, furnished = true, onPick }: { unit: Unit; furnished?: boolean; onPick?: (p: Vec2) => void }) {
  const type = getType(unit.type)
  const slot = getSlot(unit.position)
  const mini = !!onPick

  const drawing = useMemo(() => {
    const place = (r: { x: number; z: number; w: number; d: number }) => transformRect(slot, roomRect(r))
    const at = (x: number, z: number) => transformPoint(slot, { x, z })
    const walls = wallParts(type)
    const doors = type.doors.flatMap((d) => {
      if (!d.hinge || !d.swingInto) return []
      const room = type.rooms.find((r) => r.id === d.swingInto)
      if (!room) return []
      const runX = d.wallAxis === 'x'
      const start = runX ? d.x : d.z
      const low = Math.abs((runX ? d.hinge.x : d.hinge.z) - start) < d.width / 2
      const hingeAt = low ? start : start + d.width
      const freeAt = low ? start + d.width : start
      const middle = runX ? room.z + room.d / 2 : room.x + room.w / 2
      const face = runX ? (middle < d.z ? d.z : d.z + d.d) : middle < d.x ? d.x : d.x + d.w
      const tip = face + Math.sign(middle - face) * d.width
      const h = runX ? at(hingeAt, face) : at(face, hingeAt)
      const open = runX ? at(hingeAt, tip) : at(tip, hingeAt)
      const shut = runX ? at(freeAt, face) : at(face, freeAt)
      const turn = (open.x - h.x) * (shut.z - h.z) - (open.z - h.z) * (shut.x - h.x) > 0 ? 1 : 0
      const r = d.width * S
      return [{ id: d.id, d: `M${h.x * S} ${h.z * S}L${open.x * S} ${open.z * S}A${r} ${r} 0 0 ${turn} ${shut.x * S} ${shut.z * S}` }]
    })
    const outline = [...type.massing, ...type.recesses, ...type.ducts.map((d) => d.outer)].map(place)
    const pad = 0.15
    return {
      view: {
        minX: Math.min(...outline.map((r) => r.minX)) - pad,
        minZ: Math.min(...outline.map((r) => r.minZ)) - pad,
        maxX: Math.max(...outline.map((r) => r.maxX)) + pad,
        maxZ: Math.max(...outline.map((r) => r.maxZ)) + pad,
      },
      walls: walls.filter((p) => p.y0 === 0 && p.y1 === CEILING).map(place),
      windows: type.windows.map(place),
      rails: type.balconies.map(place),
      sliding: type.doors.filter((d) => !d.hinge).map((d) => place({ ...d, x: d.x - (d.w ? 0 : 0.03), z: d.z - (d.d ? 0 : 0.03), w: d.w || 0.06, d: d.d || 0.06 })),
      cupboards: type.recesses.map(place),
      rooms: type.rooms.map((r) => ({ room: r, rect: place(r) })),
      furniture: shownFurniture(type, furnished)
        .filter((f) => f.kind !== 'rug' && f.kind !== 'picture')
        .flatMap((f) => furnitureParts(f, furnished))
        // Leaves and small things on tables would only blur the drawing.
        .filter((p) => !p.fine && p.shape !== 'blade')
        .sort((a, b) => a.y1 - b.y1)
        .map((p) => ({ rect: place(p), round: p.shape === 'cylinder' || p.shape === 'ball' })),
      doors,
    }
  }, [type, slot, furnished])

  const { view } = drawing
  const pick = (e: React.MouseEvent<SVGSVGElement>) => {
    const m = e.currentTarget.getScreenCTM()
    if (!m || !onPick) return
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
    onPick(inverseTransformPoint(slot, { x: p.x / S, z: p.y / S }))
  }

  return (
    <svg
      className={`plan${mini ? ' plan--mini' : ''}`}
      viewBox={`${view.minX * S} ${view.minZ * S} ${(view.maxX - view.minX) * S} ${(view.maxZ - view.minZ) * S}`}
      role="img"
      aria-label={mini ? `Map of flat ${unit.id}: tap a spot to walk there` : `Floor plan of flat ${unit.id}, ${type.label}${furnished ? '' : ', unfurnished'}`}
      onClick={onPick ? pick : undefined}
    >
      {drawing.rooms.map(({ room, rect }) => (
        <rect key={room.id} {...box(rect)} className={`plan__room plan__room--${room.kind}`} />
      ))}
      {drawing.furniture.map(({ rect, round }, i) => {
        const b = box(rect)
        return round ? (
          <ellipse key={i} className="plan__item" cx={b.x + b.width / 2} cy={b.y + b.height / 2} rx={b.width / 2} ry={b.height / 2} />
        ) : (
          <rect key={i} className="plan__item" {...b} />
        )
      })}
      {drawing.cupboards.map((r, i) => (
        <rect key={i} {...box(r)} className={furnished ? 'plan__cupboard' : 'plan__niche'} />
      ))}
      {drawing.walls.map((r, i) => (
        <rect key={i} {...box(r)} className="plan__wall" />
      ))}
      {[...drawing.windows, ...drawing.sliding].map((r, i) => {
        const b = box(r)
        const flat = b.width > b.height
        return (
          <g key={i} className="plan__window">
            <rect {...b} />
            <line
              x1={flat ? b.x : b.x + b.width / 2}
              y1={flat ? b.y + b.height / 2 : b.y}
              x2={flat ? b.x + b.width : b.x + b.width / 2}
              y2={flat ? b.y + b.height / 2 : b.y + b.height}
            />
          </g>
        )
      })}
      {drawing.rails.map((r, i) => (
        <rect key={i} {...box(r)} className="plan__rail" />
      ))}
      {drawing.doors.map((d) => (
        <path key={d.id} d={d.d} className="plan__door" />
      ))}
      {!mini &&
        drawing.rooms
          .filter(({ room }) => room.kind !== 'passage')
          .map(({ room, rect }) => {
            const x = ((rect.minX + rect.maxX) / 2) * S
            const y = ((rect.minZ + rect.maxZ) / 2) * S
            const upright = (rect.maxX - rect.minX) * 1.4 < rect.maxZ - rect.minZ && rect.maxX - rect.minX < 1.4
            return (
              <text key={room.id} x={x} y={y} className="plan__name" transform={upright ? `rotate(-90 ${x} ${y})` : undefined}>
                <tspan x={x} dy="-0.1em">
                  {room.name}
                </tspan>
                <tspan x={x} dy="1.25em" className="plan__size">
                  {formatRoomSize(room.w, room.d)}
                </tspan>
              </text>
            )
          })}
      {mini && <Visitor unit={unit} />}
    </svg>
  )
}

/** Dot for where the visitor stands, with a wedge for where they look. */
function Visitor({ unit }: { unit: Unit }) {
  const x = useWalk((s) => s.x)
  const z = useWalk((s) => s.z)
  const yaw = useWalk((s) => s.yaw)
  const p = transformPoint(getSlot(unit.position), { x, z })
  return (
    <g className="plan__you" transform={`translate(${p.x * S} ${p.z * S}) rotate(${(-yaw * 180) / Math.PI})`} data-testid="you-are-here">
      <path d="M0 0L-85 -140A164 164 0 0 1 85 -140Z" className="plan__sight" />
      <circle r="24" />
    </g>
  )
}
