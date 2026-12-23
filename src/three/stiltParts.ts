/** Builds the open parking level: floor, stilts, beams, ceiling, the walls round lifts and stairs, services. */
import * as THREE from 'three'
import { addBike } from './carShape'
import { GROUND_H, SLAB, slabParts } from './layout'
import { Kit, type Finish, type Light, type V3 } from './roofKit'
import { addRing, covers, distanceTo, outlines, pieces } from './roofOutline'
import { BAY, BAYS, BIKES, FITTINGS, FLOOR, LIFTS, PLINTH, STAIRS, STILTS } from './stiltLayout'

/** Underside of the first floor's slab, and of the beams below it. */
export const CEILING = GROUND_H - SLAB
const BEAM = CEILING - 0.4
const LAMP_Y = CEILING - 0.14

const EDGE = outlines(slabParts)

/** Less sky the further in from the edge; lamplight from the nearest fittings. */
export const underBuilding: Light = (x, y, z, ny) => {
  const inside = covers(slabParts, x, z)
  const deep = inside ? distanceTo(EDGE, x, z) : 0
  const ceiling = ny < -0.5 ? 0.8 : 1
  const sky = inside ? (0.34 + 0.6 * Math.exp(-deep / 3)) * ceiling : 1
  let lamp = 0
  for (const f of FITTINGS) {
    const far = (x - f.x) ** 2 + (z - f.z) ** 2
    if (far > 80) continue
    const down = Math.max(0.05, LAMP_Y - y)
    if (ny < -0.5) lamp += 0.6 / (1 + 0.8 * far)
    else {
      const d2 = far + down * down
      const facing = ny > 0.5 ? down / Math.sqrt(d2) : 0.6
      lamp += (2.7 * facing) / (1 + 1.1 * d2)
    }
  }
  return [sky, Math.min(1.1, lamp) + 0.05]
}

const WALL: Finish = { colour: '#dedad2', rough: 0.9 }
const DADO: Finish = { colour: '#8b8580', rough: 0.55 }
const VIOLET: Finish = { colour: '#4a3b86', rough: 0.6 }
const BEAMS: Finish = { colour: '#d6d3cc', rough: 0.92 }
const YELLOW: Finish = { colour: '#d9a51f', rough: 0.55 }
const BLACK: Finish = { colour: '#232323', rough: 0.6 }
const STEEL: Finish = { colour: '#b9bcbf', rough: 0.28, metal: 0.9 }
const DARK: Finish = { colour: '#3a3d40', rough: 0.5, metal: 0.3 }
const PVC: Finish = { colour: '#a9acad', rough: 0.45 }

/** The parking floor itself, its paved drip edge and the ramps: receives shadows, casts none. */
export function buildFloor(lite: boolean): THREE.BufferGeometry {
  const kit = new Kit(underBuilding)
  const step = lite ? 1.9 : 0.8
  const [x, z] = [PLINTH.x - 0.55, PLINTH.z - 0.42]
  const concrete: Finish = { colour: '#ffffff', rough: 0.72 }
  const paved: Finish = { colour: '#d8d4ca', rough: 1.6 }
  const n = (length: number) => Math.ceil(length / step)
  kit.quad([-x, FLOOR, z], [x, FLOOR, z], [x, FLOOR, -z], [-x, FLOOR, -z], concrete, n(x * 2), n(z * 2))
  const { x: X, z: Z } = PLINTH
  // Drip edge all round, a finger's breadth lower than the floor, and the face of the step.
  const y = FLOOR - 0.02
  kit.quad([-X, y, Z], [X, y, Z], [X, y, z], [-X, y, z], paved, n(X * 2)).quad([-X, y, -z], [X, y, -z], [X, y, -Z], [-X, y, -Z], paved, n(X * 2))
  kit.quad([-X, y, z], [-x, y, z], [-x, y, -z], [-X, y, -z], paved, 1, n(z * 2)).quad([x, y, z], [X, y, z], [X, y, -z], [x, y, -z], paved, 1, n(z * 2))
  kit.box(-X, X, -0.05, y, -Z, Z, { colour: '#b9b4a8', rough: 1.6 }, { skip: 'yY' })
  // Ramps where cars drive in.
  const slope: Finish = { colour: '#c2beb4', rough: 1.4 }
  for (const s of [1, -1])
    for (const [z0, z1] of [[12.75, 18.4], [0.3, 6], [-6, -0.3], [-18.4, -12.75]] as const) {
      const [a, b]: [V3, V3] = [[s * X, y + 0.004, s > 0 ? z1 : z0], [s * X, y + 0.004, s > 0 ? z0 : z1]]
      const low = (p: V3): V3 => [s * (X + 0.62), 0.015, p[2]]
      kit.quad(low(a), low(b), b, a, slope)
    }
  return kit.build()
}

