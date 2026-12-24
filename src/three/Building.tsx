import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { units } from '../data'
import type { Status } from '../data/schema'
import { LOOKS } from '../lib/daylight'
import { prefersReducedMotion } from '../lib/env'
import { useUnits } from '../state/staff'
import { useUi } from '../state/store'
import { hoodBoxes, paneBoxes, pipeBoxes, plainPaneBoxes, plainRailingBoxes, plainWallBoxes, trimBoxes, wallBoxes } from './facade'
import { hoodShape, paneGeometry, paneMaterial, plasterGeometry, plasterMaterial, wallShape, type FacadeDials } from './facadeMaterials'
import { plasterTexture } from './facadeTextures'
import { Rooftop } from './Rooftop'
import { Stilt } from './Stilt'
import { ROOF_LEVEL, elevation, railingBoxes, type FacadeBox } from './layout'

/** How far floors above the chosen floor are lifted, metres. */
export const LIFT = 140

const COLORS = {
  hover: new THREE.Color('#8f86f2'),
  selected: new THREE.Color('#4b3fd1'),
  muted: new THREE.Color('#e4e1da'),
  tint: {
    available: new THREE.Color('#58c088'),
    'on-hold': new THREE.Color('#edb448'),
    sold: new THREE.Color('#cbc8c3'),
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
  /** Real paint although nothing matches: for walk mode, where the building is only the view outside. */
  painted?: boolean
  /** Plainer plaster and glass, and no small things, for weak graphics. */
  lite?: boolean
  /** Shared with the camera rig and test hooks: current lift offset per level. */
  offsetsRef: React.MutableRefObject<Float32Array>
}

const tmp = new THREE.Object3D()

function setBox(mesh: THREE.InstancedMesh, i: number, f: FacadeBox, y: number, shown: boolean) {
  const s = shown ? 1 : 0
  tmp.position.set(f.box.cx, y, f.box.cz)
  tmp.rotation.y = f.hood && f.out ? Math.atan2(f.out.x, f.out.z) : 0
  const turned = f.hood && f.out?.x
  tmp.scale.set((turned ? f.box.d : f.box.w) * s, f.height * s, (turned ? f.box.w : f.box.d) * s)
  tmp.updateMatrix()
  if (f.lean && shown) {
    // Push the top sideways while the foot stays put.
    const e = tmp.matrix.elements
    e[4] = f.lean.x
    e[6] = f.lean.z
    e[12] += f.lean.x / 2
    e[14] += f.lean.z / 2
  }
  mesh.setMatrixAt(i, tmp.matrix)
}

/** Shapes, materials and texture of the outside, made by hand and so ours to release. */
function makeFacade(lite: boolean) {
  const dials: FacadeDials = { lamps: { value: 0 }, indoors: { value: 1 }, zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() } }
  const texture = plasterTexture()
  const boxes = {
    // A hair of overlap closes the seams between the parts of one flat.
    walls: (lite ? plainWallBoxes : wallBoxes).map((w) => ({ ...w, box: { ...w.box, w: w.box.w + 0.012, d: w.box.d + 0.012 } })),
    trim: trimBoxes(!lite),
    panes: lite ? plainPaneBoxes : paneBoxes,
    rails: lite ? plainRailingBoxes : railingBoxes,
  }
  const plaster = plasterMaterial(texture, dials, lite)
  const made = {
    // Where the parts of a flat meet, their walls would show through the tops as dotted dark lines.
    wallPaint: [plasterMaterial(texture, dials, lite, true), plaster],
    plaster,
    glass: paneMaterial(texture, dials, lite),
    wallShape: plasterGeometry(wallShape(), boxes.walls),
    trimShape: plasterGeometry(new THREE.BoxGeometry(1, 1, 1), boxes.trim),
    hoodShape: plasterGeometry(hoodShape(), hoodBoxes),
    paneShape: paneGeometry(boxes.panes),
    railShape: new THREE.BoxGeometry(1, 1, 1),
    pipeShape: new THREE.CylinderGeometry(0.5, 0.5, 1, 8, 1, true),
  }
  const { wallPaint, ...single } = made
  const release = () => [texture, ...wallPaint, ...Object.values(single)].forEach((x) => x.dispose())
  return { ...made, boxes, dials, release }
}

