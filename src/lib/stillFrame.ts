// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
type Vec3 = [number, number, number]

export interface Sample {
  sun: number
  sky: number
  ray: Vec3
  wobble: Vec3
  shift: [number, number]
}

const SUN_EVERY = 4
const SUN_SIZE = 0.018

const part = (x: number) => x - Math.floor(x)

export function samplePlan(count: number): Sample[] {
  return Array.from({ length: count }, (_, i) => {
    const turn = Math.floor(i / SUN_EVERY)
    const isSun = i % SUN_EVERY === 0
    const k = isSun ? turn : i - turn - 1
    const u = part(0.5 + k * 0.7548776662466927)
    const v = part(0.5 + k * 0.5698402909980532)
    const angle = v * Math.PI * 2
    const flat = Math.sqrt(1 - u * u)
    const r = SUN_SIZE * Math.sqrt(u)
    return {
      sun: isSun ? SUN_EVERY : 0,
      sky: isSun ? 0 : (2 * SUN_EVERY) / (SUN_EVERY - 1),
      ray: isSun ? [0, 1, 0] : [Math.cos(angle) * flat, u, Math.sin(angle) * flat],
      wobble: isSun ? [Math.cos(angle) * r, Math.sin(angle * 2) * r * 0.5, Math.sin(angle) * r] : [0, 0, 0],
      shift: [part(0.5 + i * 0.7548776662466927) - 0.5, part(0.5 + i * 0.5698402909980532) - 0.5],
    }
  })
}

export const stillProgress = { done: false }
