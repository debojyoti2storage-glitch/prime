import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber'
import { CameraControls } from '@react-three/drei'
import * as THREE from 'three'
import { getSlot, getUnit, project, units } from '../data'
import { LOOKS, sunDirection } from '../lib/daylight'
import { needsLiteGraphics, prefersReducedMotion } from '../lib/env'
import { PHONE_QUERY } from '../lib/usePhone'
import { useUi } from '../state/store'
import { Building, LIFT } from './Building'
import { FloorLabelButtons, FloorLabelTracker } from './FloorLabels'
import { Sky, SkyReflections } from './Sky'
import { Surroundings } from './Surroundings'
import { useIsStill } from './useIsStill'
import { BUILDING_HEIGHT, ROOF_LEVEL, elevation, outwardDirection, unitBoxes, unitCentre } from './layout'

export type SceneMode =
  | { kind: 'building' }
  | { kind: 'floor'; floor: number }
  | { kind: 'flat'; id: string }

export interface SceneProps {
  mode: SceneMode
  matches?: Set<string> | null
  onSelectFlat: (id: string) => void
}

const FOV = 38

function CameraRig({ mode }: { mode: SceneMode }) {
  const ref = useRef<CameraControls>(null)
  const reduced = useMemo(() => prefersReducedMotion(), [])
  const first = useRef(true)
  const invalidate = useThree((s) => s.invalidate)
  const key = mode.kind === 'building' ? 'b' : mode.kind === 'floor' ? `f${mode.floor}` : `u${mode.id}`

  useEffect(() => {
    const c = ref.current
    if (!c) return
    const animate = !reduced && !first.current
    first.current = false
    const move = () => {
      c.setBoundary(new THREE.Box3(new THREE.Vector3(-90, 0, -90), new THREE.Vector3(90, BUILDING_HEIGHT + 10, 90)))
      const phone = window.matchMedia(PHONE_QUERY).matches
      // Tangents of half the field of view: how far away a width of w metres still fits.
      const tanX = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * (window.innerWidth / window.innerHeight)
      const fitWidth = (w: number) => w / 2 / tanX
      const look = (dir: [number, number, number], dist: number, x: number, y: number, z: number) => {
        const d = new THREE.Vector3(...dir).setLength(dist)
        void c.setLookAt(x + d.x, y + d.y, z + d.z, x, y, z, animate)
      }
      let offset: [number, number] = [0, 0]
      if (mode.kind === 'building') {
        c.minDistance = 34
        c.maxDistance = 230
        c.maxPolarAngle = Math.PI / 2 - 0.08
        // From across the road: our road front, the gate beside it and the shops of Block 2.
        look([phone ? 12 : 34, 24, 104], Math.max(112, fitWidth(48)), phone ? -8 : -4.5, BUILDING_HEIGHT * 0.42, 0)
      } else if (mode.kind === 'floor') {
        c.minDistance = 16
        c.maxDistance = 150
        c.maxPolarAngle = 1.15
        look(phone ? [6, 50, 24] : [16, 50, 38], Math.max(66, fitWidth(31)), 0, elevation(mode.floor), 0)
      } else {
        const unit = getUnit(mode.id)
        if (!unit) return
        const b = unitBoxes[units.indexOf(unit)]!
        const { side } = getSlot(unit.position)
        const [ox, oz] = outwardDirection(side)
        const dist = Math.max(48, fitWidth(17))
        c.minDistance = 12
        c.maxDistance = 150
        c.maxPolarAngle = 1.15
        // Block 2 stands close by on the left side, so look past its back corner.
        const dir: [number, number, number] = side === 'left' ? [-20, 40, -20] : [ox * 26 - oz * 8, 40, oz * 26 + ox * 8]
        look(dir, dist, b.cx, elevation(unit.floor), b.cz)
        // Keep the flat clear of the detail panel: side card on desktop, bottom sheet on phones.
        offset = phone ? [0, dist * 0.17] : [9, 0]
      }
      void c.setFocalOffset(offset[0], offset[1], 0, animate)
      invalidate()
    }
    if (!animate) {
      move()
      return
    }
    // The canvas draws on demand. Draw one frame first so the clock restarts and
    // the camera glides instead of jumping by the length of the idle pause.
    invalidate()
    let inner = 0
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(move)
    })
    return () => {
      cancelAnimationFrame(outer)
      cancelAnimationFrame(inner)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return <CameraControls ref={ref} makeDefault smoothTime={0.35} draggingSmoothTime={0.12} dollyToCursor />
}

function StaticShadows({ time }: { time: string }) {
  const gl = useThree((s) => s.gl)
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    // Shadows only change when floors move; Building requests the refresh.
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    invalidate()
  }, [gl, invalidate, time])
  return null
}

