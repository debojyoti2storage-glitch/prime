/** Where things stand on the open parking level. For looks only: it is not the parking plan, which we do not have. */
import type { CarPlace } from './carShape'
import { columnBoxes, coreBoxes, type WorldBox } from './layout'

/** Top of the parking floor: a small step above the ground outside. */
export const FLOOR = 0.12
/** Edge of the raised floor, half its width and length: between the building and the drives round it. */
export const PLINTH = { x: 12.55, z: 19.5 }

export interface Bay {
  x: number
  z: number
  /** Which way a car drives in: from the left or right side, or from an end of the building. */
  from: 'left' | 'right' | 'front' | 'back'
}
/** As wide as the bays stand apart, so that neighbours share a line. */
export const BAY = { length: 4.7, width: 2.9 }

const both = [1, -1] as const
export const BAYS: Bay[] = both.flatMap((s) =>
  both.flatMap((t): Bay[] => {
    const from = s > 0 ? 'right' : 'left'
    return [
      { x: s * 9.4, z: t * 14.1, from },
      { x: s * 9.4, z: t * 16.98, from },
      { x: s * 7.85, z: t * 1.66, from },
      { x: s * 7.85, z: t * 4.6, from },
      { x: s * 1.95, z: t * 16.1, from: t > 0 ? 'back' : 'front' },
    ]
  }),
)

const INTO = { right: Math.PI, left: 0, back: -Math.PI / 2, front: Math.PI / 2 }
const [WHITE, SILVER, GREY, BLACK, BLUE, RED] = ['#e6e6e2', '#aeb2b5', '#5d6266', '#232528', '#2c4260', '#7a2424']
/** Bay number, body, colour, and whether it was backed in. */
const PARKED: [number, CarPlace['kind'], string, boolean][] = [
  [0, 0, WHITE, false], [1, 2, GREY, true], [2, 1, SILVER, false], [4, 0, RED, true], [6, 1, WHITE, true], [8, 2, WHITE, false],
  [11, 1, BLUE, false], [13, 0, SILVER, false], [12, 2, BLACK, true], [16, 0, GREY, false], [18, 1, WHITE, true], [19, 0, WHITE, true],
]
export const PARKED_CARS: CarPlace[] = PARKED.map(([i, kind, colour, backed], n) => {
  const b = BAYS[i]!
  // Nobody parks quite straight.
  return { x: b.x, y: FLOOR, z: b.z + Math.sin(n * 2.3) * 0.07, turn: INTO[b.from] + (backed ? Math.PI : 0) + Math.sin(n * 5.1) * 0.022, colour, kind }
})

export const BIKES: { x: number; z: number; turn: number; colour: string }[] = [
  { x: -2.6, z: 5.3, turn: 0.12, colour: '#7d2222' },
  { x: -2.65, z: 6.5, turn: 0.05, colour: '#25282c' },
  { x: 2.7, z: 6.1, turn: 3.05, colour: '#2b3f5c' },
]

/** Stilts once each: the middle ones belong to two flats on the drawing. */
export const STILTS: WorldBox[] = columnBoxes.filter((c, i) => columnBoxes.findIndex((o) => Math.hypot(o.cx - c.cx, o.cz - c.cz) < 0.05) === i)

/** Walls that reach the ground: round the lifts and the stairs. */
export const LIFTS: WorldBox = coreBoxes.filter((c) => c.roof && c.box.cx < 0 && c.box.cz > 0)[0]!.box
export const STAIRS: WorldBox = coreBoxes.filter((c) => c.roof && c.box.cx > 0 && c.box.cz > 0)[0]!.box

/** Light fittings under the ceiling, and whether each one runs along z. */
export const FITTINGS: { x: number; z: number; alongZ: boolean }[] = both.flatMap((t) => [
  ...both.flatMap((s) => [
    { x: s * 8.7, z: t * 15.55, alongZ: false },
    { x: s * 3.4, z: t * 15.3, alongZ: true },
    { x: s * 7.6, z: t * 3.15, alongZ: false },
  ]),
  { x: 0, z: t * 5, alongZ: true },
  { x: 0, z: t * 10.3, alongZ: true },
  { x: LIFTS.cx, z: t * 11.1, alongZ: false },
])
