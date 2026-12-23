import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { units } from '../data'
import type { Status } from '../data/schema'
import { LOOKS, isLit } from '../lib/daylight'
import { prefersReducedMotion } from '../lib/env'
import { useUi } from '../state/store'
import { glowing, windowColour } from './lamps'
import {
  BUILDING_HEIGHT,
  FLOOR_H,
  GROUND_H,
  ROOF_LEVEL,
  SLAB,
  TOP_FLOOR,
  columnBoxes,
  coreBoxes,
  elevation,
  flatParts,
  glassBoxes,
  railingBoxes,
  shadeBoxes,
  slabParts,
  windowFrames,
  type FacadeBox,
} from './layout'

/** How far floors above the chosen floor are lifted, metres. */
export const LIFT = 140

const COLORS = {
  base: new THREE.Color('#f4f1ea'),
  hover: new THREE.Color('#8f86f2'),
  selected: new THREE.Color('#4b3fd1'),
  muted: new THREE.Color('#e4e1da'),
  tint: {
    available: new THREE.Color('#c6e6d0'),
    'on-hold': new THREE.Color('#f6dfae'),
    sold: new THREE.Color('#e2e2e2'),
  } satisfies Record<Status, THREE.Color>,
  strong: {
    available: new THREE.Color('#3f9f6e'),
    'on-hold': new THREE.Color('#dc9d2c'),
    sold: new THREE.Color('#a4a4a4'),
  } satisfies Record<Status, THREE.Color>,
}

export interface BuildingProps {
  /** Floor whose upper floors are lifted away, or null for the whole building. */
  focusFloor: number | null
  selectedId: string | null
  hoveredId: string | null
  /** Ids that match the active filters; null = everything matches. */
  matches?: Set<string> | null
  onHover: (id: string | null, e?: ThreeEvent<PointerEvent>) => void
  onSelect: (id: string) => void
  /** Flat to leave out, because its interior is drawn in its place. */
  hiddenId?: string | null
  /** Simpler glass, where the sky is not mirrored. */
  lite?: boolean
  /** Shared with the camera rig and test hooks: current lift offset per level. */
  offsetsRef: React.MutableRefObject<Float32Array>
}

/** A box with its top as a separate material group (1), so the walls (0) can be pushed back a touch. */
function flatPartGeometry(): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(1, 1, 1)
  g.clearGroups()
  g.addGroup(0, 12, 0)
  g.addGroup(12, 6, 1)
  g.addGroup(18, 18, 0)
  return g
}

const tmp = new THREE.Object3D()

function setBox(mesh: THREE.InstancedMesh, i: number, cx: number, cy: number, cz: number, w: number, h: number, d: number, lean?: { x: number; z: number }) {
  tmp.position.set(cx, cy, cz)
  tmp.scale.set(w, h, d)
  tmp.updateMatrix()
  if (lean) {
    // Push the top sideways while the foot stays put.
    const e = tmp.matrix.elements
    e[4] = lean.x
    e[6] = lean.z
    e[12] += lean.x / 2
    e[14] += lean.z / 2
  }
  mesh.setMatrixAt(i, tmp.matrix)
}

