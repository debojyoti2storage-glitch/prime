// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { CameraControls } from '@react-three/drei'
import * as THREE from 'three'
import { CompassTracker } from './CompassTracker'
import { getSlot, getType, getUnit, project, units } from '../data'
import type { Unit } from '../data/schema'
import { drawBudget } from '../lib/budget'
import { LOOKS, isDark, sunDirection } from '../lib/daylight'
import { needsLiteGraphics, prefersReducedMotion } from '../lib/env'
import { formatRoomSize } from '../lib/format'
import { roomRect, transformPoint, transformRect } from '../lib/geometry'
import { shell } from '../lib/interior'
import { fitScale, lineStart, placeTags, tagSides, type Point } from '../lib/roomTags'
import { roomAt } from '../lib/walk'
import { useLook, useUi } from '../state/store'
import { useWalk } from '../state/walk'
import { arriving } from './assets'
import { Building } from './Building'
import { CUT } from './flatShapes'
import { Interior, SoftLight } from './Interior'
import { quickShaders } from './quickShaders'
import { Sky } from './Sky'
import { SteadyPixels } from './SteadyPixels'
import { StillFrame } from './StillFrame'
import { Surroundings } from './Surroundings'
import { WalkControls } from './WalkControls'
import { stillProgress } from '../lib/stillFrame'
import { useIsStill } from './useIsStill'
import { ROOF_LEVEL, elevation, rectToWorld, toWorldX, toWorldZ, unitBoxes } from './layout'
import { t } from '../lib/lang'

export type InsideView = 'inside' | 'walk'
type LabelRefs = React.RefObject<Map<string, HTMLElement>>

const ROOM_BACK = '#cbc1b2'
const NONE = new Set<string>()
const FOV = 34

const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2))

function outerEdge(unit: Unit) {
  const slot = getSlot(unit.position)
  const parts = shell(getType(unit.type)).map((r) => rectToWorld(transformRect(slot, r)))
  return {
    minX: Math.min(...parts.map((b) => b.cx - b.w / 2)),
    maxX: Math.max(...parts.map((b) => b.cx + b.w / 2)),
    minZ: Math.min(...parts.map((b) => b.cz - b.d / 2)),
    maxZ: Math.max(...parts.map((b) => b.cz + b.d / 2)),
  }
}

function freeView({ width, height }: { width: number; height: number }) {
  const narrow = width < height
  return { left: 6, right: width - 6, top: narrow ? 168 : 126, bottom: height - (narrow ? 64 : 68), gap: narrow ? 8 : 16 }
}

const distanceFor = (scale: number, height: number) => height / 2 / TAN / scale + 1.5

function DollhouseCamera({ unit }: { unit: Unit }) {
  const ref = useRef<CameraControls>(null)
  const { camera, size, invalidate } = useThree()
  const box = unitBoxes[units.indexOf(unit)]!
  const narrow = size.width < size.height
  const fit = useMemo(() => {
    const edge = outerEdge(unit)
    const flat = { w: edge.maxX - edge.minX, h: edge.maxZ - edge.minZ }
    const view = freeView(size)
    const room = { w: (view.right - view.left) * (narrow ? 1 : 0.8), h: Math.max(view.bottom - view.top, size.height * 0.62) }
    const tag = size.width <= 700 ? { w: 64, h: 50 } : { w: 106, h: 42 }
    return (turn: number) => fitScale({ flat, turn, tag, gap: view.gap, room })
  }, [unit, size, narrow])
  useFrame(() => {
    const c = ref.current
    if (!c) return
    const first = fit(narrow && box.w > box.d * 1.3 ? Math.PI / 2 : 0)
    const cam = camera as THREE.PerspectiveCamera
    const fov = THREE.MathUtils.radToDeg(2 * Math.atan(TAN / Math.min(1, fit(c.azimuthAngle) / first)))
    if (Math.abs(fov - cam.fov) < 0.01) return
    cam.fov = fov
    cam.updateProjectionMatrix()
  })
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const cam = camera as THREE.PerspectiveCamera
    cam.fov = FOV
    cam.near = 0.5
    cam.far = 200
    cam.updateProjectionMatrix()
    const y = elevation(unit.floor)
    const upright = narrow && box.w > box.d * 1.3
    const dist = distanceFor(fit(upright ? Math.PI / 2 : 0), size.height)
    const dir = new THREE.Vector3(0, 1, narrow ? 0.34 : 0.5).setLength(dist)
    if (upright) dir.set(dir.z, dir.y, 0)
    c.minDistance = 5
    c.maxDistance = dist * 1.6
    c.maxPolarAngle = 1.25
    c.setBoundary(new THREE.Box3(new THREE.Vector3(box.cx - 6, y, box.cz - 6), new THREE.Vector3(box.cx + 6, y + 2, box.cz + 6)))
    void c.setLookAt(box.cx + dir.x, y + dir.y, box.cz + dir.z, box.cx, y, box.cz, false)
    void c.setFocalOffset(0, narrow ? -1.3 : -0.7, 0, false)
    invalidate()
  }, [unit, box, camera, narrow, size, fit, invalidate])
  return <CameraControls ref={ref} makeDefault smoothTime={prefersReducedMotion() ? 0 : 0.25} draggingSmoothTime={0.1} dollyToCursor />
}

