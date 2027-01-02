// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import * as THREE from 'three'
import { getSlot, getType } from '../data'
import type { Unit } from '../data/schema'
import { transformPoint } from '../lib/geometry'
import { exitsOf, firstLook, spotsOf, zoomed } from '../lib/roomPictures'
import { walkAngle } from '../lib/walk'
import { headingOf, useWalk } from '../state/walk'
import { CompassTracker } from './CompassTracker'
import { pictureSphere } from './pictureSphere'
import { t } from '../lib/lang'

const FILES = import.meta.glob<string>('../assets/rooms/*.webp', { query: '?url', import: 'default', eager: true })
const TURN = 0.12

export default function RoomPicture({ unit, room, onGo }: { unit: Unit; room: string; onGo: (room: string) => void }) {
  const type = getType(unit.type)
  const exits = useMemo(() => exitsOf(type, room), [type, room])
  const labels = useRef<HTMLElement>(null)
  const key = `${unit.position}-${room}`
  return (
    <>
      <Canvas
        frameloop="demand"
        dpr={[1, 2]}
        flat
        camera={{ position: [0, 0, 0], near: 0.1, far: 20 }}
        gl={{ antialias: false }}
        aria-label={t('{room} of flat {id}, all the way round. Use the arrow keys to look around, plus and minus to zoom.', { room: t(type.rooms.find((r) => r.id === room)?.name ?? ''), id: unit.id })}
      >
        <Picture key={key} name={key} turned={getSlot(unit.position).rotation} />
        <LookAround key={`look ${key}`} unit={unit} room={room} />
        <DoorLabels key={`doors ${key}`} unit={unit} room={room} exits={exits} labels={labels} />
        <CompassTracker />
      </Canvas>
      <nav className="exits" aria-label={t('Doors to other rooms')} ref={labels}>
        {exits.map((e) => (
          <div key={e.id} className="exits__door">
            {e.to.map((r) => (
              <button key={r.id} type="button" className="chip" onClick={() => onGo(r.id)}>
                <span aria-hidden="true">➜ </span>
                {t(r.name)}
              </button>
            ))}
          </div>
        ))}
      </nav>
    </>
  )
}

function DoorLabels({ unit, room, exits, labels }: { unit: Unit; room: string; exits: ReturnType<typeof exitsOf>; labels: RefObject<HTMLElement | null> }) {
  const doors = useMemo(() => {
    const slot = getSlot(unit.position)
    const eye = transformPoint(slot, spotsOf(getType(unit.type))[room]!)
    return exits.map((e) => {
      const p = transformPoint(slot, e)
      return new THREE.Vector3(p.x - eye.x, -0.25, p.z - eye.z)
    })
  }, [unit, room, exits])
  useFrame(({ camera, size }) => {
    doors.forEach((door, i) => {
      const el = labels.current?.children[i] as HTMLElement | undefined
      if (!el) return
      const p = door.clone().project(camera)
      const seen = p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1
      el.style.visibility = seen ? 'visible' : 'hidden'
      const half = el.offsetWidth / 2 + 8
      const x = Math.min(size.width - half, Math.max(half, ((p.x + 1) / 2) * size.width))
      if (seen) el.style.transform = `translate(${x}px, ${((1 - p.y) / 2) * size.height}px) translate(-50%, -50%)`
    })
  })
  return null
}

function Picture({ name, turned }: { name: string; turned: number }) {
  const small = FILES[`../assets/rooms/${name}-small.webp`]!
  const large = FILES[`../assets/rooms/${name}.webp`]!
  const { gl, invalidate } = useThree()
  const ball = useMemo(() => pictureSphere(), [])
  const [map, setMap] = useState<THREE.Texture | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => () => ball.dispose(), [ball])
  useEffect(() => () => map?.dispose(), [map])
  useEffect(() => {
    let gone = false
    let sharp = false
    const load = async (url: string) => {
      const t = await new THREE.TextureLoader().loadAsync(url)
      if (gone || (sharp && url === small)) return t.dispose()
      t.colorSpace = THREE.SRGBColorSpace
      t.generateMipmaps = false
      t.minFilter = THREE.LinearFilter
      sharp = url === large
      setMap(t)
      invalidate()
    }
    void load(small).catch(() => {})
    if (gl.capabilities.maxTextureSize >= 4096) void load(large).catch(() => !gone && setError(true))
    return () => {
      gone = true
    }
  }, [gl, invalidate, small, large])
  if (error && !map) throw new Error('the picture of the room could not be loaded')
  return map && <mesh name={(map.image as HTMLImageElement).width >= 4096 ? 'sharp' : 'small'} geometry={ball} rotation-y={(turned * Math.PI) / 180}><meshBasicMaterial key={map.uuid} map={map} toneMapped={false} /></mesh>
}

