/** The four neighbouring blocks: grey, but with the depth of real buildings. Positions come from site.ts. */
import { isLit } from '../lib/daylight'
import { windowColour } from './lamps'
import { FLOOR_H, GROUND_H } from './layout'
import { BLOCKS, type Block } from './site'
import { Face, Paint } from './streetKit'

export type BayKind = 'window' | 'small' | 'balcony' | 'blank'
export interface Bay {
  kind: BayKind
  from: number
  to: number
}
/** A stretch of outer wall, in the block's own coordinates before turning. */
export interface BlockFace {
  part: number
  x: number
  z: number
  u: { x: number; z: number }
  from: number
  to: number
  bays: Bay[]
}

/** What is left of a stretch once the hidden pieces are taken out. */
export function spans(from: number, to: number, hidden: [number, number][]): [number, number][] {
  let left: [number, number][] = [[from, to]]
  for (const [a, b] of hidden)
    left = left.flatMap(([s, e]): [number, number][] => (b <= s || a >= e ? [[s, e]] : [[s, a], [b, e]].filter(([p, q]) => q! - p! > 0.01) as [number, number][]))
  return left
}

const OPENING: Record<Exclude<BayKind, 'blank'>, { width: number; sill: number; head: number; depth: number }> = {
  window: { width: 1.5, sill: 0.95, head: 2.25, depth: 0.2 },
  small: { width: 0.65, sill: 1.5, head: 2.25, depth: 0.2 },
  balcony: { width: 2.7, sill: 0.12, head: 2.5, depth: 1.25 },
}

function baysFor(from: number, to: number): Bay[] {
  const length = to - from
  if (length < 1.6) return []
  const n = Math.max(1, Math.round(length / 2.9))
  const step = length / n
  return Array.from({ length: n }, (_, i): Bay => {
    const k = Math.min(i, n - 1 - i)
    // A pair of balconies in the middle of a long wall, with a bathroom window next to them.
    const wanted: BayKind = n >= 4 && k === Math.floor((n - 1) / 2) ? 'balcony' : n >= 5 && k === 1 ? 'small' : 'window'
    const kind = wanted === 'balcony' && step < 2.6 ? 'window' : wanted
    const half = Math.min(OPENING[kind as 'window'].width, step - 0.5) / 2
    const mid = from + (i + 0.5) * step
    return { kind, from: mid - half, to: mid + half }
  })
}

export function blockFaces(b: Block): BlockFace[] {
  const rects = b.parts.map((p) => ({ x0: p.x - p.w / 2, x1: p.x + p.w / 2, z0: p.z - p.d / 2, z1: p.z + p.d / 2 }))
  return rects.flatMap((r, part) => {
    const sides = [
      { x: r.x0, z: r.z1, u: { x: 1, z: 0 }, length: r.x1 - r.x0 },
      { x: r.x1, z: r.z0, u: { x: -1, z: 0 }, length: r.x1 - r.x0 },
      { x: r.x1, z: r.z1, u: { x: 0, z: -1 }, length: r.z1 - r.z0 },
      { x: r.x0, z: r.z0, u: { x: 0, z: 1 }, length: r.z1 - r.z0 },
    ]
    return sides.flatMap((s) => {
      const hidden = rects.flatMap((o, k): [number, number][] => {
        // On a shared line the earlier part keeps its wall.
        const [px, pz] = [s.x - s.u.z * 0.02, s.z + s.u.x * 0.02]
        const inX = px > o.x0 && px < o.x1
        const inZ = pz > o.z0 && pz < o.z1
        if (k === part || !(s.u.x ? inZ : inX)) return []
        const ends = s.u.x ? [(o.x0 - s.x) * s.u.x, (o.x1 - s.x) * s.u.x] : [(o.z0 - s.z) * s.u.z, (o.z1 - s.z) * s.u.z]
        return [[Math.min(...ends), Math.max(...ends)]]
      })
      return spans(0, s.length, hidden).map(([from, to]) => ({ part, x: s.x, z: s.z, u: s.u, from, to, bays: baysFor(from, to) }))
    })
  })
}

const WALLS = ['#a7a9ab', '#aeb0b1', '#9fa2a5', '#a9aaaa']
const TRIM = '#bfc0c0'
const BAND = '#8f9397'
const DARK = '#6d7174'
const FRAME = '#cfd0cf'
const GLASS = ['#46525b', '#3f4a53', '#505c64']

