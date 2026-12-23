/** Which tree stands where: detailed ones near the block, cheap ones in the distance, and the planted verge. */
import * as THREE from 'three'
import { seeded, type Point } from './plane'
import { PALMS, PLOT_WALL_END, TREES, WALL_Z, WOODS } from './site'
import { BED } from './streetLayout'
import { SPECIES, plantGeometry, type Plant } from './trees'

export interface Tree extends Point {
  s: number
  kind: number
  turn: number
  /** Lightness and warmth, 0 to 1. */
  tone: number
}

const dress = (list: (Point & { s: number })[], seed: number): Tree[] => {
  const rand = seeded(seed)
  rand()
  return list.map((t) => ({ ...t, s: t.s * (0.88 + rand() * 0.3), kind: Math.floor(rand() * SPECIES.length), turn: rand() * Math.PI * 2, tone: rand() }))
}

const isNear = (p: Point) => Math.abs(p.x) < 85 && p.z > -90 && p.z < 66
export const near: Tree[] = dress(TREES.filter(isNear), 41)
// Haze hides most of what is further than this, so every other tree will do there.
const HAZY = 270
const distant: Tree[] = dress([...TREES.filter((t) => !isNear(t)), ...WOODS], 43).filter((t, i) => i % 2 === 0 || Math.hypot(t.x, t.z) < HAZY)
const some = distant.filter((_, i) => i % 4 === 0)

/** The lighter look has one in four. */
export function far(lite: boolean): Tree[] {
  return lite ? some : distant
}

/** The palms by the wall, and a few coconut palms between the houses and on the green land, as anywhere in Bengal. */
const WILD_PALMS: [x: number, z: number, h: number][] = [
  [-45, 42.5, 9], [33, 62, 10], [36, 61.4, 8.2], [83, 18, 10], [23.5, -30, 9.8], [26, -33, 8],
]
export const palms: (Point & { h: number; turn: number })[] = [...PALMS, ...WILD_PALMS.map(([x, z, h]) => ({ x, z, h }))].map((p, i) => ({ ...p, turn: i * 1.9 }))

/** Hedge, shrubs and rough growth inside the wall, as one mesh. */
export function plantingGeometry(lite: boolean): THREE.BufferGeometry {
  const rand = seeded(19)
  const spots: Plant[] = []
  // A clipped hedge against the wall, shrubs in front of it, and wild bushes along the open plot.
  for (let x = BED.x0 + 0.5; x < BED.x1 - 0.4; x += 0.95) spots.push({ x, z: WALL_Z - 0.62, size: [0.62, 1.15 + rand() * 0.12, 0.3], tone: 0.25 + rand() * 0.2 })
  for (let x = BED.x0 + 0.8; x < BED.x1 - 0.6; x += 1.1 + rand() * 1.5) {
    const r = 0.32 + rand() * 0.3
    spots.push({ x, z: BED.z0 + 0.55 + rand() * 0.45, size: [r, r * 1.5, r], tone: 0.4 + rand() * 0.6 })
  }
  // Taller growth that looks over the wall: bougainvillea and leafy bushes.
  for (const [dx, h, bloom] of [[1.9, 2.9, 0.5], [6.6, 2.7, 0], [9.6, 3.1, 0.55], [17.3, 2.8, 0], [19.6, 3.2, 0.5], [22.2, 2.7, 0], [25.4, 3, 0.45]] as const) {
    for (const [ox, k] of [[0, 1], [0.75, 0.86], [-0.7, 0.8]] as const) spots.push({ x: BED.x0 + dx + ox, z: WALL_Z - 0.95, size: [0.72, h * k, 0.5], tone: 0.3 + rand() * 0.4, bloom })
  }
  for (let x = BED.x1 + 2; x < PLOT_WALL_END - 1; x += 1.4 + rand() * 3.4) {
    const r = 0.35 + rand() * 0.45
    spots.push({ x, z: WALL_Z - 1 - rand() * 1.6, size: [r, r * 1.4, r], tone: rand() })
  }
  // Low scrub on the open plot, thicker towards its far side.
  for (let i = 0; i < 70; i++) {
    const [x, z] = [21 + rand() * 50, -26 + Math.sqrt(rand()) * 6 + rand() * rand() * 40]
    const r = 0.3 + rand() * 0.6
    if (z < WALL_Z - 1.5) spots.push({ x, z, size: [r * 1.3, r * 1.2, r * 1.2], tone: rand() })
  }
  return plantGeometry(lite ? spots.filter((s, i) => (s.size[1] > 2 ? i % 3 < 2 : i % 2 === 0)) : spots, lite)
}