export function Building({ focusFloor, selectedId, hoveredId, matches, painted = false, hiddenId = null, lite = true, onHover, onSelect, offsetsRef }: BuildingProps) {
  const flatsRef = useRef<THREE.InstancedMesh>(null)
  const trimRef = useRef<THREE.InstancedMesh>(null)
  const hoodsRef = useRef<THREE.InstancedMesh>(null)
  const glassRef = useRef<THREE.InstancedMesh>(null)
  const railsRef = useRef<THREE.InstancedMesh>(null)
  const pipesRef = useRef<THREE.InstancedMesh>(null)
  const roofRef = useRef<THREE.Group>(null)
  const facade = useMemo(() => makeFacade(lite), [lite])
  useEffect(() => facade.release, [facade])
  const reduced = useMemo(() => prefersReducedMotion(), [])
  const invalidate = useThree((s) => s.invalidate)
  const gl = useThree((s) => s.gl)

  const layout = useRef({ dirty: true })
  const animating = useRef(false)

  const writeMatrices = () => {
    const off = offsetsRef.current
    const roof = roofRef.current
    if (!roof) return
    const hide = (level: number) => (off[level] ?? 0) > LIFT * 0.95
    const place = (mesh: THREE.InstancedMesh | null, boxes: FacadeBox[]) => {
      if (!mesh) return
      boxes.forEach((f, i) => {
        const y = elevation(f.floor) + f.bottom + f.height / 2 + (off[f.floor] ?? 0)
        setBox(mesh, i, f, y, !hide(f.floor) && !(hiddenId && f.unitId === hiddenId))
      })
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
    place(flatsRef.current, facade.boxes.walls)
    place(trimRef.current, facade.boxes.trim)
    place(hoodsRef.current, hoodBoxes)
    place(glassRef.current, facade.boxes.panes)
    place(railsRef.current, facade.boxes.rails)
    place(pipesRef.current, pipeBoxes)

    // The roof lifts away with the floors, all in one piece.
    roof.position.y = off[ROOF_LEVEL] ?? 0
    roof.visible = !hide(ROOF_LEVEL)
  }

  // New meshes start empty: the lighter look can switch on during a walk.
  useLayoutEffect(() => {
    layout.current.dirty = true
    invalidate()
  }, [facade, invalidate])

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

  // Real paint, except where a flat's colour has something to say.
  const showStatus = useUi((s) => s.showStatus)
  const live = useUnits()
  useLayoutEffect(() => {
    const tint = facade.wallShape.getAttribute('aTint')
    const colourOf = (u: (typeof units)[number]) => {
      if (u.id === selectedId) return COLORS.selected
      if (u.id === hoveredId) return COLORS.hover
      if (painted) return null
      if (matches && !matches.has(u.id)) return COLORS.muted
      if (focusFloor !== null) return u.floor === focusFloor ? COLORS.strong[u.status] : null
      // With filters on, the flats that match stand out in full colour.
      if (matches) return COLORS.strong[u.status]
      return showStatus ? COLORS.tint[u.status] : null
    }
    const colours = live.map(colourOf)
    facade.boxes.walls.forEach(({ unit }, i) => {
      const c = colours[unit]
      if (c) tint.setXYZW(i, c.r, c.g, c.b, 1)
      else tint.setXYZW(i, 0, 0, 0, 0)
    })
    tint.needsUpdate = true
    invalidate()
  }, [facade, selectedId, hoveredId, focusFloor, matches, painted, showStatus, live, invalidate])

  // Rooms behind the glass by day, lamplight in some of them in the evening.
  const time = useUi((s) => s.time)
  useLayoutEffect(() => {
    const look = LOOKS[time]
    const { lamps, indoors, zenith, horizon } = facade.dials
    lamps.value = look.lamps
    indoors.value = look.indoors
    zenith.value.set(look.zenith)
    horizon.value.set(look.horizon)
    invalidate()
  }, [facade, time, invalidate])

  const pick = (e: ThreeEvent<PointerEvent> | ThreeEvent<MouseEvent>) => {
    const i = e.instanceId
    if (i === undefined) return null
    const part = facade.boxes.walls[i]
    const u = part && units[part.unit]
    if (!u) return null
    if (focusFloor !== null && u.floor !== focusFloor) return null
    return u
  }

  return (
    <group>
      <instancedMesh
        ref={flatsRef}
        args={[facade.wallShape, facade.wallPaint, facade.boxes.walls.length]}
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
      />
      <instancedMesh ref={trimRef} args={[facade.trimShape, facade.plaster, facade.boxes.trim.length]} castShadow={!lite} receiveShadow />
      <instancedMesh ref={hoodsRef} args={[facade.hoodShape, facade.plaster, hoodBoxes.length]} castShadow receiveShadow />
      <instancedMesh ref={glassRef} args={[facade.paneShape, facade.glass, facade.boxes.panes.length]} receiveShadow />
      <instancedMesh ref={railsRef} args={[facade.railShape, undefined, facade.boxes.rails.length]}>
        {lite ? <meshLambertMaterial color="#2c2e31" /> : <meshStandardMaterial color="#2c2e31" roughness={0.45} metalness={0.4} />}
      </instancedMesh>
      {!lite && (
        <instancedMesh ref={pipesRef} args={[facade.pipeShape, undefined, pipeBoxes.length]} receiveShadow>
          <meshStandardMaterial color="#b9b6b0" roughness={0.6} />
        </instancedMesh>
      )}

      <group ref={roofRef}>
        <Rooftop lite={lite} />
      </group>
      <Stilt lite={lite} />
    </group>
  )
}