export function buildStilt(lite: boolean): THREE.BufferGeometry {
  const kit = new Kit(underBuilding)
  const step = lite ? 2.9 : 1.3

  // Ceiling, and beams along the edge and between the stilts.
  for (const [x0, x1, z0, z1] of pieces(slabParts)) {
    const y = CEILING - 0.015
    kit.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], '#d9d6cf', Math.ceil((x1 - x0) / step), Math.ceil((z1 - z0) / step))
  }
  for (const loop of EDGE) addRing(kit, loop, 0.06, 0.34, BEAM, CEILING, BEAMS, { step, skip: 'Y' })
  const beam = (x0: number, x1: number, z0: number, z1: number, up: number) => kit.box(x0, x1, BEAM + up, CEILING, z0, z1, BEAMS, { step, skip: 'Y' })
  for (const t of [1, -1]) {
    const across = (x: number, a: number, b: number, up = 0.04) => beam(x - 0.125, x + 0.125, Math.min(a * t, b * t), Math.max(a * t, b * t), up)
    for (const x of [-8.8, -4.2, 0, 4.2, 8.8]) across(x, 12.4, 18.75)
    for (const s of [1, -1]) {
      across(s * 4.42, 0, 6.3)
      across(s * 1.2, 1.7, 8.4)
      beam(Math.min(s * 1.3, s * 4.4), Math.max(s * 1.3, s * 4.4), t * 6 - 0.125, t * 6 + 0.125, 0.07)
    }
    if (t > 0) for (const s of [1, -1]) beam(Math.min(s * 4.5, s * 10.2), Math.max(s * 4.5, s * 10.2), -0.125, 0.125, 0.07)
  }

  // Stilts: plastered, with a grey foot and warning bands on the ones cars pass.
  for (const c of STILTS) {
    const [x0, x1, z0, z1] = [c.cx - c.w / 2, c.cx + c.w / 2, c.cz - c.d / 2, c.cz + c.d / 2]
    kit.box(x0, x1, FLOOR, BEAM + 0.05, z0, z1, WALL, { step: lite ? 99 : 0.9, skip: 'yY' })
    const wrap = (y0: number, y1: number, look: Finish, proud: number) => kit.box(x0 - proud, x1 + proud, y0, y1, z0 - proud, z1 + proud, look, { skip: lite ? 'yY' : 'y' })
    wrap(FLOOR, FLOOR + 0.14, DADO, 0.022)
    const bands = lite ? 3 : 5
    for (let i = 0; i < bands; i++) wrap(0.42 + (i * 0.75) / bands, 0.42 + ((i + 1) * 0.75) / bands, i % 2 ? BLACK : YELLOW, 0.014)
  }

  // Bay lines and wheel stops.
  const line: Finish = { colour: '#e9e7dd', rough: 0.6 }
  for (const b of BAYS) {
    const alongX = b.from === 'left' || b.from === 'right'
    const [l, w] = [BAY.length / 2, BAY.width / 2]
    const y = FLOOR + 0.02
    const flat = (cx: number, cz: number, hx: number, hz: number) => kit.quad([cx - hx, y, cz + hz], [cx + hx, y, cz + hz], [cx + hx, y, cz - hz], [cx - hx, y, cz - hz], line, lite ? 1 : 3, 1)
    for (const s of [1, -1]) {
      if (alongX) flat(b.x, b.z + s * w, l, 0.05)
      else flat(b.x + s * w * 0.86, b.z, 0.05, l)
    }
    if (lite) continue
    const deep = b.from === 'right' || b.from === 'back' ? -1 : 1
    const stop = deep * (l - 0.2)
    for (const s of [1, -1]) {
      const [cx, cz] = alongX ? [b.x + stop, b.z + s * 0.62] : [b.x + s * 0.62, b.z + stop]
      const [hx, hz] = alongX ? [0.07, 0.26] : [0.26, 0.07]
      kit.box(cx - hx, cx + hx, FLOOR, FLOOR + 0.1, cz - hz, cz + hz, s > 0 ? YELLOW : BLACK, { skip: 'y' })
    }
  }

  for (const t of [1, -1]) addCore(kit, t, lite)

  // Fittings: a slim tray with a diffuser that glows.
  for (const f of FITTINGS) {
    const [hx, hz] = f.alongZ ? [0.07, 0.62] : [0.62, 0.07]
    kit.box(f.x - hx, f.x + hx, LAMP_Y + 0.05, CEILING, f.z - hz, f.z + hz, '#c9cbcc', { skip: 'Yy' })
    kit.box(f.x - hx * 0.9, f.x + hx * 0.9, LAMP_Y, LAMP_Y + 0.05, f.z - hz * 0.98, f.z + hz * 0.98, { colour: '#f7f5ee', rough: 0.4, glow: 5 }, { skip: 'Y' })
  }

  // Waste pipes hung under the ceiling, down to the ground beside a stilt.
  if (!lite)
    for (const t of [1, -1])
      for (const s of [1, -1]) {
        const [x, y] = [s * 6.4, BEAM - 0.1]
        kit.pipe([x, y, t * 12.7], [x, y - 0.06, t * 18.45], 0.06, PVC, { sides: 10 })
        kit.pipe([x, y - 0.06, t * 18.45], [x, FLOOR, t * 18.45], 0.06, PVC, { sides: 10 })
        kit.pipe([x, y, t * 12.7], [s * 4.75, y + 0.03, t * 12.7], 0.05, PVC, { sides: 8 })
        for (const z of [13.6, 15.4, 17.2]) kit.box(x - 0.075, x + 0.075, y - 0.09, y - 0.075, t * z - 0.02, t * z + 0.02, STEEL).box(x - 0.008, x + 0.008, y + 0.04, CEILING, t * z - 0.008, t * z + 0.008, STEEL)
        for (const z of [18.45]) kit.pipe([x, 1.2, t * z], [x, 1.32, t * z], 0.072, PVC, { sides: 10 })
      }

  for (const b of BIKES) addBike(kit.at(b.x, FLOOR, b.z, b.turn), b.colour, lite)
  return kit.at().build()
}