function drawBlock(p: Paint, b: Block, lite: boolean) {
  const [cos, sin] = [Math.cos(b.turn), Math.sin(b.turn)]
  const world = (x: number, z: number) => ({ x: b.centre.x + x * cos - z * sin, z: b.centre.z + x * sin + z * cos })
  const level = (f: number) => GROUND_H + (f - 1) * FLOOR_H
  const roof = level(b.floors + 1)
  const wall = WALLS[b.number - 1]!
  const shops = b.shops ?? []
  // Only the block beside the gate is ever seen close enough for window frames.
  const fine = !lite && b.number === 2

  blockFaces(b).forEach((f, faceNo) => {
    const o = world(f.x, f.z)
    const face = new Face(p, o.x, o.z, { x: f.u.x * cos - f.u.z * sin, z: f.u.x * sin + f.u.z * cos })
    const top = roof + 1 - f.part * 0.05
    const shopFront = shops.length > 0 && f.u.x === 1 && f.part < 3
    const bottom = b.shops ? (shopFront ? 2.92 : 0) : GROUND_H - 0.45

    // Upright strips between the bays, floor to parapet; then the pieces above and below each opening.
    const edges = [f.from, ...f.bays.flatMap((x) => [x.from, x.to]), f.to]
    for (let i = 0; i < edges.length; i += 2) face.front(edges[i]!, edges[i + 1]!, bottom, top, 0, wall, { low: 0.92 })
    if (shopFront)
      for (const [s0, s1] of spans(f.from, f.to, shops.map((s) => [s.x - (s.w + 0.5) / 2 - o.x, s.x + (s.w + 0.5) / 2 - o.x])))
        face.front(s0, s1, 0, bottom, 0, wall, { low: 0.8 })
    f.bays.forEach((bay, bayNo) => {
      if (bay.kind === 'blank') return
      const { sill, head, depth } = OPENING[bay.kind]
      const [s0, s1] = [bay.from, bay.to]
      // The lighter look has flat windows on one plain strip; only balconies are cut into the wall.
      const plain = lite && bay.kind !== 'balcony'
      if (plain) face.front(s0, s1, bottom, top, 0, bay.kind === 'window' ? BAND : wall)
      let y = bottom
      for (let k = 1; k <= b.floors; k++) {
        const [y0, y1] = [level(k) + sill, level(k) + head]
        if (!plain) face.front(s0, s1, y, y0, 0, bay.kind === 'window' ? BAND : wall)
        y = y1
        const lit = isLit(`${b.number}/${k}/${f.part}/${faceNo}`, bayNo)
        const tint = bayNo + k * 3 + faceNo
        const lamp = lit ? windowColour(tint, true, true) : undefined
        const glass = GLASS[tint % GLASS.length]!
        const inner = { low: 0.7, high: 0.6 }
        if (!plain) {
          face.cheek(s0, y0, y1, -depth, 0, true, wall, inner)
          face.cheek(s1, y0, y1, -depth, 0, false, wall, inner)
          face.level(s0, s1, y0, -depth, 0, TRIM)
          face.level(s0, s1, y1, -depth, 0, wall, true, { low: 0.6, high: 0.6 })
        }
        if (bay.kind === 'balcony') {
          face.front(s0, s1, y0, y1, -depth, wall, { low: 0.62, high: 0.5 })
          face.front(s0 + 0.5, s1 - 0.5, y0 + 0.02, y1 - 0.25, -depth + 0.04, glass, { lamp, rough: 0.25 })
          // Slab edge standing out a little, and a railing of thin bars.
          face.block(s0 - 0.12, s1 + 0.12, level(k) - 0.1, y0, 0, 0.12, TRIM)
          face.block(s0, s1, y0 + 0.95, y0 + 1.01, -0.08, -0.02, DARK, false)
          face.front(s0, s1, y0 + 0.08, y0 + 0.13, -0.05, DARK)
          const bars = lite ? 4 : fine ? 13 : 7
          for (let i = 1; i < bars; i++) {
            const s = s0 + ((s1 - s0) * i) / bars
            face.front(s - 0.015, s + 0.015, y0 + 0.1, y0 + 0.95, -0.05, DARK)
          }
        } else {
          face.front(s0, s1, y0, y1, plain ? 0.04 : -depth, glass, { lamp, rough: 0.25 })
          if (fine) {
            const [a, m] = [-depth + 0.04, (s0 + s1) / 2]
            for (const [l, r] of bay.kind === 'window' ? [[s0, s0 + 0.06], [m - 0.03, m + 0.03], [s1 - 0.06, s1]] : [[s0, s0 + 0.05], [s1 - 0.05, s1]])
              face.front(l!, r!, y0, y1, a, FRAME)
            face.front(s0, s1, y1 - 0.06, y1, a, FRAME)
            face.front(s0, s1, y0, y0 + 0.06, a, FRAME)
          }
          // Sloping sunshade, as on our own building.
          const [e0, e1, out] = [s0 - 0.16, s1 + 0.16, 0.6]
          const lip = y1 - 0.02
          const back = y1 + 0.3
          p.quad(face.at(e0, lip + 0.12, out), face.at(e1, lip + 0.12, out), face.at(e1, back), face.at(e0, back), TRIM)
          face.front(e0, e1, lip, lip + 0.12, out, TRIM)
          face.level(e0, e1, lip, 0, out, TRIM, true, { low: 0.62, high: 0.62 })
          if (fine) {
            p.quad(face.at(e0, lip), face.at(e0, lip, out), face.at(e0, lip + 0.12, out), face.at(e0, back), TRIM)
            p.quad(face.at(e1, lip, out), face.at(e1, lip), face.at(e1, back), face.at(e1, lip + 0.12, out), TRIM)
          }
        }
      }
      if (!plain) face.front(s0, s1, y, top, 0, wall)
    })

    // Slab lines, a parapet with coping, and a few drain pipes.
    for (let k = 1; k <= b.floors + 1; k++) {
      const y = level(k)
      const pieces = edges.length > 2 && f.bays.some((x) => x.kind === 'balcony') && k <= b.floors ? spans(f.from, f.to, f.bays.filter((x) => x.kind === 'balcony').map((x) => [x.from - 0.12, x.to + 0.12])) : [[f.from, f.to] as const]
      for (const [s0, s1] of pieces) {
        face.front(s0, s1, y - 0.12, y + 0.06, 0.05, TRIM)
        face.level(s0, s1, y + 0.06, 0, 0.05, TRIM)
        if (fine) face.level(s0, s1, y - 0.12, 0, 0.05, TRIM, true, { low: 0.7, high: 0.7 })
      }
    }
    face.block(f.from, f.to, top, top + 0.1, -0.22, 0.06, TRIM)
    face.front(f.from, f.to, top - 1, top, -0.18, wall)
    p.quad(face.at(f.to, top - 1, -0.18), face.at(f.from, top - 1, -0.18), face.at(f.from, top, -0.18), face.at(f.to, top, -0.18), wall, { low: 0.75, high: 0.9 })
    if (!lite)
      f.bays.forEach((bay, i) => {
        const next = f.bays[i + 1]
        if (!next || (bay.kind === 'small') === (next.kind === 'small')) return
        const s = (bay.to + next.from) / 2
        p.tube(face.at(s, 0.3, 0.1), face.at(s, roof - 0.2, 0.1), 0.06, 0.06, 5, BAND)
      })
  })

  b.parts.forEach((part, i) => {
    const c = world(part.x, part.z)
    const flat = (y: number, down: boolean, colour: string, shade: number) => {
      const [a, d] = [part.w / 2, part.d / 2]
      const at = (x: number, z: number): [number, number, number] => {
        const q = world(part.x + x, part.z + z)
        return [q.x, y, q.z]
      }
      const ring = [at(-a, d), at(a, d), at(a, -d), at(-a, -d)] as const
      if (down) p.quad(ring[3], ring[2], ring[1], ring[0], colour, { low: shade, high: shade })
      else p.quad(...ring, colour, { low: shade, high: shade })
    }
    flat(roof + 0.02 - i * 0.05, false, '#aeb0b0', 0.95)
    if (b.shops) return
    // Open ground floor on columns, with a solid core at the back of the shade.
    flat(GROUND_H - 0.45 + i * 0.02, true, wall, 0.6)
    p.box(c.x, 0, c.z, part.w * 0.45, GROUND_H - 0.45, part.d * 0.42, DARK, b.turn, { low: 0.75, high: 0.5, open: true })
    const [nx, nz] = [Math.max(1, Math.round(part.w / 4.2)), Math.max(1, Math.round(part.d / 4.6))]
    for (let k = 0; k <= nx; k++)
      for (let j = 0; j <= nz; j++) {
        if (k > 0 && k < nx && j > 0 && j < nz) continue
        const q = world(part.x + (k / nx - 0.5) * (part.w - 0.7), part.z + (j / nz - 0.5) * (part.d - 0.7))
        p.box(q.x, 0, q.z, 0.5, GROUND_H - 0.45, 0.65, wall, b.turn, { low: 0.72, high: 0.7, open: true })
      }
  })

  // Stair and lift room, and plain water tanks.
  const room = (x: number, z: number, w: number, h: number, d: number) => {
    const c = world(x, z)
    p.box(c.x, roof - 0.2, c.z, w, h, d, wall, b.turn)
    p.box(c.x, roof - 0.2 + h, c.z, w + 0.5, 0.18, d + 0.5, TRIM, b.turn, { under: true })
    const door = world(x, z + d / 2 + 0.04)
    p.box(door.x, roof, door.z, 0.95, 2.05, 0.06, DARK, b.turn)
  }
  const main = b.parts[Math.min(1, b.parts.length - 1)]!
  const middle = b.parts.at(-1)!
  room(middle.x, middle.z, 5, 3, 4)
  if (b.floors > 5) room(main.x + 0.5, main.z - main.d * 0.28, 3.4, 2.6, 3)
  for (const part of b.parts.slice(0, 3))
    for (const s of [-1, 1]) {
      const c = world(part.x + s * 1.1, part.z + part.d * 0.27)
      p.box(c.x, roof, c.z, 1.9, 0.35, 1.9, BAND, b.turn)
      p.tube([c.x, roof + 0.35, c.z], [c.x, roof + 1.75, c.z], 0.78, 0.78, lite ? 6 : 10, '#8f9396')
      p.tube([c.x, roof + 1.75, c.z], [c.x, roof + 2.05, c.z], 0.78, 0.25, lite ? 6 : 10, '#9a9ea1', true)
    }

  drawShops(p, shops, lite)
}

