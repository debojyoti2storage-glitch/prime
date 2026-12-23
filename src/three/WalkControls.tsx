import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { getSlot, getType } from '../data'
import type { Unit } from '../data/schema'
import { inverseTransformPoint, transformPoint } from '../lib/geometry'
import { EYE_HEIGHT, PLAYER_RADIUS, moveCircle, navFor } from '../lib/walk'
import { useUi } from '../state/store'
import { useWalk } from '../state/walk'
import { PLATE_L, PLATE_W, elevation, toWorldX, toWorldZ } from './layout'

const WALK = 1.7 // m/s with the keys
const GLIDE = 2.4 // m/s towards a tapped spot
const TURN = 1.7 // rad/s with the arrow keys
const KEYS: Record<string, string> = {
  KeyW: 'forward', ArrowUp: 'forward', KeyS: 'back', ArrowDown: 'back',
  KeyA: 'left', KeyD: 'right', ArrowLeft: 'turnLeft', ArrowRight: 'turnRight', KeyQ: 'turnLeft', KeyE: 'turnRight',
}

const shortestTurn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from))

/** Eye-level camera: drag to look, tap the floor or use the keys to move. Walls and furniture block. */
export function WalkControls({ unit, interior }: { unit: Unit; interior: React.RefObject<THREE.Group | null> }) {
  const { gl, camera, size, invalidate } = useThree()
  const keys = useRef(new Set<string>())
  const running = useRef(false)

  useEffect(() => {
    useWalk.getState().enter(unit)
    // Any change of position, from here or from the plan, needs a new frame.
    return useWalk.subscribe(() => invalidate())
  }, [unit, invalidate])

  // The furniture came or went: nobody may be left standing inside a sofa.
  useEffect(() => useUi.subscribe((now, before) => now.furnished !== before.furnished && useWalk.getState().settle(unit)), [unit])

  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    cam.fov = size.width < size.height ? 78 : 62
    cam.near = 0.05
    cam.far = 700
    cam.updateProjectionMatrix()
    invalidate()
  }, [camera, size, invalidate])

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const action = KEYS[e.code]
      if (!action || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.target instanceof Element && e.target.closest('input, select, textarea')) return
      e.preventDefault()
      keys.current.add(action)
      useWalk.setState({ path: [], arriveYaw: null })
    }
    const up = (e: KeyboardEvent) => {
      const action = KEYS[e.code]
      if (action) keys.current.delete(action)
    }
    const clear = () => keys.current.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
    }
  }, [])

  useEffect(() => {
    const el = gl.domElement
    const slot = getSlot(unit.position)
    let drag: { id: number; x: number; y: number; moved: number } | null = null
    const down = (e: PointerEvent) => {
      if (drag || e.button !== 0) return
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }
      el.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return
      const dx = e.clientX - drag.x
      const dy = e.clientY - drag.y
      drag.x = e.clientX
      drag.y = e.clientY
      drag.moved += Math.abs(dx) + Math.abs(dy)
      if (drag.moved < 8) return
      // The picture follows the finger, like a photo being dragged.
      const perPixel = THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov) / el.clientHeight
      const s = useWalk.getState()
      useWalk.setState({
        yaw: s.yaw + dx * perPixel,
        pitch: THREE.MathUtils.clamp(s.pitch + dy * perPixel, -1.2, 1.1),
        arriveYaw: null,
      })
    }
    const up = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return
      const tap = drag.moved < 8 && e.type === 'pointerup'
      drag = null
      if (!tap || !interior.current) return
      const r = el.getBoundingClientRect()
      const ray = new THREE.Raycaster()
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera)
      const hit = ray.intersectObject(interior.current, true).find((h) => h.object.name !== 'glass')
      if (!hit) return
      useWalk.getState().goTo(unit, inverseTransformPoint(slot, { x: hit.point.x + PLATE_W / 2, z: hit.point.z + PLATE_L / 2 }))
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
    }
  }, [gl, camera, unit, interior])

  useFrame((_, delta) => {
    // The first frame after a pause must not count the whole pause as walking time.
    const dt = running.current ? Math.min(delta, 0.25) : 1 / 60
    const slot = getSlot(unit.position)
    const s = useWalk.getState()
    let { x, z, yaw, pitch, path, arriveYaw } = s
    const held = keys.current

    if (held.size > 0) {
      yaw += ((held.has('turnLeft') ? 1 : 0) - (held.has('turnRight') ? 1 : 0)) * TURN * dt
      const f = (held.has('forward') ? 1 : 0) - (held.has('back') ? 1 : 0)
      const r = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0)
      if (f || r) {
        const n = (WALK * dt) / Math.hypot(f, r)
        const world = { x: (-Math.sin(yaw) * f + Math.cos(yaw) * r) * n, z: (-Math.cos(yaw) * f - Math.sin(yaw) * r) * n }
        const here = transformPoint(slot, { x, z })
        const to = inverseTransformPoint(slot, { x: here.x + world.x, z: here.z + world.z })
        ;({ x, z } = moveCircle({ x, z }, { x: to.x - x, z: to.z - z }, navFor(getType(unit.type), useUi.getState().furnished).solids, PLAYER_RADIUS))
      }
    } else if (path.length > 0) {
      let left = GLIDE * dt
      path = [...path]
      while (left > 0 && path.length > 0) {
        const p = path[0]!
        const gap = Math.hypot(p.x - x, p.z - z)
        const step = Math.min(gap, left)
        if (gap > 1e-6) {
          const a = transformPoint(slot, { x, z })
          const b = transformPoint(slot, p)
          if (gap > 0.15) yaw += shortestTurn(yaw, Math.atan2(-(b.x - a.x), -(b.z - a.z))) * (1 - Math.exp(-5 * dt))
          x += ((p.x - x) * step) / gap
          z += ((p.z - z) * step) / gap
        }
        left -= step
        if (gap - step < 1e-4) path.shift()
        else break
      }
    } else if (arriveYaw !== null) {
      const turn = shortestTurn(yaw, arriveYaw)
      const k = 1 - Math.exp(-6 * dt)
      yaw += turn * k
      pitch += (s.arrivePitch - pitch) * k
      if (Math.abs(turn) < 0.01) {
        yaw = arriveYaw
        arriveYaw = null
      }
    }

    running.current = held.size > 0 || path.length > 0 || arriveYaw !== null
    if (x !== s.x || z !== s.z || yaw !== s.yaw || pitch !== s.pitch || path !== s.path || arriveYaw !== s.arriveYaw)
      useWalk.setState({ x, z, yaw, pitch, path, arriveYaw })

    const p = transformPoint(slot, { x, z })
    camera.position.set(toWorldX(p.x), elevation(unit.floor) + EYE_HEIGHT, toWorldZ(p.z))
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
    camera.updateMatrixWorld()
    if (running.current) invalidate()
  })
  // A held key starts the first frame; useFrame keeps going after that.
  useEffect(() => {
    const kick = () => invalidate()
    window.addEventListener('keydown', kick)
    return () => window.removeEventListener('keydown', kick)
  }, [invalidate])
  return null
}
