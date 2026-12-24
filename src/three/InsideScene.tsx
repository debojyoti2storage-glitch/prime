import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { CameraControls } from '@react-three/drei'
import * as THREE from 'three'
import { CompassTracker } from './CompassTracker'
import { getSlot, getType, getUnit, project, units } from '../data'
import type { Unit } from '../data/schema'
import { drawBudget } from '../lib/budget'
import { LOOKS, sunDirection } from '../lib/daylight'
import { needsLiteGraphics, prefersReducedMotion } from '../lib/env'
import { formatRoomSize } from '../lib/format'
import { roomRect, transformPoint, transformRect } from '../lib/geometry'
import { roomAt } from '../lib/walk'
import { useUi } from '../state/store'
import { useWalk } from '../state/walk'
import { Building } from './Building'
import { CUT, Interior, SoftLight } from './Interior'
import { Sky } from './Sky'
import { SteadyPixels } from './SteadyPixels'
import { StillFrame } from './StillFrame'
import { Surroundings } from './Surroundings'
import { WalkControls } from './WalkControls'
import { stillProgress } from '../lib/stillFrame'
import { useIsStill } from './useIsStill'
import { ROOF_LEVEL, elevation, rectToWorld, toWorldX, toWorldZ, unitBoxes } from './layout'

export type InsideView = 'inside' | 'walk'
type LabelRefs = React.RefObject<Map<string, HTMLElement>>

const NONE = new Set<string>()
const FOV = 34

function DollhouseCamera({ unit }: { unit: Unit }) {
  const ref = useRef<CameraControls>(null)
  const { camera, size, invalidate } = useThree()
  const box = unitBoxes[units.indexOf(unit)]!
  const narrow = size.width < size.height
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const cam = camera as THREE.PerspectiveCamera
    cam.fov = FOV
    cam.near = 0.5
    cam.far = 200
    cam.updateProjectionMatrix()
    const y = elevation(unit.floor)
    // Look from below the drawing, so left and right match the 2D plan. On a phone, turn a long flat upright.
    const upright = narrow && box.w > box.d * 1.3
    const across = (upright ? box.d : box.w) + 1.2
    const deep = (upright ? box.w : box.d) + 1.2
    const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    // Room for the buttons above.
    const usable = narrow ? 0.62 : 0.74
    const dist = Math.max(across / 2 / (tan * (size.width / size.height)) / (narrow ? 1 : 0.8), deep / 2 / tan / usable) + 1.5
    const dir = new THREE.Vector3(0, 1, narrow ? 0.34 : 0.5).setLength(dist)
    if (upright) dir.set(dir.z, dir.y, 0)
    c.minDistance = 5
    c.maxDistance = dist * 1.6
    c.maxPolarAngle = 1.25
    c.setBoundary(new THREE.Box3(new THREE.Vector3(box.cx - 6, y, box.cz - 6), new THREE.Vector3(box.cx + 6, y + 2, box.cz + 6)))
    void c.setLookAt(box.cx + dir.x, y + dir.y, box.cz + dir.z, box.cx, y, box.cz, false)
    void c.setFocalOffset(0, narrow ? -1.3 : -0.7, 0, false)
    invalidate()
  }, [unit, box, camera, narrow, size, invalidate])
  return <CameraControls ref={ref} makeDefault smoothTime={prefersReducedMotion() ? 0 : 0.25} draggingSmoothTime={0.1} dollyToCursor />
}

/** Watches real speed while walking: turns the lighter look on when frames take too long. */
function SpeedWatch({ onSlow }: { onSlow: () => void }) {
  const slow = useRef(0)
  useFrame((_, delta) => {
    // Gaps over a second are pauses, not slow frames: the canvas only draws when something moves.
    if (useWalk.getState().path.length === 0 || delta > 1) return
    slow.current = delta > 0.06 ? slow.current + 1 : Math.max(0, slow.current - 1)
    if (slow.current > 8) onSlow()
  })
  return null
}

/** In the lighter look, draws fewer pixels while walking and a sharp picture once still. */
function MovingPixels() {
  const { setDpr, invalidate } = useThree()
  useEffect(() => {
    const sharp = 1
    setDpr(sharp)
    let coarse = false
    let timer = 0
    const stop = useWalk.subscribe(() => {
      if (!coarse) {
        coarse = true
        setDpr(0.5)
      }
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        coarse = false
        setDpr(sharp)
        invalidate()
      }, 350)
    })
    return () => {
      stop()
      window.clearTimeout(timer)
    }
  }, [setDpr, invalidate])
  return null
}

/** Shadow area as seen from the sun: left, right, bottom, top, in metres around the point it shines on. */
const ROOM_SHADOW = [-9, 9, -9, 9] as const
/** Wide enough for the shadow of Block 2 on our side and of our own building on the other. */
const SITE_SHADOW = [-57, 32, -37, 46] as const

