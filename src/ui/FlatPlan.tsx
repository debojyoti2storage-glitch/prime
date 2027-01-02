// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useMemo } from 'react'
import { getSlot, getType } from '../data'
import type { Unit } from '../data/schema'
import { formatRoomSize } from '../lib/format'
import { inverseTransformPoint, roomRect, transformPoint, transformRect, type Rect, type Vec2 } from '../lib/geometry'
import { furnitureParts, shownFurniture } from '../lib/furniture'
import { S, planShapes } from '../lib/planShapes'
import type { Lit } from '../lib/sun'
import { useWalk } from '../state/walk'
import { t } from '../lib/lang'

const box = (r: Rect) => ({ x: r.minX * S, y: r.minZ * S, width: (r.maxX - r.minX) * S, height: (r.maxZ - r.minZ) * S })

function squares(lit: Lit[], cell: number, floor: boolean): string {
  const c = Math.round(cell * S * 10) / 10
  const at = (s: Lit) => `M${(s.x * S).toFixed(1)} ${(s.z * S).toFixed(1)}h${c}v${c}h${-c}Z`
  const low = new Set(lit.filter((s) => s.level === 0).map(at))
  return floor ? [...low].join('') : [...new Set(lit.map(at))].filter((d) => !low.has(d)).join('')
}

export function FlatPlan({ unit, furnished = true, sun, onPick }: { unit: Unit; furnished?: boolean; sun?: { lit: Lit[]; cell: number }; onPick?: (p: Vec2) => void }) {
  const type = getType(unit.type)
  const slot = getSlot(unit.position)
  const mini = !!onPick

  const drawing = useMemo(() => {
    const place = (r: { x: number; z: number; w: number; d: number }) => transformRect(slot, roomRect(r))
    const outline = [...type.massing, ...type.recesses, ...type.ducts.map((d) => d.outer)].map(place)
    const pad = 0.15
    return {
      view: {
        minX: Math.min(...outline.map((r) => r.minX)) - pad,
        minZ: Math.min(...outline.map((r) => r.minZ)) - pad,
        maxX: Math.max(...outline.map((r) => r.maxX)) + pad,
        maxZ: Math.max(...outline.map((r) => r.maxZ)) + pad,
      },
      ...planShapes(type, slot),
      cupboards: type.recesses.map(place),
      rooms: type.rooms.map((r) => ({ room: r, rect: place(r) })),
      furniture: shownFurniture(type, furnished)
        .filter((f) => f.kind !== 'rug' && f.kind !== 'picture')
        .flatMap((f) => furnitureParts(f, furnished))
        .filter((p) => !p.fine && p.shape !== 'blade')
        .sort((a, b) => a.y1 - b.y1)
        .map((p) => ({ rect: place(p), round: p.shape === 'cylinder' || p.shape === 'ball' })),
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
      aria-label={mini ? t('Map of flat {id}: tap a spot to walk there', { id: unit.id }) : t(furnished ? 'Floor plan of flat {id}, {type}' : 'Floor plan of flat {id}, {type}, unfurnished', { id: unit.id, type: type.label })}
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
      {sun && (
        <>
          <path className="plan__sun" d={squares(sun.lit, sun.cell, false)} />
          <path className="plan__sun plan__sun--floor" d={squares(sun.lit, sun.cell, true)} />
        </>
      )}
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
                  {t(room.name)}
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