/** Lets Playwright find a flat on screen (only when the browser is automated). */
function TestHooks({ offsetsRef, focusFloor, view }: { offsetsRef: React.MutableRefObject<Float32Array>; focusFloor: number | null; view: string }) {
  const { camera, gl, get } = useThree()
  const isStill = useIsStill(view)
  useEffect(() => {
    if (!navigator.webdriver && !(import.meta.env.DEV && location.search.includes('debug'))) return
    const w = window as unknown as { __scene?: unknown }
    w.__scene = {
      time: () => useUi.getState().time,
      flatCount: units.length,
      state: get,
      renderInfo: () => ({ calls: gl.info.render.calls, triangles: gl.info.render.triangles, frame: gl.info.render.frame }),
      /** True once the camera and the lifted floors have stopped moving. */
      settled: () =>
        isStill() && offsetsRef.current.every((v, floor) => floor > ROOF_LEVEL || v === (focusFloor !== null && floor > focusFloor ? LIFT : 0)),
      screenPos(id: string) {
        const i = units.findIndex((u) => u.id === id)
        if (i < 0) return null
        const [x, y, z] = unitCentre(i)
        const v = new THREE.Vector3(x, y + (offsetsRef.current[units[i]!.floor] ?? 0), z).project(camera)
        const r = gl.domElement.getBoundingClientRect()
        return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height, visible: v.z < 1 }
      },
    }
    return () => {
      delete w.__scene
    }
  }, [camera, gl, get, isStill, focusFloor, offsetsRef])
  return null
}

export default function Scene({ mode, matches, onSelectFlat }: SceneProps) {
  // Only the id: following the pointer position here would re-render the scene on every move.
  const hoveredId = useUi((s) => s.hover?.id ?? null)
  const setHover = useUi((s) => s.setHover)
  const time = useUi((s) => s.time)
  const look = LOOKS[time]
  const sun = sunDirection(time, project.orientation.roadBearing)
  const [lite] = useState(needsLiteGraphics)
  const offsetsRef = useRef(new Float32Array(ROOF_LEVEL + 2))
  const labels = useRef(new Map<string, HTMLElement>())

  const selectedId = mode.kind === 'flat' ? mode.id : null
  const focusFloor =
    mode.kind === 'floor' ? mode.floor : mode.kind === 'flat' ? (getUnit(mode.id)?.floor ?? null) : null

  const onHover = (id: string | null, e?: ThreeEvent<PointerEvent>) => {
    // A finger has no hover; tapping opens the flat instead.
    if (e?.nativeEvent.pointerType === 'touch') return
    if (id === null) {
      setHover(null)
      document.body.style.cursor = ''
      return
    }
    document.body.style.cursor = 'pointer'
    setHover({ id, x: e?.nativeEvent.clientX ?? 0, y: e?.nativeEvent.clientY ?? 0 })
  }

  useEffect(() => () => {
    document.body.style.cursor = ''
  }, [])

  return (
    <>
    <Canvas
      shadows="percentage"
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ fov: FOV, near: 2, far: 1200, position: [30, 41, 104] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onPointerMissed={() => setHover(null)}
      aria-label="3D view of the building. Use the floor buttons or the list of flats for keyboard access."
    >
      <Sky time={time} />
      {!lite && <SkyReflections time={time} intensity={0.35} />}
      <fog attach="fog" args={[look.horizon, 190, 640]} />
      <hemisphereLight args={[look.skyLight, look.groundLight, look.ambient * (lite ? 1 : 0.8)]} />
      <directionalLight
        position={[sun[0] * 146, sun[1] * 146, sun[2] * 146]}
        color={look.sun}
        intensity={look.sunlight}
        castShadow={look.shadows}
        shadow-mapSize={[2048, 2048]}
        // Just wide enough, seen from the sun, for Blocks 1 to 4, ours, the wall and the trees along the road.
        shadow-camera-left={-106}
        shadow-camera-right={90}
        shadow-camera-top={60}
        shadow-camera-bottom={-85}
        shadow-camera-far={300}
        shadow-bias={-0.0004}
      />
      <Surroundings />
      <Building
        lite={lite}
        focusFloor={focusFloor}
        selectedId={selectedId}
        hoveredId={hoveredId}
        matches={matches}
        onHover={onHover}
        onSelect={onSelectFlat}
        offsetsRef={offsetsRef}
      />
      {focusFloor !== null && <FloorLabelTracker floor={focusFloor} labels={labels} />}
      <CameraRig mode={mode} />
      <StaticShadows time={time} />
      <TestHooks offsetsRef={offsetsRef} focusFloor={focusFloor} view={`${mode.kind}/${focusFloor}/${selectedId}`} />
    </Canvas>
    {focusFloor !== null && (
      <FloorLabelButtons floor={focusFloor} selectedId={selectedId} labels={labels} onSelect={onSelectFlat} />
    )}
    </>
  )
}