function Sun({ unit, walking, light: ref }: { unit: Unit; walking: boolean; light: React.RefObject<THREE.DirectionalLight | null> }) {
  const look = LOOKS.day
  const { scene, gl, invalidate } = useThree()
  const box = unitBoxes[units.indexOf(unit)]!
  // From above the sun shines on the flat only; on a walk it lights the whole site, seen from the balcony.
  const x = walking ? 0 : box.cx
  const y = walking ? 0 : elevation(unit.floor)
  const z = walking ? 0 : box.cz
  useEffect(() => {
    const light = ref.current
    if (!light) return
    light.target.position.set(x, y, z)
    scene.add(light.target)
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    invalidate()
    return () => {
      scene.remove(light.target)
    }
  }, [ref, x, y, z, scene, gl, invalidate, walking])
  const real = sunDirection('day', project.orientation.roadBearing)
  const from: [number, number, number] = walking ? [real[0] * 118, real[1] * 118, real[2] * 118] : [-7, 16, -6]
  const [left, right, bottom, top] = walking ? SITE_SHADOW : ROOM_SHADOW
  return (
    <directionalLight
      ref={ref}
      position={[x + from[0], y + from[1], z + from[2]]}
      color={walking ? '#ffe6c4' : look.sun}
      intensity={walking ? 2.9 : 2.1}
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-camera-left={left}
      shadow-camera-right={right}
      shadow-camera-top={top}
      shadow-camera-bottom={bottom}
      shadow-camera-near={0.5}
      shadow-camera-far={walking ? 190 : 110}
      shadow-bias={-0.0003}
      shadow-normalBias={walking ? 0.04 : 0.02}
    />
  )
}

/** After sunset nothing throws a sharp shadow, so the last sunny shadow picture is simply not used. */
function EveningFrame() {
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => invalidate(), [invalidate])
  return null
}

/** Keeps the room names over their rooms while the dollhouse turns. */
function RoomLabelTracker({ unit, labels }: { unit: Unit; labels: LabelRefs }) {
  const redraw = useThree((s) => s.invalidate)
  const v = useRef(new THREE.Vector3())
  const spots = useMemo(() => {
    const slot = getSlot(unit.position)
    return getType(unit.type).rooms.map((r) => ({ id: r.id, box: rectToWorld(transformRect(slot, roomRect(r))) }))
  }, [unit])
  useEffect(() => redraw(), [spots, redraw])
  useFrame(({ camera, size }) => {
    for (const { id, box } of spots) {
      const el = labels.current.get(id)
      if (!el) continue
      v.current.set(box.cx, elevation(unit.floor) + CUT * 0.7, box.cz).project(camera)
      el.style.transform = `translate(-50%, -50%) translate(${(((v.current.x + 1) / 2) * size.width).toFixed(1)}px, ${(((1 - v.current.y) / 2) * size.height).toFixed(1)}px)`
      el.style.visibility = v.current.z < 1 ? 'visible' : 'hidden'
    }
  })
  return null
}

function RoomLabels({ unit, labels }: { unit: Unit; labels: LabelRefs }) {
  return (
    <ul className="room-tags" aria-label={`Rooms in flat ${unit.id}`}>
      {getType(unit.type)
        .rooms.filter((r) => r.kind !== 'passage')
        .map((r) => (
          <li
            key={r.id}
            className={`room-tag room-tag--${r.kind}`}
            ref={(el) => {
              if (el) labels.current.set(r.id, el)
              return () => {
                labels.current.delete(r.id)
              }
            }}
          >
            <strong>{r.name}</strong>
            <span>{formatRoomSize(r.w, r.d)}</span>
          </li>
        ))}
    </ul>
  )
}

/** For the browser tests only: where the camera is and what it is drawing. */
function TestHooks({ unit, view }: { unit: Unit; view: InsideView }) {
  const { gl, camera, get } = useThree()
  const isStill = useIsStill(`${unit.id}/${view}`)
  useEffect(() => {
    if (!navigator.webdriver && !(import.meta.env.DEV && location.search.includes('debug'))) return
    const w = window as unknown as { __scene?: unknown }
    w.__scene = {
      time: () => useUi.getState().time,
      view,
      refined: () => stillProgress.done,
      state: get,
      renderInfo: () => ({ calls: gl.info.render.calls, triangles: gl.info.render.triangles, frame: gl.info.render.frame, geometries: gl.info.memory.geometries, textures: gl.info.memory.textures }),
      settled: () => {
        const s = useWalk.getState()
        return isStill() && s.path.length === 0 && s.arriveYaw === null
      },
      pose: () => {
        const s = useWalk.getState()
        return { x: s.x, z: s.z, yaw: s.yaw, room: roomAt(getType(unit.type).rooms, s)?.id ?? null, height: camera.position.y }
      },
      /** Screen position of a point on the floor, given in the flat's own plan coordinates. */
      floorPos: (x: number, z: number) => {
        const p = transformPoint(getSlot(unit.position), { x, z })
        const v = new THREE.Vector3(toWorldX(p.x), elevation(unit.floor), toWorldZ(p.z)).project(camera)
        const r = gl.domElement.getBoundingClientRect()
        return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height, visible: v.z < 1 }
      },
    }
    return () => {
      delete w.__scene
    }
  }, [gl, camera, get, isStill, unit, view])
  return null
}

