/** Outline of the floor slab, for walls, beams and coverings that follow the edge of the building. World metres. */
import type { WorldBox } from './layout'
import type { Finish, Kit, V3 } from './roofKit'

export type XZ = [x: number, z: number]

function grid(boxes: WorldBox[]) {
  const lines = (values: number[]) => [...new Set(values.map((v) => Math.round(v * 1e4) / 1e4))].sort((a, b) => a - b)
  const xs = lines(boxes.flatMap((b) => [b.cx - b.w / 2, b.cx + b.w / 2]))
  const zs = lines(boxes.flatMap((b) => [b.cz - b.d / 2, b.cz + b.d / 2]))
  const full = (i: number, j: number) => {
    if (i < 0 || j < 0 || i >= xs.length - 1 || j >= zs.length - 1) return false
    return covers(boxes, (xs[i]! + xs[i + 1]!) / 2, (zs[j]! + zs[j + 1]!) / 2)
  }
  return { xs, zs, full }
}

export function covers(boxes: WorldBox[], x: number, z: number, margin = 0): boolean {
  return boxes.some((b) => Math.abs(x - b.cx) <= b.w / 2 + margin && Math.abs(z - b.cz) <= b.d / 2 + margin)
}

/** The covered area without overlaps, as [x0, x1, z0, z1]. */
export function pieces(boxes: WorldBox[]): [number, number, number, number][] {
  const { xs, zs, full } = grid(boxes)
  const out: [number, number, number, number][] = []
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) if (full(i, j)) out.push([xs[i]!, xs[i + 1]!, zs[j]!, zs[j + 1]!])
  return out
}

/** Closed lines round the covered area and round each hole in it. The covered side is always on the +z side of a +x edge. */
export function outlines(boxes: WorldBox[]): XZ[][] {
  const { xs, zs, full } = grid(boxes)
  const next = new Map<string, XZ[]>()
  const edge = (a: XZ, b: XZ) => next.set(a.join(), [...(next.get(a.join()) ?? []), b])
  for (let i = 0; i < xs.length - 1; i++)
    for (let j = 0; j < zs.length - 1; j++) {
      if (!full(i, j)) continue
      const [x0, x1, z0, z1] = [xs[i]!, xs[i + 1]!, zs[j]!, zs[j + 1]!]
      if (!full(i, j - 1)) edge([x0, z0], [x1, z0])
      if (!full(i + 1, j)) edge([x1, z0], [x1, z1])
      if (!full(i, j + 1)) edge([x1, z1], [x0, z1])
      if (!full(i - 1, j)) edge([x0, z1], [x0, z0])
    }
  const loops: XZ[][] = []
  for (const [key, ends] of next)
    while (ends.length) {
      const start = key.split(',').map(Number) as XZ
      const loop: XZ[] = [start]
      let at = ends.pop()!
      while (at.join() !== key) {
        loop.push(at)
        at = next.get(at.join())!.pop()!
      }
      // Corners only.
      loops.push(
        loop.filter((p, i) => {
          const [a, b] = [loop.at(i - 1)!, loop[(i + 1) % loop.length]!]
          return (p[0] - a[0]) * (b[1] - p[1]) !== (p[1] - a[1]) * (b[0] - p[0])
        }),
      )
    }
  return loops
}

/** The same line, moved towards the covered side. */
export function inset(loop: XZ[], by: number): XZ[] {
  const inward = (a: XZ, b: XZ): XZ => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1])
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]
  }
  return loop.map((p, i) => {
    const [n, m] = [inward(loop.at(i - 1)!, p), inward(p, loop[(i + 1) % loop.length]!)]
    return [p[0] + by * (n[0] + m[0]), p[1] + by * (n[1] + m[1])]
  })
}

export function distanceTo(loops: XZ[][], x: number, z: number): number {
  let best = Infinity
  for (const loop of loops)
    for (let i = 0; i < loop.length; i++) {
      const [a, b] = [loop[i]!, loop[(i + 1) % loop.length]!]
      const [dx, dz] = [b[0] - a[0], b[1] - a[1]]
      const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)))
      best = Math.min(best, (x - a[0] - t * dx) ** 2 + (z - a[1] - t * dz) ** 2)
    }
  return Math.sqrt(best)
}

/** Wall, beam or coping all along the line, from `from` to `to` metres inside it. */
export function addRing(kit: Kit, loop: XZ[], from: number, to: number, y0: number, y1: number, look: string | Finish, { step = 99, skip = '' } = {}) {
  const [out, inn] = [inset(loop, from), inset(loop, to)]
  out.forEach((p, i) => {
    const k = (i + 1) % out.length
    const [q, r, s] = [out[k]!, inn[i]!, inn[k]!]
    const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / step))
    const m = Math.max(1, Math.ceil((y1 - y0) / step))
    const at = (a: XZ, y: number): V3 => [a[0], y, a[1]]
    if (!skip.includes('o')) kit.quad(at(q, y0), at(p, y0), at(p, y1), at(q, y1), look, n, m)
    if (!skip.includes('i')) kit.quad(at(r, y0), at(s, y0), at(s, y1), at(r, y1), look, n, m)
    if (!skip.includes('Y')) kit.quad(at(r, y1), at(s, y1), at(q, y1), at(p, y1), look, n)
    if (!skip.includes('y')) kit.quad(at(p, y0), at(q, y0), at(s, y0), at(r, y0), look, n)
  })
}
