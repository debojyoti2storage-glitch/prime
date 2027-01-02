// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { create } from 'zustand'
import { getSlot, getType } from '../data'
import type { Unit } from '../data/schema'
import { prefersReducedMotion } from '../lib/env'
import { transformPoint, type Vec2 } from '../lib/geometry'
import { startPose } from '../lib/interior'
import { findPath, navFor, standNear, viewpoint } from '../lib/walk'
import { useUi } from './store'

export function headingOf(unit: Unit, dir: Vec2): number {
  const slot = getSlot(unit.position)
  const o = transformPoint(slot, { x: 0, z: 0 })
  const p = transformPoint(slot, dir)
  return Math.atan2(-(p.x - o.x), -(p.z - o.z))
}

interface WalkState {
  x: number
  z: number
  yaw: number
  pitch: number
  path: Vec2[]
  arriveYaw: number | null
  arrivePitch: number
  enter: (unit: Unit) => void
  settle: (unit: Unit) => void
  goTo: (unit: Unit, p: Vec2, dir?: Vec2, pitch?: number) => void
  goToRoom: (unit: Unit, roomId: string) => void
}

const navOf = (unit: Unit) => navFor(getType(unit.type), useUi.getState().furnished)

export const useWalk = create<WalkState>((set, get) => ({
  x: 0,
  z: 0,
  yaw: 0,
  pitch: 0,
  path: [],
  arriveYaw: null,
  arrivePitch: 0,
  enter: (unit) => {
    const { x, z, dir } = startPose(getType(unit.type))
    set({ x, z, yaw: headingOf(unit, dir), pitch: -0.05, path: [], arriveYaw: null })
  },
  settle: (unit) => set({ ...standNear(navOf(unit), get()), path: [], arriveYaw: null }),
  goTo: (unit, p, dir, pitch = -0.1) => {
    const path = findPath(navOf(unit), get(), p)
    const end = path?.at(-1)
    if (!path || !end) return
    const arriveYaw = dir ? headingOf(unit, dir) : null
    if (prefersReducedMotion()) set({ x: end.x, z: end.z, path: [], arriveYaw: null, yaw: arriveYaw ?? get().yaw, pitch: dir ? pitch : get().pitch })
    else set({ path, arriveYaw, arrivePitch: pitch })
  },
  goToRoom: (unit, roomId) => {
    const type = getType(unit.type)
    const v = viewpoint(type, roomId, useUi.getState().furnished)
    const outside = type.rooms.find((r) => r.id === roomId)?.kind === 'verandah'
    get().goTo(unit, v, v.dir, outside ? -0.32 : -0.12)
  },
}))