export default function InsideScene({ unit: { id }, view }: { unit: Unit; view: InsideView }) {
  // The flat as drawn. New prices or statuses make a new object for the same flat, which must not rebuild or lose the rooms.
  const unit = getUnit(id)!
  const labels = useRef(new Map<string, HTMLElement>())
  const interior = useRef<THREE.Group>(null)
  const offsets = useRef(new Float32Array(ROOF_LEVEL + 2))
  const walking = view === 'walk'
  const sunRef = useRef<THREE.DirectionalLight>(null)
  const skyRef = useRef<THREE.HemisphereLight>(null)
  const furnished = useUi((s) => s.furnished)
  const [lite, setLite] = useState(needsLiteGraphics)
  const [budget] = useState(() => drawBudget({ width: window.innerWidth, height: window.innerHeight, ratio: window.devicePixelRatio, lite }))
  const time = useUi((s) => s.time)
  const evening = time === 'evening'
  const look = LOOKS[time]
  const box = unitBoxes[units.indexOf(unit)]!
  return (
    <>
      <Canvas
        shadows="percentage"
        frameloop="demand"
        dpr={budget.sharp}
        camera={{ fov: FOV, near: 0.5, far: 200, position: [box.cx, elevation(unit.floor) + 20, box.cz + 8] }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        aria-label={
          walking
            ? `Walking through flat ${unit.id}. Use the arrow keys to move, or the room buttons.`
            : `Flat ${unit.id} seen from above with the ceiling taken off. The floor plan and room sizes are also on the 2D plan.`
        }
      >
        {walking ? <Sky time={time} /> : <color attach="background" args={[evening ? '#2b2f3f' : '#ece8df']} />}
        {walking && <fog attach="fog" args={[look.horizon, 190, 640]} />}
        {!lite && <SoftLight intensity={(walking ? 0.5 : 0.45) * (evening ? 0.35 : 1)} />}
        {evening ? (
          <hemisphereLight ref={skyRef} args={[look.skyLight, look.groundLight, look.ambient]} />
        ) : (
          <hemisphereLight ref={skyRef} args={['#ffffff', '#efe8dc', (walking ? 1.4 : 0.9) * (lite ? 2.1 : 1.1)]} />
        )}
        {evening ? <EveningFrame /> : <Sun unit={unit} walking={walking} light={sunRef} />}
        <Interior unit={unit} open={!walking} lite={lite} groupRef={interior} />
        {walking ? (
          <>
            {/* Drawn after the flat, so what the walls hide costs nothing. */}
            <group renderOrder={1}>
              <Surroundings lite={lite} />
              <Building
                key={unit.id}
                lite={lite}
                painted
                focusFloor={null}
                selectedId={null}
                hoveredId={null}
                hiddenId={unit.id}
                matches={NONE}
                onHover={() => {}}
                onSelect={() => {}}
                offsetsRef={offsets}
              />
            </group>
            {lite ? <MovingPixels /> : <SteadyPixels sharp={budget.sharp} />}
            {!lite && <SpeedWatch onSlow={() => setLite(true)} />}
            <WalkControls unit={unit} interior={interior} />
          </>
        ) : (
          <>
            <mesh rotation-x={-Math.PI / 2} position={[box.cx, elevation(unit.floor) - 0.26, box.cz]} receiveShadow>
              <circleGeometry args={[60, 48]} />
              <meshStandardMaterial color={evening ? '#8d93ad' : '#ece7dd'} roughness={1} />
            </mesh>
            <DollhouseCamera unit={unit} />
            <RoomLabelTracker unit={unit} labels={labels} />
          </>
        )}
        {!lite && (
          <StillFrame
            sun={sunRef}
            sky={skyRef}
            signature={[unit.id, view, time, furnished].join('/')}
            centre={[box.cx, elevation(unit.floor), box.cz]}
            reach={11}
            // On a walk the daylight map already shades the rooms; from above the sky does it.
            bounce={walking ? 1 : 0.32}
            exposure={walking ? 0.7 : 0.62}
            glow={evening ? 0.35 : 0.15}
            warm={evening ? 0.4 : 1}
          />
        )}
        <CompassTracker />
        <TestHooks unit={unit} view={view} />
      </Canvas>
      {!walking && <RoomLabels unit={unit} labels={labels} />}
    </>
  )
}