export function Building({ focusFloor, selectedId, hoveredId, matches, hiddenId = null, lite = true, onHover, onSelect, offsetsRef }: BuildingProps) {
  const flatsRef = useRef<THREE.InstancedMesh>(null)
  const slabsRef = useRef<THREE.InstancedMesh>(null)
  const coresRef = useRef<THREE.InstancedMesh>(null)
  const roofRef = useRef<THREE.InstancedMesh>(null)
  const glassRef = useRef<THREE.InstancedMesh>(null)
  const framesRef = useRef<THREE.InstancedMesh>(null)
  const railsRef = useRef<THREE.InstancedMesh>(null)
  const shadesRef = useRef<THREE.InstancedMesh>(null)
  const columnsRef = useRef<THREE.InstancedMesh>(null)
  const box = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])
  const flatPart = useMemo(() => flatPartGeometry(), [])
  // Handed to the meshes ready-made, so they are ours to release.
  useEffect(
    () => () => {
      box.dispose()
      flatPart.dispose()
    },
    [box, flatPart],
  )
  const reduced = useMemo(() => prefersReducedMotion(), [])
  const invalidate = useThree((s) => s.invalidate)
  const gl = useThree((s) => s.gl)

  const slabLevels = useMemo(() => Array.from({ length: ROOF_LEVEL }, (_, i) => i + 1), [])
  const coreFloors = useMemo(() => Array.from({ length: TOP_FLOOR }, (_, i) => i + 1), [])

  // Roof structures: lift machine room + stair head over each core.
  const roofBoxes = useMemo(() => coreBoxes.filter((c) => c.roof).map((c) => c.box), [])

  const layout = useRef({ dirty: true })
  const animating = useRef(false)

  const writeMatrices = () => {
    const off = offsetsRef.current
    const flats = flatsRef.current
    const slabs = slabsRef.current
    const cores = coresRef.current
    const roof = roofRef.current
    const glass = glassRef.current
    const frames = framesRef.current
    const rails = railsRef.current
    const shades = shadesRef.current
    if (!flats || !slabs || !cores || !roof || !glass || !frames || !rails || !shades) return
    const hide = (level: number) => (off[level] ?? 0) > LIFT * 0.95
    flatParts.forEach(({ unit, box: b }, i) => {
      const u = units[unit]!
      const h = FLOOR_H - SLAB
      const y = elevation(u.floor) + h / 2 + (off[u.floor] ?? 0)
      const s = hide(u.floor) || u.id === hiddenId ? 0 : 1
      // A hair of overlap closes the seams between the parts of one flat.
      setBox(flats, i, b.cx, y, b.cz, (b.w + 0.012) * s, h * s, (b.d + 0.012) * s)
    })
    flats.instanceMatrix.needsUpdate = true
    flats.computeBoundingSphere()

    let k = 0
    for (const level of slabLevels) {
      const s = hide(level) ? 0 : 1
      for (const p of slabParts) {
        setBox(slabs, k++, p.cx, elevation(level) - SLAB / 2 + (off[level] ?? 0), p.cz, p.w * s, SLAB * s, p.d * s)
      }
    }
    slabs.instanceMatrix.needsUpdate = true
    slabs.computeBoundingSphere()

    k = 0
    for (const floor of coreFloors) {
      const s = hide(floor) ? 0 : 1
      const h = FLOOR_H - SLAB
      for (const { box: c } of coreBoxes) {
        setBox(cores, k++, c.cx, elevation(floor) + h / 2 + (off[floor] ?? 0), c.cz, (c.w - 0.03) * s, h * s, (c.d - 0.03) * s)
      }
    }
    cores.instanceMatrix.needsUpdate = true
    cores.computeBoundingSphere()

    const facade = (mesh: THREE.InstancedMesh, boxes: FacadeBox[]) => {
      boxes.forEach((f, i) => {
        const s = hide(f.floor) || f.unitId === hiddenId ? 0 : 1
        const y = elevation(f.floor) + f.bottom + f.height / 2 + (off[f.floor] ?? 0)
        setBox(mesh, i, f.box.cx, y, f.box.cz, f.box.w * s, f.height * s, f.box.d * s, s ? f.lean : undefined)
      })
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
    facade(glass, glassBoxes)
    facade(frames, windowFrames)
    facade(rails, railingBoxes)
    facade(shades, shadeBoxes)

    k = 0
    const rs = hide(ROOF_LEVEL) ? 0 : 1
    for (const c of roofBoxes) {
      setBox(roof, k++, c.cx, BUILDING_HEIGHT + 1.5 + (off[ROOF_LEVEL] ?? 0), c.cz, c.w * rs, 3 * rs, c.d * rs)
    }
    roof.instanceMatrix.needsUpdate = true
    roof.computeBoundingSphere()
  }

  // Static stilt columns.
  useLayoutEffect(() => {
    const cols = columnsRef.current
    if (!cols) return
    columnBoxes.forEach((c, i) => setBox(cols, i, c.cx, GROUND_H / 2, c.cz, c.w, GROUND_H, c.d))
    cols.instanceMatrix.needsUpdate = true
    cols.computeBoundingSphere()
  }, [])

  // Animate floors above the focus floor up and away. The canvas only draws on
  // demand, so the first step after a pause must not use the whole pause as dt.
  useFrame((_, delta) => {
    const dt = animating.current ? Math.min(delta, 0.5) : 1 / 60
    const off = offsetsRef.current
    let moved = layout.current.dirty
    for (let level = 1; level <= ROOF_LEVEL; level++) {
      const target = focusFloor !== null && level > focusFloor ? LIFT : 0
      const cur = off[level] ?? 0
      if (Math.abs(cur - target) < 0.01) {
        if (cur !== target) {
          off[level] = target
          moved = true
        }
        continue
      }
      // Stagger so the stack peels away from the top down.
      const next = reduced ? target : THREE.MathUtils.damp(cur, target, 4.2 - Math.min(2, Math.abs(level - (focusFloor ?? 0)) * 0.12), dt)
      off[level] = next
      moved = true
    }
    animating.current = moved
    if (moved) {
      writeMatrices()
      layout.current.dirty = false
      gl.shadowMap.needsUpdate = true
      invalidate()
    }
  })

  // Colours.
  useLayoutEffect(() => {
    const flats = flatsRef.current
    if (!flats) return
    const c = new THREE.Color()
    flatParts.forEach(({ unit }, i) => {
      const u = units[unit]!
      if (u.id === selectedId) c.copy(COLORS.selected)
      else if (u.id === hoveredId) c.copy(COLORS.hover)
      else if (matches && !matches.has(u.id)) c.copy(COLORS.muted)
      else if (focusFloor !== null && u.floor === focusFloor) c.copy(COLORS.strong[u.status])
      else if (focusFloor !== null) c.copy(COLORS.base)
      // With filters on, the flats that match stand out in full colour.
      else if (matches) c.copy(COLORS.strong[u.status])
      else c.copy(COLORS.tint[u.status])
      flats.setColorAt(i, c)
    })
    if (flats.instanceColor) flats.instanceColor.needsUpdate = true
    invalidate()
  }, [selectedId, hoveredId, focusFloor, matches, invalidate])

  // Glass by day, lamplight in some windows in the evening.
  const time = useUi((s) => s.time)
  const glow = useMemo(() => ({ value: 0 }), [])
  const glassLook = useMemo(() => glowing(glow), [glow])
  useLayoutEffect(() => {
    const glass = glassRef.current
    if (!glass) return
    const c = new THREE.Color()
    glassBoxes.forEach((g, i) => glass.setColorAt(i, c.set(windowColour(i, time === 'evening', isLit(g.unitId, i)))))
    glass.instanceColor!.needsUpdate = true
    glow.value = LOOKS[time].lamps * 1.5
    invalidate()
  }, [time, glow, invalidate])

  const pick = (e: ThreeEvent<PointerEvent> | ThreeEvent<MouseEvent>) => {
    const i = e.instanceId
    if (i === undefined) return null
    const part = flatParts[i]
    const u = part && units[part.unit]
    if (!u) return null
    if (focusFloor !== null && u.floor !== focusFloor) return null
    return u
  }

  return (
    <group>
      <instancedMesh
        ref={flatsRef}
        args={[flatPart, undefined, flatParts.length]}
        castShadow
        receiveShadow
        onPointerMove={(e) => {
          const u = pick(e)
          if (!u) return
          e.stopPropagation()
          onHover(u.id, e)
        }}
        onPointerOut={() => onHover(null)}
        onClick={(e) => {
          if (e.delta > 6) return
          const u = pick(e)
          if (!u) return
          e.stopPropagation()
          onSelect(u.id)
        }}
      >
        {/* Where the parts of a flat meet, their walls would show through the tops as dotted dark lines. */}
        <meshStandardMaterial attach="material-0" roughness={0.85} metalness={0} polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={1} />
        <meshStandardMaterial attach="material-1" roughness={0.85} metalness={0} />
      </instancedMesh>

      <instancedMesh ref={slabsRef} args={[box, undefined, slabParts.length * slabLevels.length]} castShadow receiveShadow>
        <meshStandardMaterial color="#fbfaf7" roughness={0.7} />
      </instancedMesh>

      <instancedMesh ref={coresRef} args={[box, undefined, coreBoxes.length * coreFloors.length]} castShadow receiveShadow>
        <meshStandardMaterial color="#d9d5cd" roughness={0.9} />
      </instancedMesh>

      <instancedMesh ref={glassRef} args={[box, undefined, glassBoxes.length]}>
        <meshStandardMaterial key={lite ? 'plain' : 'mirror'} roughness={lite ? 0.25 : 0.06} metalness={lite ? 0.1 : 0.55} {...glassLook} />
      </instancedMesh>

      <instancedMesh ref={framesRef} args={[box, undefined, windowFrames.length]}>
        <meshStandardMaterial color="#efece5" roughness={0.6} />
      </instancedMesh>

      <instancedMesh ref={railsRef} args={[box, undefined, railingBoxes.length]}>
        <meshStandardMaterial color="#2c2e31" roughness={0.6} />
      </instancedMesh>

      <instancedMesh ref={shadesRef} args={[box, undefined, shadeBoxes.length]} castShadow receiveShadow>
        <meshStandardMaterial color="#fbfaf7" roughness={0.75} />
      </instancedMesh>

      <instancedMesh ref={roofRef} args={[box, undefined, roofBoxes.length]} castShadow>
        <meshStandardMaterial color="#e8e4dc" roughness={0.9} />
      </instancedMesh>

      <instancedMesh ref={columnsRef} args={[box, undefined, columnBoxes.length]} castShadow receiveShadow>
        <meshStandardMaterial color="#cfcac0" roughness={0.9} />
      </instancedMesh>
    </group>
  )
}