function SpeedWatch({ onSlow }: { onSlow: () => void }) {
  const slow = useRef(0)
  useFrame((_, delta) => {
    if (useWalk.getState().path.length === 0 || delta > 1) return
    slow.current = delta > 0.06 ? slow.current + 1 : Math.max(0, slow.current - 1)
    if (slow.current > 8) onSlow()
  })
  return null
}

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

const ROOM_SHADOW = [-9, 9, -9, 9] as const
const SITE_SHADOW = [-57, 32, -37, 46] as const

function Sun({ unit, walking, light: ref }: { unit: Unit; walking: boolean; light: React.RefObject<THREE.DirectionalLight | null> }) {
  const look = LOOKS.day
  const outside = useLook()
  const { scene, gl, invalidate } = useThree()
  const box = unitBoxes[units.indexOf(unit)]!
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
  const from: [number, number, number] = walking ? [real[0] * 118, real[1] * 118, real[2] * 118] : [-8, 13, -7]
  const [left, right, bottom, top] = walking ? SITE_SHADOW : ROOM_SHADOW
  return (
    <directionalLight
      ref={ref}
      position={[x + from[0], y + from[1], z + from[2]]}
      color={walking ? '#ffe6c4' : look.sun}
      intensity={walking ? (2.9 * outside.sunlight) / look.sunlight : 2.5}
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

function EveningFrame() {
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => invalidate(), [invalidate])
  return null
}

function RoomLabelTracker({ unit, labels }: { unit: Unit; labels: LabelRefs }) {
  const redraw = useThree((s) => s.invalidate)
  const spots = useMemo(() => {
    const slot = getSlot(unit.position)
    const rooms = getType(unit.type)
      .rooms.filter((r) => r.kind !== 'passage')
      .map((r) => {
        const box = rectToWorld(transformRect(slot, roomRect(r)))
        return { id: r.id, x: box.cx, z: box.cz }
      })
    const edge = outerEdge(unit)
    return { sides: tagSides(rooms, edge), edge }
  }, [unit])
  useEffect(() => {
    redraw()
    void document.fonts.ready.then(() => redraw())
  }, [spots, redraw])
  useFrame(({ camera, size }) => {
    const v = new THREE.Vector3()
    let behind = false
    const screen = (x: number, y: number, z: number) => {
      v.set(x, elevation(unit.floor) + y, z).project(camera)
      behind ||= v.z >= 1
      return { x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height }
    }
    const { minX, maxX, minZ, maxZ } = spots.edge
    const outline = [minX, maxX].flatMap((x) => [minZ, maxZ].flatMap((z) => [screen(x, 0, z), screen(x, CUT, z)]))
    const sides = spots.sides.map((s) => ({
      wall: [screen(s.wall[0].x, 0, s.wall[0].z), screen(s.wall[1].x, 0, s.wall[1].z)] as [Point, Point],
      rooms: s.rooms.map((r) => ({ id: r.id, at: screen(r.x, CUT * 0.7, r.z) })),
    }))
    const all = sides.flatMap((s) => s.rooms)
    const sizes = new Map(all.map(({ id }) => [id, { w: labels.current.get(id)?.offsetWidth ?? 0, h: labels.current.get(id)?.offsetHeight ?? 0 }]))
    const tag = { w: Math.max(...[...sizes.values()].map((s) => s.w)), h: Math.max(...[...sizes.values()].map((s) => s.h)) }
    const view = freeView(size)
    const places = placeTags({ outline, sides, tag, gap: view.gap, view })
    for (const { id, at } of all) {
      const el = labels.current.get(id)
      const line = labels.current.get(`${id}/line`)
      const place = places.get(id)!
      const shown = !behind && at.x > 0 && at.x < size.width && at.y > 0 && at.y < size.height
      for (const part of [el, line]) if (part) part.style.visibility = shown ? 'visible' : 'hidden'
      if (!shown || !el || !line) continue
      el.style.transform = `translate(-50%, -50%) translate(${place.x.toFixed(1)}px, ${place.y.toFixed(1)}px)`
      const from = lineStart(place, sizes.get(id)!, at)
      for (const part of line.children) {
        if (part.tagName === 'circle') {
          part.setAttribute('cx', at.x.toFixed(1))
          part.setAttribute('cy', at.y.toFixed(1))
        } else part.setAttribute('d', `M${from.x.toFixed(1)} ${from.y.toFixed(1)}L${at.x.toFixed(1)} ${at.y.toFixed(1)}`)
      }
    }
  })
  return null
}

function RoomLabels({ unit, labels }: { unit: Unit; labels: LabelRefs }) {
  const rooms = getType(unit.type).rooms.filter((r) => r.kind !== 'passage')
  const keep = (key: string) => (el: HTMLElement | SVGElement | null) => {
    if (el) labels.current.set(key, el as HTMLElement)
    return () => {
      labels.current.delete(key)
    }
  }
  return (
    <>
      <svg className="room-lines" aria-hidden="true">
        {rooms.map((r) => (
          <g key={r.id} ref={keep(`${r.id}/line`)}>
            <path className="room-lines__edge" />
            <path className="room-lines__line" />
            <circle r="3.5" />
          </g>
        ))}
      </svg>
      <ul className="room-tags" aria-label={`Rooms in flat ${unit.id}`}>
        {rooms.map((r) => (
          <li key={r.id} className={`room-tag room-tag--${r.kind}`} ref={keep(r.id)}>
            <strong>{t(r.name).replace(/([^/]) /g, '$1\u00a0')}</strong>
            <span>{formatRoomSize(r.w, r.d).replace(/([^×]) /g, '$1\u00a0')}</span>
          </li>
        ))}
      </ul>
    </>
  )
}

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
        return arriving.count === 0 && isStill() && s.path.length === 0 && s.arriveYaw === null
      },
      pose: () => {
        const s = useWalk.getState()
        return { x: s.x, z: s.z, yaw: s.yaw, room: roomAt(getType(unit.type).rooms, s)?.id ?? null, height: camera.position.y }
      },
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
  const evening = isDark(time)
  const back = { day: ROOM_BACK, evening: '#191c28', night: '#151a2c' }[time]
  const outside = useLook()
  const look = walking ? outside : LOOKS[time]
  const box = unitBoxes[units.indexOf(unit)]!
  return (
    <>
      <Canvas
        shadows="percentage"
        frameloop="demand"
        dpr={budget.sharp}
        camera={{ fov: FOV, near: 0.5, far: 200, position: [box.cx, elevation(unit.floor) + 20, box.cz + 8] }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        onCreated={quickShaders}
        aria-label={
          walking
            ? `Walking through flat ${unit.id}. Use the arrow keys to move, or the room buttons.`
            : `Flat ${unit.id} seen from above with the ceiling taken off. The floor plan and room sizes are also on the 2D plan.`
        }
      >
        {walking ? <Sky time={time} look={look} /> : <color attach="background" args={[back]} />}
        {walking && <fog attach="fog" args={[look.horizon, 190 * outside.haze, 640 * outside.haze]} />}
        {!walking && <fog attach="fog" args={[back, 60, 160]} />}
        {!lite && <SoftLight intensity={(walking ? 0.5 : 0.36) * { day: 1, evening: 0.35, night: 0.18 }[time]} />}
        {evening ? (
          <hemisphereLight ref={skyRef} args={[look.skyLight, look.groundLight, look.ambient]} />
        ) : (
          <hemisphereLight ref={skyRef} args={['#ffffff', '#efe8dc', (walking ? 1.3 : 0.68) * (lite ? 2.3 : 1)]} />
        )}
        {evening ? <EveningFrame /> : <Sun unit={unit} walking={walking} light={sunRef} />}
        <Interior unit={unit} open={!walking} lite={lite} groupRef={interior} />
        {walking ? (
          <>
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
              <circleGeometry args={[170, 64]} />
              <meshStandardMaterial color={{ day: '#c4b8a5', evening: '#343a52', night: '#40465f' }[time]} roughness={1} />
            </mesh>
            <DollhouseCamera unit={unit} />
            <RoomLabelTracker unit={unit} labels={labels} />
          </>
        )}
        {!lite && (
          <StillFrame
            sun={sunRef}
            sky={skyRef}
            signature={[unit.id, view, time, furnished, look.zenith, look.cover, outside.haze].join('/')}
            centre={[box.cx, elevation(unit.floor), box.cz]}
            reach={11}
            bounce={walking ? 1 : 0.26}
            exposure={walking ? 0.7 : 0.62}
            glow={evening ? 0.4 : walking ? 0.15 : 0.08}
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