function LookAround({ unit, room }: { unit: Unit; room: string }) {
  const { gl, camera, size, scene, invalidate } = useThree()
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    cam.fov = Math.min(85, walkAngle(size.width / size.height, 104))
    cam.updateProjectionMatrix()
    invalidate()
  }, [camera, size, invalidate])

  useEffect(() => {
    const el = gl.domElement
    const cam = camera as THREE.PerspectiveCamera
    const spot = spotsOf(getType(unit.type))[room]!
    const eye = { yaw: headingOf(unit, firstLook(spot)), pitch: -0.12 }
    const turn = (yaw: number, pitch: number) => {
      eye.yaw += yaw
      eye.pitch = THREE.MathUtils.clamp(eye.pitch + pitch, -1.45, 1.45)
      cam.rotation.set(eye.pitch, eye.yaw, 0, 'YXZ')
      cam.updateMatrixWorld()
      useWalk.setState({ x: spot.x, z: spot.z, ...eye, path: [], arriveYaw: null })
      invalidate()
    }
    const zoom = (factor: number) => {
      cam.fov = zoomed(cam.fov, factor)
      cam.updateProjectionMatrix()
      invalidate()
    }
    turn(0, 0)

    const surface = el.closest<HTMLElement>('.explore__canvas') ?? el
    const fingers = new Map<number, { x: number; y: number; path: number }>()
    const spread = () => {
      const [a, b] = [...fingers.values()]
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
    }
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, path: 0 })
    }
    const move = (e: PointerEvent) => {
      const was = fingers.get(e.pointerId)
      if (!was) return
      const before = spread()
      const path = was.path + Math.hypot(e.clientX - was.x, e.clientY - was.y)
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, path })
      if (path > 6 && !surface.hasPointerCapture(e.pointerId)) surface.setPointerCapture(e.pointerId)
      if (fingers.size === 2) {
        if (before && spread()) zoom(before / spread())
        return
      }
      const perPixel = THREE.MathUtils.degToRad(cam.fov) / el.clientHeight
      turn((e.clientX - was.x) * perPixel, (e.clientY - was.y) * perPixel)
    }
    const up = (e: PointerEvent) => void fingers.delete(e.pointerId)
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      zoom(Math.exp(THREE.MathUtils.clamp(e.deltaY, -100, 100) * 0.0015))
    }
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target instanceof Element && e.target.closest('input, select, textarea'))) return
      const step = { ArrowLeft: [TURN, 0], ArrowRight: [-TURN, 0], ArrowUp: [0, TURN], ArrowDown: [0, -TURN] }[e.key]
      if (step) turn(step[0]!, step[1]!)
      else if (e.key === '+' || e.key === '=') zoom(0.9)
      else if (e.key === '-') zoom(1.1)
      else return
      e.preventDefault()
    }
    surface.addEventListener('pointerdown', down)
    surface.addEventListener('pointermove', move)
    surface.addEventListener('pointerup', up)
    surface.addEventListener('pointercancel', up)
    surface.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('keydown', key)
    const w = window as unknown as { __scene?: unknown }
    if (navigator.webdriver) w.__scene = { view: 'realistic', settled: () => !!scene.getObjectByName('sharp'), eye: () => ({ ...eye, angle: cam.fov }) }
    return () => {
      surface.removeEventListener('pointerdown', down)
      surface.removeEventListener('pointermove', move)
      surface.removeEventListener('pointerup', up)
      surface.removeEventListener('pointercancel', up)
      surface.removeEventListener('wheel', wheel)
      window.removeEventListener('keydown', key)
      if (navigator.webdriver) delete w.__scene
    }
  }, [gl, camera, scene, invalidate, unit, room])
  return null
}
