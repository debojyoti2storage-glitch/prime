// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { CameraControls } from '@react-three/drei'
import * as THREE from 'three'
import { CompassTracker } from './CompassTracker'
import { getSlot, getUnit, project, units } from '../data'
import { FestiveBuilding } from '../festive/FestiveBuilding'
import { isFestive } from '../festive/when'
import { drawBudget } from '../lib/budget'
import { sunDirection } from '../lib/daylight'
import { needsLiteGraphics, prefersReducedMotion } from '../lib/env'
import { stillProgress } from '../lib/stillFrame'
import { PHONE_QUERY } from '../lib/usePhone'
import { useLook, useUi } from '../state/store'
import { Building, LIFT } from './Building'
import { FloorLabelButtons, FloorLabelTracker } from './FloorLabels'
import { prepareMaterials, quickShaders } from './quickShaders'
import { Sky, SkyReflections } from './Sky'
import { SteadyPixels } from './SteadyPixels'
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
        look([phone ? 12 : 34, 7, 104], Math.max(112, fitWidth(48)), phone ? -8 : -4.5, BUILDING_HEIGHT * 0.42, 0)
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
        const dir: [number, number, number] = side === 'left' ? [-20, 40, -20] : [ox * 26 - oz * 8, 40, oz * 26 + ox * 8]
        look(dir, dist, b.cx, elevation(unit.floor), b.cz)
        offset = phone ? [0, dist * 0.17] : [9, 0]
      }
      void c.setFocalOffset(offset[0], offset[1], 0, animate)
      invalidate()
    }
    if (!animate) {
      move()
      return
    }
    invalidate()
    let inner = 0
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(move)
    })
    return () => {
      cancelAnimationFrame(outer)
      cancelAnimationFrame(inner)
    }
  }, [key])

  return <CameraControls ref={ref} makeDefault smoothTime={0.35} draggingSmoothTime={0.12} dollyToCursor />
}

function StaticShadows({ time }: { time: string }) {
  const gl = useThree((s) => s.gl)
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    invalidate()
  }, [gl, invalidate, time])
  return null
}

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

function FirstPicture({ lite, all, onBegun, onPrepared, onReady }: { lite: boolean;  all: boolean; onBegun: () => void; onPrepared: () => void; onReady?: () => void }) {
  const { gl, scene, camera, invalidate } = useThree()
  const drawn = useRef(0)
  useEffect(() => {
    if (!all) {
      void prepareMaterials(gl, scene, camera, lite).catch(() => {})
      const timer = window.setTimeout(onBegun)
      return () => window.clearTimeout(timer)
    }
    let left = false
    const go = () => {
      if (!left) onPrepared()
      left = true
    }
    const timer = window.setTimeout(go, 5000)
    prepareMaterials(gl, scene, camera, lite).then(go, go)
    return () => {
      left = true
      window.clearTimeout(timer)
    }
  }, [gl, scene, camera, lite, all, onBegun, onPrepared])
  useFrame(() => {
    if (++drawn.current === 1) invalidate()
    else if (drawn.current === 2) onReady?.()
  })
  return null
}

export default function Scene({ mode, matches, onSelectFlat, onReady }: SceneProps) {
  const hoveredId = useUi((s) => s.hover?.id ?? null)
  const setHover = useUi((s) => s.setHover)
  const time = useUi((s) => s.time)
  const look = useLook()
  const sun = sunDirection(time, project.orientation.roadBearing)
  const [lite] = useState(needsLiteGraphics)
  const [budget] = useState(() => drawBudget({ width: window.innerWidth, height: window.innerHeight, ratio: window.devicePixelRatio, lite }))
  const [prepared, setPrepared] = useState(false)
  const onPrepared = useCallback(() => setPrepared(true), [])
  const [all, setAll] = useState(false)
  const onBegun = useCallback(() => setAll(true), [])
  const weather = useUi((s) => s.weather)
  const [shown, setShown] = useState(false)
  const exact = shown && weather !== null
  const onShown = useCallback(() => {
    onReady?.()
    window.setTimeout(() => setShown(true), 1500)
  }, [onReady])
  const offsetsRef = useRef(new Float32Array(ROOF_LEVEL + 2))
  const labels = useRef(new Map<string, HTMLElement>())
  const sunRef = useRef<THREE.DirectionalLight>(null)
  const skyRef = useRef<THREE.HemisphereLight>(null)
  const showStatus = useUi((s) => s.showStatus)

  const selectedId = mode.kind === 'flat' ? mode.id : null
  const focusFloor =
    mode.kind === 'floor' ? mode.floor : mode.kind === 'flat' ? (getUnit(mode.id)?.floor ?? null) : null

  const onHover = (id: string | null, e?: ThreeEvent<PointerEvent>) => {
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
      flat={!lite}
      frameloop={prepared ? 'demand' : 'never'}
      dpr={budget.sharp}
      camera={{ fov: FOV, near: 2, far: 1200, position: [30, 22, 104] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={quickShaders}
      onPointerMissed={() => setHover(null)}
      aria-label="3D view of the building. Use the floor buttons or the list of flats for keyboard access."
    >
      <Sky time={time} look={look} />
      {!lite && <SkyReflections time={time} look={look} intensity={0.35 - 0.1 * look.crisp} exact={exact} />}
      <fog attach="fog" args={[look.horizon, 190 * look.haze, 640 * look.haze]} />
      <hemisphereLight ref={skyRef} args={[look.skyLight, look.groundLight, look.ambient * (lite ? 1 : 0.8) * look.openAir]} />
      <directionalLight
        ref={sunRef}
        position={[sun[0] * 146, sun[1] * 146, sun[2] * 146]}
        color={look.sun}
        intensity={look.sunlight * (1 + 1.25 * look.crisp)}
        castShadow={look.shadows || !lite}
        shadow-intensity={look.shadows ? 1 : 0}
        shadow-mapSize={[budget.shadow, budget.shadow]}
        shadow-camera-left={-106}
        shadow-camera-right={90}
        shadow-camera-top={60}
        shadow-camera-bottom={-85}
        shadow-camera-far={330}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <Surroundings lite={lite} trees={all} seven={mode.kind === 'building' ? 'aside' : 'never'} />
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
      {all && focusFloor === null && isFestive() && <FestiveBuilding lite={lite} />}
      {focusFloor !== null && <FloorLabelTracker floor={focusFloor} labels={labels} />}
      <CameraRig mode={mode} />
      <FirstPicture lite={lite} all={all} onBegun={onBegun} onPrepared={onPrepared} onReady={onShown} />
      <StaticShadows time={time} />
      <SteadyPixels sharp={budget.sharp} />
      {!lite && (
        <StillFrame
          sun={sunRef}
          sky={skyRef}
          signature={[time, exact, look.zenith, look.cover, look.haze, selectedId, hoveredId, focusFloor, showStatus, matches && [...matches].join()].join('/')}
          centre={[0, 0, 10]}
          exposure={look.exposure * (1 + 0.25 * look.crisp)}
          crisp={look.crisp}
          glow={look.bloom}
          warm={time === 'day' ? 1 : 0.4}
        />
      )}
      <CompassTracker />
      <TestHooks offsetsRef={offsetsRef} focusFloor={focusFloor} view={`${mode.kind}/${focusFloor}/${selectedId}`} />
    </Canvas>
    {focusFloor !== null && (
      <FloorLabelButtons floor={focusFloor} selectedId={selectedId} labels={labels} onSelect={onSelectFlat} />
    )}
    </>
  )
}
