/**
 * What stands around the complex, read from the owner's satellite map
 * (inputs/reference/map-satellite-*.webp, turned so that the road runs along x; about 124 degrees
 * for the road side). Railway, river, ponds, factory sheds and open ground are where the map shows
 * them, good to a few metres near the block and to about 20 m far away. Single houses are not
 * copied: plain low houses are scattered over the areas that are built up.
 */
import { insidePolygon, seeded, type Point, type Volume } from './plane'

export interface House extends Volume {
  h: number
  roof: string
}

/** Four electrified tracks. */
export const RAILWAY = { z: 89.5, width: 19, tracks: 4, spacing: 4.4, mastStep: 61, firstMast: -35 }

const rect = (x0: number, z0: number, x1: number, z1: number): Point[] => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }]
const oval = (cx: number, cz: number, w: number, d: number): Point[] =>
  Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2
    return { x: cx + (Math.cos(a) * w) / 2, z: cz + (Math.sin(a) * d) / 2 }
  })

/** The Hooghly. The first two points are the near bank. */
export const RIVER: Point[] = [{ x: -330, z: -400 }, { x: -540, z: -285 }, { x: -1000, z: -120 }, { x: -1000, z: -1000 }, { x: -60, z: -1000 }]
export const PONDS: Point[][] = [
  rect(120, 222, 182, 272), oval(110, 138, 34, 36), oval(17, 172, 26, 24), rect(46, 325, 108, 378), oval(-5, 308, 38, 30), oval(-178, 264, 30, 34),
]
/** Open ground across the road: bare field, fenced green plot, rubble. */
export const FIELD = rect(-98, 39.5, -39, 66)
export const GREEN_PLOT = rect(-37, 41, 11, 62)
export const RUBBLE = rect(13, 39.5, 86, 60)
/** Meadow beyond the railway, and the green land behind the complex. */
export const MEADOWS: Point[][] = [rect(12, 120, 228, 296), [{ x: 8, z: -90 }, { x: 34, z: -105 }, { x: 118, z: 8 }, { x: 80, z: 20 }, { x: 24, z: 20 }]]

const DEG = Math.PI / 180
const NORTH = -34 * DEG
const shed = (cx: number, cz: number, w: number, d: number, h: number, roof: string, turn = NORTH): House => ({ cx, cz, w, d, h, roof, turn })
const [BLUE, GREY, PALE] = ['#7189a8', '#8f9194', '#c9cbcc']
export const SHEDS: House[] = [
  shed(-45, -392, 190, 95, 9, GREY),
  shed(-162, -300, 62, 76, 9, GREY),
  shed(-6, -232, 84, 78, 10, BLUE),
  shed(62, -148, 70, 62, 9, GREY),
  shed(108, -92, 56, 50, 9, GREY),
  shed(172, -64, 84, 20, 10, PALE),
  shed(-92, -96, 60, 17, 7, BLUE),
  shed(-84, -80, 58, 10, 7, PALE),
  shed(132, 47, 74, 9, 5, BLUE, 0),
  // The two small buildings on the fenced plot.
  shed(-20, 54, 11, 8, 3.6, PALE, 0),
  shed(-7, 48, 6, 7, 3.4, GREY, 0),
]

const ROOFS = ['#a8705c', '#b07f68', '#b9b3a8', '#a9a69f', '#c4beb2', '#8b9cb3', '#97948e']

/** Built-up areas: outline, metres between houses, and tallest house. */
const AREAS: { area: Point[]; step: number; top: number }[] = [
  { area: rect(-98, 63.5, 96, 79), step: 10.5, top: 4.5 },
  { area: rect(-62, 101, 58, 142), step: 12, top: 7 },
  { area: rect(-420, 102, -64, 330), step: 16, top: 8 },
  { area: rect(-62, 142, -4, 300), step: 16, top: 8 },
  { area: rect(232, 104, 420, 330), step: 16, top: 8 },
  { area: rect(-340, -80, -136, 22), step: 15, top: 6 },
  { area: rect(-340, 42, -136, 78), step: 15, top: 6 },
]

export const HOUSES: House[] = (() => {
  const rand = seeded(23)
  const out: House[] = []
  for (const { area, step, top } of AREAS) {
    const [a, , c] = area as [Point, Point, Point]
    const rows = Math.floor((c.z - a.z) / step) || 1
    const cols = Math.floor((c.x - a.x) / step)
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const [size, long, shift, slide, lift, colour, gap] = [rand(), rand(), rand(), rand(), rand(), rand(), rand()]
        if (gap < 0.12) continue
        const h: House = {
          cx: a.x + (i + 0.5 + (shift - 0.5) * 0.2) * step,
          cz: a.z + ((j + 0.5 + (slide - 0.5) * 0.2) * (c.z - a.z)) / rows,
          w: step * (0.5 + size * 0.22),
          d: step * (0.48 + long * 0.22),
          h: 3.2 + lift * lift * (top - 3.2),
          turn: (rand() - 0.5) * 0.12,
          roof: ROOFS[Math.floor(colour * ROOFS.length)]!,
        }
        const reach = (h.w + h.d) / 2
        const wet = PONDS.some((p) => p.some((q) => Math.hypot(q.x - h.cx, q.z - h.cz) < reach + 4) || insidePolygon({ x: h.cx, z: h.cz }, p))
        if (!wet) out.push(h)
      }
  }
  return out
})()
