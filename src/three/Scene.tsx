import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { CameraControls } from '@react-three/drei'
import * as THREE from 'three'
import { getSlot, getUnit, project, units } from '../data'
import { STEADY, drawBudget, nextSharpness } from '../lib/budget'
import { LOOKS, sunDirection } from '../lib/daylight'
import { needsLiteGraphics, prefersReducedMotion } from '../lib/env'
import { stillProgress } from '../lib/stillFrame'
import { PHONE_QUERY } from '../lib/usePhone'
import { useUi } from '../state/store'
import { Building, LIFT } from './Building'
import { FloorLabelButtons, FloorLabelTracker } from './FloorLabels'
import { Sky, SkyReflections } from './Sky'
import { StillFrame } from './StillFrame'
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
  /** Called once the first picture is on screen. */
  onReady?: () => void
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

/** Draws fewer pixels while the view moves if frames take long, and the sharp picture again once it rests. */
function SteadyPixels({ sharp }: { sharp: number }) {
  const { setDpr, invalidate } = useThree()
  const speed = useRef(STEADY)
  const last = useRef({ view: new THREE.Matrix4(), timer: 0 })
  useEffect(() => {
    const l = last.current
    setDpr(sharp)
    return () => window.clearTimeout(l.timer)
  }, [sharp, setDpr])
  useFrame(({ camera }, delta) => {
    const l = last.current
    if (l.view.equals(camera.matrixWorld)) return
    l.view.copy(camera.matrixWorld)
    speed.current = nextSharpness(speed.current, delta * 1000)
    const { scale } = speed.current
    if (scale === 1) return
    setDpr(sharp * scale)
    window.clearTimeout(l.timer)
    l.timer = window.setTimeout(() => {
      setDpr(sharp)
      invalidate()
    }, 250)
  })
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
      refined: () => stillProgress.done,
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

/**
 * Prepares all materials before the first picture, so that the page stays responsive meanwhile.
 * Some phones do that work beside the page; elsewhere it is simply done at once.
 */
function FirstPicture({ onPrepared, onReady }: { onPrepared: () => void; onReady?: () => void }) {
  const { gl, scene, camera, invalidate } = useThree()
  const drawn = useRef(0)
  useEffect(() => {
    let left = false
    const go = () => {
      if (!left) onPrepared()
      left = true
    }
    const timer = window.setTimeout(go, 5000)
    gl.compileAsync(scene, camera).then(go, go)
    return () => {
      left = true
      window.clearTimeout(timer)
    }
  }, [gl, scene, camera, onPrepared])
  useFrame(() => {
    // The second one proves that the first is on screen.
    if (++drawn.current === 1) invalidate()
    else if (drawn.current === 2) onReady?.()
  })
  return null
}

export default function Scene({ mode, matches, onSelectFlat, onReady }: SceneProps) {
  // Only the id: following the pointer position here would re-render the scene on every move.
  const hoveredId = useUi((s) => s.hover?.id ?? null)
  const setHover = useUi((s) => s.setHover)
  const time = useUi((s) => s.time)
  const look = LOOKS[time]
  const sun = sunDirection(time, project.orientation.roadBearing)
  const [lite] = useState(needsLiteGraphics)
  const [budget] = useState(() => drawBudget({ width: window.innerWidth, height: window.innerHeight, ratio: window.devicePixelRatio, lite }))
  const [prepared, setPrepared] = useState(false)
  const onPrepared = useCallback(() => setPrepared(true), [])
  const offsetsRef = useRef(new Float32Array(ROOF_LEVEL + 2))
  const labels = useRef(new Map<string, HTMLElement>())
  const sunRef = useRef<THREE.DirectionalLight>(null)
  const skyRef = useRef<THREE.HemisphereLight>(null)
  const showStatus = useUi((s) => s.showStatus)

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
      // Full quality tone maps in StillFrame.tsx instead.
      flat={!lite}
      frameloop={prepared ? 'demand' : 'never'}
      dpr={budget.sharp}
      camera={{ fov: FOV, near: 2, far: 1200, position: [30, 41, 104] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onPointerMissed={() => setHover(null)}
      aria-label="3D view of the building. Use the floor buttons or the list of flats for keyboard access."
    >
      <Sky time={time} />
      {!lite && <SkyReflections time={time} intensity={0.35} />}
      <fog attach="fog" args={[look.horizon, 190, 640]} />
      <hemisphereLight ref={skyRef} args={[look.skyLight, look.groundLight, look.ambient * (lite ? 1 : 0.8)]} />
      <directionalLight
        ref={sunRef}
        position={[sun[0] * 146, sun[1] * 146, sun[2] * 146]}
        color={look.sun}
        intensity={look.sunlight}
        // Without the finer picture there is no use for shadows after sunset.
        castShadow={look.shadows || !lite}
        shadow-intensity={look.shadows ? 1 : 0}
        shadow-mapSize={[budget.shadow, budget.shadow]}
        // Just wide enough, seen from the sun, for Blocks 1 to 4, ours, the wall and the trees along the road.
        shadow-camera-left={-106}
        shadow-camera-right={90}
        shadow-camera-top={60}
        shadow-camera-bottom={-85}
        shadow-camera-far={330}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <Surroundings lite={lite} />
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
      <FirstPicture onPrepared={onPrepared} onReady={onReady} />
      <StaticShadows time={time} />
      <SteadyPixels sharp={budget.sharp} />
      {!lite && (
        <StillFrame
          sun={sunRef}
          sky={skyRef}
          signature={[time, selectedId, hoveredId, focusFloor, showStatus, matches && [...matches].join()].join('/')}
          centre={[0, 0, 10]}
          exposure={look.exposure}
          glow={look.bloom}
          warm={time === 'day' ? 1 : 0.4}
        />
      )}
      <TestHooks offsetsRef={offsetsRef} focusFloor={focusFloor} view={`${mode.kind}/${focusFloor}/${selectedId}`} />
    </Canvas>
    {focusFloor !== null && (
      <FloorLabelButtons floor={focusFloor} selectedId={selectedId} labels={labels} onSelect={onSelectFlat} />
    )}
    </>
  )
}