/** Walls round one lift with its lobby, and one stair. `t` is -1 at the far end of the building, where all is mirrored. */
function addCore(kit: Kit, t: number, lite: boolean) {
  const step = lite ? 99 : 1.2
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, look: string | Finish, cut = 99) =>
    kit.box(x0, x1, y0, y1, Math.min(z0 * t, z1 * t), Math.max(z0 * t, z1 * t), look, { step: cut, skip: 'y' })
  /** Wall with a grey lower part. */
  const wall = (x0: number, x1: number, z0: number, z1: number, y0 = FLOOR) => {
    box(x0, x1, y0, CEILING, z0, z1, WALL, step)
    if (y0 === FLOOR) box(x0 - 0.012, x1 + 0.012, FLOOR, 1.25, z0 - 0.012, z1 + 0.012, DADO, step)
  }
  const T = 0.15
  {
    const [x0, x1, z0, z1] = [LIFTS.cx - LIFTS.w / 2, LIFTS.cx + LIFTS.w / 2, LIFTS.cz - LIFTS.d / 2, LIFTS.cz + LIFTS.d / 2]
    const back = z0 + 1.65
    const [door0, door1] = [LIFTS.cx - 0.85, LIFTS.cx + 0.85]
    wall(x0, x1, z0, back)
    wall(x0, x0 + T, back, z1)
    wall(x1 - T, x1, back, z1)
    wall(x0, door0, z1 - T, z1)
    wall(door1, x1, z1 - T, z1)
    wall(door0, door1, z1 - T, z1, 2.3)
    // Violet surround, as in the colour scheme, with a tiled step and lobby floor.
    for (const [a, b] of [[door0 - 0.22, door0], [door1, door1 + 0.22]] as const) box(a, b, FLOOR, 2.52, z1 - 0.02, z1 + 0.07, VIOLET)
    box(door0 - 0.22, door1 + 0.22, 2.3, 2.52, z1 - 0.02, z1 + 0.07, VIOLET)
    box(x0 + T, x1 - T, FLOOR, FLOOR + 0.03, back, z1, { colour: '#cfcac0', rough: 0.25 }, step)
    // Lift door: two steel leaves in a frame, and the call panel.
    const c = LIFTS.cx - 0.3
    box(c - 0.62, c + 0.62, FLOOR, 2.38, back, back + 0.05, DARK)
    box(c - 0.5, c - 0.006, FLOOR + 0.03, 2.25, back, back + 0.07, STEEL)
    box(c + 0.006, c + 0.5, FLOOR + 0.03, 2.25, back, back + 0.07, STEEL)
    box(c + 0.78, c + 0.9, 1.05, 1.4, back, back + 0.04, STEEL)
    box(c + 0.815, c + 0.865, 1.2, 1.26, back, back + 0.05, { colour: '#ffb45a', rough: 0.4, glow: 2.5 })
  }
  {
    const [x0, x1, z0, z1] = [STAIRS.cx - STAIRS.w / 2, STAIRS.cx + STAIRS.w / 2, STAIRS.cz - STAIRS.d / 2, STAIRS.cz + STAIRS.d / 2]
    wall(x0, x1, z0, z0 + T)
    wall(x0, x1, z1 - T, z1)
    wall(x1 - T, x1, z0 + T, z1 - T)
    wall(x0, x0 + T, z0 + T, 10.9)
    wall(x0, x0 + T, 11.95, z1 - T)
    wall(x0, x0 + T, 10.9, 11.95, 2.3)
    if (!lite) for (let i = 0; i < 9; i++) box(x0 + T, x0 + T + 1.25, FLOOR, FLOOR + 0.155 * (i + 1), 10.6 - i * 0.25, 10.85 - i * 0.25, '#b7b2a8')
    // Electricity meters: a board of grey boxes with small windows, and the main switch beside it.
    const y = 0.85
    box(x0 + 0.3, x0 + 2.42, y - 0.08, y + 1.42, z1, z1 + 0.05, DARK)
    const [cols, rows] = lite ? [4, 2] : [8, 4]
    const [w, h] = [2 / cols, 1.34 / rows]
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const [a, b] = [x0 + 0.36 + i * w, y + j * h]
        box(a + 0.015, a + w - 0.015, b + 0.02, b + h - 0.02, z1 + 0.03, z1 + 0.15, { colour: '#c4c6c4', rough: 0.45 })
        if (!lite) box(a + 0.05, a + w - 0.05, b + h * 0.48, b + h * 0.8, z1 + 0.1, z1 + 0.157, { colour: '#14181a', rough: 0.08 })
      }
    if (!lite) for (const a of [0.7, 1.4, 2.0]) kit.pipe([x0 + a, y + 1.4, (z1 + 0.05) * t], [x0 + a, CEILING, (z1 + 0.05) * t], 0.025, PVC, { sides: 6 })
  }
}
