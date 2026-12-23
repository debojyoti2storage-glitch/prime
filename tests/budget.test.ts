import { describe, expect, it } from 'vitest'
import { drawBudget, nextSharpness, STEADY } from '../src/lib/budget'

describe('how much a device is asked to draw', () => {
  const pixels = (w: number, h: number, sharp: number) => w * h * sharp * sharp

  it('draws a phone sharply, but not at three dots per point', () => {
    const { sharp, shadow } = drawBudget({ width: 390, height: 844, ratio: 3, lite: false })
    expect(sharp).toBeGreaterThanOrEqual(1.5)
    expect(sharp).toBeLessThanOrEqual(1.75)
    expect(shadow).toBe(2048)
  })
  it('keeps full sharpness and finer shadows on an ordinary computer', () => {
    expect(drawBudget({ width: 1440, height: 900, ratio: 1, lite: false })).toEqual({ sharp: 1, shadow: 4096 })
  })
  it('limits the pixels on a very large screen', () => {
    const { sharp } = drawBudget({ width: 3840, height: 2160, ratio: 2, lite: false })
    expect(pixels(3840, 2160, sharp)).toBeLessThanOrEqual(4_200_000)
  })
  it('stays at one dot per point without a graphics chip', () => {
    expect(drawBudget({ width: 390, height: 844, ratio: 3, lite: true })).toEqual({ sharp: 1, shadow: 2048 })
  })
})

describe('fewer pixels while a slow device moves the view', () => {
  const run = (ms: number, frames: number) => {
    let s = STEADY
    for (let i = 0; i < frames; i++) s = nextSharpness(s, ms)
    return s
  }
  it('leaves a fast device alone', () => expect(run(17, 60).scale).toBe(1))
  it('lowers the pixels in steps, and not below half', () => {
    expect(run(60, 6).scale).toBeLessThan(1)
    expect(run(200, 200).scale).toBeGreaterThanOrEqual(0.5)
  })
  it('ignores a pause and one slow frame', () => {
    expect(run(3000, 20).scale).toBe(1)
    expect(nextSharpness(run(17, 20), 120).scale).toBe(1)
  })
})
