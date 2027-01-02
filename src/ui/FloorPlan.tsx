// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useMemo } from 'react'
import { floorPlate, getType, isDivided, typeLabel, units } from '../data'
import type { Unit } from '../data/schema'
import { roomRect, transformRect, type Rect } from '../lib/geometry'
import { shell } from '../lib/interior'
import { S, coreWalls, planShapes, stairSteps } from '../lib/planShapes'
import { t } from '../lib/lang'

const PAD = 60
const box = (r: Rect) => ({ x: r.minX * S, y: r.minZ * S, width: (r.maxX - r.minX) * S, height: (r.maxZ - r.minZ) * S })
const middle = (r: Rect) => ({ x: ((r.minX + r.maxX) / 2) * S, y: ((r.minZ + r.maxZ) / 2) * S })
const common = (kind: RegExp) => floorPlate.common.filter((c) => kind.test(c.id)).map((c) => ({ id: c.id, rect: roomRect(c) }))

function Pane({ rect }: { rect: Rect }) {
  const b = box(rect)
  const m = middle(rect)
  const flat = b.width > b.height
  return (
    <>
      <rect {...b} className="floor-plan__pane" />
      <path className="floor-plan__line" d={flat ? `M${b.x} ${m.y}h${b.width}` : `M${m.x} ${b.y}v${b.height}`} />
    </>
  )
}

function Core() {
  return (
    <g className="floor-plan__core">
      {coreWalls().map((r, i) => (
        <rect key={i} {...box(r)} className="floor-plan__wall" />
      ))}
      {floorPlate.windows.map((w) => (
        <Pane key={w.id} rect={roomRect(w)} />
      ))}
      {common(/^stair-/).map(({ id, rect }, i) => (
        <g key={id} data-part="stairs">
          <rect {...box(rect)} className="floor-plan__marked" />
          {stairSteps(rect).map((s, k) => (
            <path key={k} className="floor-plan__line" d={`M${s.x0 * S} ${s.z * S}H${s.x1 * S}`} />
          ))}
          <text x={middle(rect).x} y={(rect.minZ + 0.65) * S} className="floor-plan__mark">
            {t('Stairs {n}', { n: i + 1 })}
          </text>
        </g>
      ))}
      {common(/^lift-/).map(({ id, rect }, i) => {
        const b = box(rect)
        return (
          <g key={id} data-part="lift">
            <rect {...b} className="floor-plan__marked" />
            <path className="floor-plan__line" d={`M${b.x} ${b.y}l${b.width} ${b.height}m0 ${-b.height}l${-b.width} ${b.height}`} />
            <text {...middle(rect)} className="floor-plan__mark">
              {t('Lift {n}', { n: i + 1 })}
            </text>
          </g>
        )
      })}
      {common(/^shaft-/).map(({ id, rect }) => (
        <text key={id} {...middle(rect)} className="floor-plan__small">
          {t('Open shaft')}
        </text>
      ))}
      {common(/^corridor$/).map(({ id, rect }) => {
        const { x, y } = middle(rect)
        return (
          <text key={id} x={x} y={y} className="floor-plan__small" transform={`rotate(-90 ${x} ${y})`}>
            {t('Corridor')}
          </text>
        )
      })}
      {common(/^lobby-/).map(({ id, rect }) => (
        <text key={id} {...middle(rect)} className="floor-plan__small">
          {t('Lift lobby')}
        </text>
      ))}
    </g>
  )
}

export function FloorPlan({ unit }: { unit: Unit }) {
  const { flats, view } = useMemo(() => {
    const flats = floorPlate.slots.map((slot) => {
      const here = units.filter((u) => u.floor === unit.floor && u.position === slot.id)
      const type = getType(slot.type)
      const divided = here.some(isDivided)
      return {
        id: slot.id,
        parts: shell(type).map((r) => transformRect(slot, r)),
        living: transformRect(slot, roomRect(type.rooms.find((r) => r.kind === 'living')!)),
        shapes: divided ? null : planShapes(type, slot),
        mark: here.some((u) => u.id === unit.id) ? 'this' : here.some((u) => typeLabel(u) === typeLabel(unit)) ? 'same' : 'other',
        names: here.map((u) => u.id),
        kind: typeLabel(here[0]!),
      }
    })
    const all = flats.flatMap((f) => f.parts)
    return {
      flats,
      view: [Math.min(...all.map((r) => r.minX)), Math.min(...all.map((r) => r.minZ)), Math.max(...all.map((r) => r.maxX)), Math.max(...all.map((r) => r.maxZ))].map((v) => v * S) as [number, number, number, number],
    }
  }, [unit])
  const [x0, y0, x1, y1] = view
  return (
    <svg className="floor-plan" viewBox={`${x0 - PAD} ${y0 - PAD} ${x1 - x0 + 2 * PAD} ${y1 - y0 + 2 * PAD}`} role="img" aria-label={t('Plan of floor {n}, with flat {id} dark', { n: unit.floor, id: unit.id })}>
      <Core />
      {flats.map(({ id, parts, living, shapes, mark, names, kind }) => {
        const { x, y } = middle(living)
        const lines = [...names, kind]
        return (
          <g key={id} className={`floor-plan__flat floor-plan__flat--${mark}`} data-flat={names.join(' + ')}>
            {parts.map((r, i) => (
              <rect key={`edge-${i}`} {...box(r)} className="floor-plan__edge" />
            ))}
            {parts.map((r, i) => (
              <rect key={i} {...box(r)} className="floor-plan__fill" />
            ))}
            {shapes?.walls.map((r, i) => (
              <rect key={`wall-${i}`} {...box(r)} className="floor-plan__wall" />
            ))}
            {[...(shapes?.windows ?? []), ...(shapes?.sliding ?? []), ...(shapes?.rails ?? [])].map((r, i) => (
              <Pane key={`pane-${i}`} rect={r} />
            ))}
            {shapes?.doors.map((d) => (
              <path key={d.id} d={d.d} className="floor-plan__line" />
            ))}
            {lines.map((line, i) => (
              <text key={line} x={x} y={y + (i - (lines.length - 1) / 2) * 85} className={i === names.length ? 'floor-plan__kind' : undefined}>
                {line}
              </text>
            ))}
          </g>
        )
      })}
    </svg>
  )
}