const SHUTTER = ['#a9adb0', '#9ea3a7', '#b2b5b6']
/** Shop fronts: glass or a rolled-down shutter under a blank board. */
function drawShops(p: Paint, shops: NonNullable<Block['shops']>, lite: boolean) {
  shops.forEach((s, i) => {
    const face = new Face(p, s.x - (s.w + 0.5) / 2, s.z, { x: 1, z: 0 })
    const [a, b] = [0.4, s.w + 0.1]
    const deep = -0.35
    face.front(0, a, 0, 2.92, 0, WALLS[1]!, { low: 0.8 })
    face.front(b, s.w + 0.5, 0, 2.92, 0, WALLS[1]!, { low: 0.8 })
    face.cheek(a, 0, 2.3, deep, 0, true, WALLS[1]!, { low: 0.7, high: 0.6 })
    face.cheek(b, 0, 2.3, deep, 0, false, WALLS[1]!, { low: 0.7, high: 0.6 })
    face.front(a, b, 0, 0.16, 0.02, BAND)
    face.level(a, b, 0.16, deep, 0.02, BAND)
    face.front(a, b, 2.3, 2.92, 0, BAND)
    face.block(0.12, s.w + 0.38, 2.34, 2.86, 0, 0.14, FRAME)
    if (i % 3 === 1) {
      const slats = lite ? 7 : 16
      for (let k = 0; k < slats; k++) {
        const [y0, y1] = [0.16 + (2.14 * k) / slats, 0.16 + (2.14 * (k + 1)) / slats]
        p.quad(face.at(a, y0, deep), face.at(b, y0, deep), face.at(b, y1, deep + 0.05), face.at(a, y1, deep + 0.05), SHUTTER[i % 3]!, { rough: 0.55, low: 0.72 })
      }
    } else {
      face.front(a, b, 0.16, 2.3, deep, '#3c474e', { lamp: '#e8b877', rough: 0.15 })
      for (const t of [0, 1 / 3, 2 / 3, 1]) {
        const m = a + 0.04 + (b - a - 0.08) * t
        face.front(m - 0.04, m + 0.04, 0.16, 2.3, deep + 0.05, FRAME)
      }
      face.front(a, b, 1.9, 1.97, deep + 0.05, FRAME)
      face.front(a, b, 0.16, 0.42, deep + 0.05, BAND)
    }
    // Step and sunshade.
    face.block(0, s.w + 0.5, 0, 0.14, 0, 1.1, TRIM, false)
    face.block(0, s.w + 0.5, 2.98, 3.08, 0, 1.4, TRIM)
  })
}

export function drawBlocks(p: Paint, lite: boolean) {
  for (const b of BLOCKS) drawBlock(p, b, lite)
}

export function blocksGeometry(lite: boolean) {
  const p = new Paint()
  drawBlocks(p, lite)
  return p.build()
}
