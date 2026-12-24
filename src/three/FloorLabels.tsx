import { useEffect, useMemo, useRef } from 'react'
import { invalidate, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { typeLabel, units } from '../data'
import { matchesFilters } from '../lib/filters'
import { STATUS_ICON, STATUS_LABEL } from '../lib/format'
import { useFilters } from '../state/filters'
import { useUnits } from '../state/staff'
import { FLOOR_H, elevation, unitBoxes } from './layout'

export type LabelRefs = React.RefObject<Map<string, HTMLElement>>

/** Real HTML buttons over the canvas, one per flat, so they are easy to tap and to read aloud. */
export function FloorLabelButtons({
  floor,
  selectedId,
  labels,
  onSelect,
}: {
  floor: number
  selectedId: string | null
  labels: LabelRefs
  onSelect: (id: string) => void
}) {
  const filters = useFilters((s) => s.filters)
  const live = useUnits()
  // The canvas may draw its last frame before these buttons exist; ask for one more so they get placed.
  useEffect(() => invalidate(), [floor])

  return (
    <div className="flat-tags" role="group" aria-label={`Flats on floor ${floor}`}>
      {live
        .filter((u) => u.floor === floor)
        .map((u) => {
          const matches = matchesFilters(u, filters)
          return (
            <button
              key={u.id}
              type="button"
              ref={(el) => {
                if (el) labels.current.set(u.id, el)
                return () => {
                  labels.current.delete(u.id)
                }
              }}
              className={`flat-tag status-${u.status}${u.id === selectedId ? ' is-selected' : ''}${matches ? '' : ' is-unmatched'}`}
              onClick={() => onSelect(u.id)}
              aria-label={`Flat ${u.id}, ${u.type}, ${STATUS_LABEL[u.status]}${matches ? '' : ', does not match your filters'}`}
            >
              <strong>
                {u.id} <span className="phone-only" aria-hidden="true">{STATUS_ICON[u.status]}</span>
              </strong>
              <span className="flat-tag__more">
                {typeLabel(u)} · {STATUS_ICON[u.status]} {STATUS_LABEL[u.status]}
              </span>
            </button>
          )
        })}
    </div>
  )
}

/** Moves the buttons to follow their flats. Lives inside the canvas. */
export function FloorLabelTracker({ floor, labels }: { floor: number; labels: LabelRefs }) {
  const redraw = useThree((s) => s.invalidate)
  const v = useRef(new THREE.Vector3())
  const items = useMemo(
    () => units.map((u, i) => ({ id: u.id, floor: u.floor, box: unitBoxes[i]! })).filter((u) => u.floor === floor),
    [floor],
  )
  useEffect(() => redraw(), [items, redraw])

  useFrame(({ camera, size }) => {
    for (const { id, box } of items) {
      const el = labels.current.get(id)
      if (!el) continue
      v.current.set(box.cx, elevation(floor) + FLOOR_H, box.cz).project(camera)
      const x = ((v.current.x + 1) / 2) * size.width
      const y = ((1 - v.current.y) / 2) * size.height
      el.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
      el.style.visibility = v.current.z < 1 ? 'visible' : 'hidden'
    }
  })
  return null
}
