/** Small helpers for shapes on the ground, shared by the site and the neighbourhood. World metres. */
export interface Point {
  x: number
  z: number
}
export interface Volume {
  cx: number
  cz: number
  w: number
  d: number
  /** Clockwise on the plan, radians. */
  turn: number
}

export function corners(v: Volume): Point[] {
  const [cos, sin] = [Math.cos(v.turn), Math.sin(v.turn)]
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => {
    const [x, z] = [(a! * v.w) / 2, (b! * v.d) / 2]
    return { x: v.cx + x * cos - z * sin, z: v.cz + x * sin + z * cos }
  })
}

export function insidePolygon(p: Point, polygon: Point[]): boolean {
  let inside = false
  polygon.forEach((a, i) => {
    const b = polygon[(i + 1) % polygon.length]!
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) inside = !inside
  })
  return inside
}

/** Random numbers that are the same on every visit. */
export function seeded(seed: number) {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}
