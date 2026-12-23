import { describe, expect, it } from 'vitest'
import { samplePlan } from '../src/lib/stillFrame'

describe('the slow, realistic picture drawn once the view is still', () => {
  const plan = samplePlan(64)
  const mean = (f: (s: (typeof plan)[number]) => number) => plan.reduce((sum, s) => sum + f(s), 0) / plan.length
  const facing = (n: [number, number, number]) => mean((s) => s.sky * Math.max(0, s.ray[0] * n[0] + s.ray[1] * n[1] + s.ray[2] * n[2]))

  it('adds up to the same light as the ordinary picture', () => {
    expect(mean((s) => s.sun)).toBeCloseTo(1)
    // A surface facing up sees the whole sky, a wall half of it, a ceiling none.
    expect(facing([0, 1, 0])).toBeCloseTo(1, 1)
    expect(facing([1, 0, 0])).toBeCloseTo(0.5, 1)
    expect(facing([0, 0, -1])).toBeCloseTo(0.5, 1)
    expect(facing([0, -1, 0])).toBe(0)
  })

  it('is already balanced after the first few steps, so that it can fade in', () => {
    const first = plan.slice(0, 8)
    expect(first.reduce((sum, s) => sum + s.sun, 0) / 8).toBeCloseTo(1)
    expect(first.filter((s) => s.sky > 0).length).toBe(6)
  })

  it('moves the picture by less than one pixel, and the sun only a little', () => {
    for (const s of plan) {
      expect(Math.max(Math.abs(s.shift[0]), Math.abs(s.shift[1]))).toBeLessThanOrEqual(0.5)
      if (s.sun) expect(Math.hypot(...s.wobble)).toBeLessThan(0.02)
      else expect(Math.hypot(...s.ray)).toBeCloseTo(1)
    }
  })
})
