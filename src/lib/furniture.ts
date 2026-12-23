/**
 * Simple furniture, described as boxes, rounded boxes, cylinders and balls. Every piece is
 * drawn in its own frame (u across, v from back to front, y up) and scaled to
 * the rectangle it has in data/unit-types.json, so plan, 3D and collision agree.
 */
import type { Furniture } from '../data/schema'
import type { Material, Part } from './interior'

interface Piece {
  u: number
  v: number
  w: number
  d: number
  y0: number
  y1: number
  mat: Material
  shape?: Part['shape']
  radius?: number
  yaw?: number
  lean?: Part['lean']
}

const box = (u: number, v: number, w: number, d: number, y0: number, y1: number, mat: Material): Piece => ({ u, v, w, d, y0, y1, mat })
const cyl = (cu: number, cv: number, dia: number, y0: number, y1: number, mat: Material): Piece => ({
  u: cu - dia / 2, v: cv - dia / 2, w: dia, d: dia, y0, y1, mat, shape: 'cylinder',
})

/** A cushion, mattress or padded panel: a box with rounded edges. */
const soft = (u: number, v: number, w: number, d: number, y0: number, y1: number, mat: Material, radius: number): Piece => ({
  ...box(u, v, w, d, y0, y1, mat), shape: 'soft', radius: Math.min(radius, w * 0.49, d * 0.49, (y1 - y0) * 0.49),
})
/** Four round legs, set in from the corners. */
const legs = (u: number, v: number, w: number, d: number, top: number, mat: Material = 'wood', dia = 0.04, inset = 0.03): Piece[] =>
  [u + inset + dia / 2, u + w - inset - dia / 2].flatMap((x) => [v + inset + dia / 2, v + d - inset - dia / 2].map((z) => cyl(x, z, dia, 0, top, mat)))
/** Upright leaves growing from one pot, bending outwards. */
const leaves = (cu: number, cv: number, count: number, reach: number, y0: number, height: number): Piece[] =>
  Array.from({ length: count }, (_, i) => {
    const yaw = i * 2.4
    const out = reach * (0.35 + 0.65 * ((i * 0.618) % 1))
    const wide = height * 0.085
    const [u, v] = [cu + Math.sin(yaw) * reach * 0.18, cv + Math.cos(yaw) * reach * 0.18]
    return {
      ...box(u - wide / 2, v - 0.004, wide, 0.008, y0, y0 + height * (1.05 - 0.45 * (out / reach)), i % 3 ? 'leaf' : 'leafLight'),
      yaw, lean: { x: 0, z: out },
    }
  })
/** The same thing `count` times, side by side. */
const times = (count: number, make: (i: number) => Piece | Piece[]): Piece[] => Array.from({ length: count }, (_, i) => make(i)).flat()

function chair(u: number, v: number, w: number, d: number, backAtFront = false): Piece[] {
  const back = backAtFront ? v + d - 0.05 : v
  return [
    ...legs(u, v, w, d, 0.42, 'wood', 0.035),
    box(u + 0.02, v + 0.02, w - 0.04, d - 0.04, 0.4, 0.43, 'wood'),
    soft(u, v, w, d, 0.42, 0.49, 'cushion', 0.03),
    soft(u + 0.01, back, w - 0.02, 0.05, 0.6, 0.88, 'cushion', 0.024),
    ...[u + 0.05, u + w - 0.08].map((x) => box(x, back + 0.012, 0.03, 0.026, 0.43, 0.7, 'wood')),
  ]
}

const BUILDERS: Record<Furniture['kind'], (w: number, d: number) => Piece[]> = {
  bed: (w, d) => {
    const pair = w > 1.4
    const pillow = pair ? (w - 0.24) / 2 : w - 0.3
    const panels = pair ? 4 : 3
    return [
      ...legs(0, 0.05, w, d - 0.08, 0.12, 'wood', 0.06, 0.05),
      box(0, 0.05, w, d - 0.07, 0.1, 0.27, 'wood'),
      box(0, 0, w, 0.035, 0, 1.06, 'wood'),
      ...times(panels, (i) => soft((i * w) / panels + 0.004, 0.03, w / panels - 0.008, 0.07, 0.3, 1.04, 'sofaLight', 0.03)),
      soft(0.03, 0.1, w - 0.06, d - 0.14, 0.26, 0.48, 'linen', 0.05),
      // Duvet, turned back below the pillows, and a throw across the foot.
      soft(0, 0.66, w, d - 0.67, 0.24, 0.545, 'bedspread', 0.055),
      soft(0.005, 0.6, w - 0.01, 0.24, 0.44, 0.565, 'linen', 0.04),
      soft(-0.004, d - 0.62, w + 0.008, 0.4, 0.27, 0.557, 'throw', 0.05),
      ...(pair ? [0.09, 0.15 + pillow] : [0.15]).flatMap((u) => [
        soft(u, 0.13, pillow, 0.36, 0.47, 0.63, 'linen', 0.07),
      ]),
      ...(pair ? [soft(w / 2 - 0.24, 0.34, 0.48, 0.17, 0.5, 0.74, 'accent', 0.07)] : []),
    ]
  },
  bedside: (w, d) => [
    ...legs(0, 0, w, d, 0.14, 'wood', 0.03),
    box(0, 0, w, d, 0.14, 0.46, 'wood'),
    ...[0.16, 0.31].map((y) => box(0.015, d, w - 0.03, 0.012, y, y + 0.135, 'cupboard')),
    ...[0.22, 0.37].map((y) => box(w / 2 - 0.05, d + 0.01, 0.1, 0.012, y, y + 0.012, 'metal')),
    cyl(w / 2, d / 2, 0.13, 0.46, 0.475, 'metal'),
    cyl(w / 2, d / 2, 0.022, 0.475, 0.66, 'metal'),
    cyl(w / 2, d / 2, 0.22, 0.64, 0.84, 'glow'),
  ],
  wardrobe: (w, d) => {
    const doors = Math.max(2, Math.round(w / 0.5))
    const dw = w / doors
    return [
      box(0, 0, w, d - 0.03, 0.06, 2.1, 'wood'),
      box(0.02, 0, w - 0.04, d - 0.07, 0, 0.06, 'black'),
      ...times(doors, (i) => box(i * dw + 0.004, d - 0.03, dw - 0.008, 0.022, 0.08, 2.08, 'cupboard')),
      ...times(doors, (i) => box(i * dw + (i % 2 ? 0.035 : dw - 0.05), d - 0.008, 0.015, 0.024, 0.9, 1.3, 'metal')),
    ]
  },
  desk: (w, d) => {
    const u = w * 0.3
    return [
      box(0, 0, w, d, 0.72, 0.75, 'wood'),
      ...legs(0, 0, w * 0.6, d, 0.72, 'wood', 0.04).slice(0, 2),
      box(w - 0.38, 0.02, 0.36, d - 0.05, 0.1, 0.72, 'cupboard'),
      ...[0.12, 0.32, 0.52].map((y) => box(w - 0.372, d - 0.03, 0.344, 0.014, y, y + 0.185, 'cupboard')),
      ...[0.21, 0.41, 0.61].map((y) => box(w - 0.26, d - 0.018, 0.12, 0.014, y, y + 0.012, 'metal')),
      soft(u - 0.03, 0.16, 0.36, 0.24, 0.75, 0.768, 'metal', 0.008),
      box(u - 0.01, 0.18, 0.32, 0.12, 0.768, 0.77, 'black'),
      soft(u - 0.03, 0.14, 0.36, 0.014, 0.76, 0.99, 'metal', 0.006),
      box(u - 0.02, 0.153, 0.34, 0.003, 0.772, 0.98, 'black'),
      ...times(4, (i) => box(w - 0.28 + i * 0.035, 0.05, 0.03, 0.17, 0.75, 0.94 + (i % 3) * 0.02, i % 2 ? 'accent' : 'bedspread')),
    ]
  },
  chair: (w, d) => chair(0, 0, w, d),
  sofa: (w, d) => {
    const arm = 0.16
    const seats = Math.max(2, Math.round((w - arm * 2) / 0.72))
    const sw = (w - arm * 2) / seats
    return [
      ...legs(0, 0, w, d, 0.12, 'wood', 0.045, 0.05),
      soft(0.02, 0.01, w - 0.04, d - 0.05, 0.11, 0.3, 'sofa', 0.03),
      soft(0.05, 0, w - 0.1, 0.2, 0.2, 0.76, 'sofa', 0.06),
      ...[0, w - arm].map((u) => soft(u, 0, arm, d - 0.01, 0.11, 0.6, 'sofa', 0.055)),
      ...times(seats, (i) => soft(arm + i * sw + 0.004, 0.17, sw - 0.008, d - 0.17, 0.28, 0.46, 'sofaLight', 0.05)),
      ...times(seats, (i) => soft(arm + i * sw + 0.012, 0.15, sw - 0.024, 0.19, 0.42, 0.82, 'sofaLight', 0.075)),
      soft(arm + 0.05, 0.3, 0.42, 0.15, 0.45, 0.8, 'accent', 0.07),
      soft(w - arm - 0.45, 0.31, 0.4, 0.14, 0.45, 0.78, 'cushion', 0.065),
    ]
  },
  'coffee-table': (w, d) => [
    ...legs(0, 0, w, d, 0.36, 'wood', 0.045, 0.02),
    soft(0, 0, w, d, 0.36, 0.4, 'wood', 0.018),
    box(0.06, 0.05, w - 0.12, d - 0.1, 0.13, 0.15, 'wood'),
    box(w * 0.56, d * 0.22, 0.24, 0.18, 0.4, 0.42, 'bedspread'),
    box(w * 0.57, d * 0.25, 0.21, 0.15, 0.42, 0.436, 'accent'),
    cyl(w * 0.3, d / 2, 0.13, 0.4, 0.5, 'pot'),
    ...leaves(w * 0.3, d / 2, 11, 0.1, 0.49, 0.2),
  ],
  'tv-unit': (w, d) => {
    const tv = Math.min(w * 0.86, 1.25)
    return [
      ...legs(0, 0, w, d, 0.14, 'wood', 0.035, 0.05),
      box(0, 0, w, d, 0.14, 0.46, 'wood'),
      ...times(3, (i) => box((i * w) / 3 + 0.008, d, w / 3 - 0.016, 0.012, 0.16, 0.44, 'cupboard')),
      box(w / 2 - 0.16, d * 0.3, 0.32, 0.16, 0.46, 0.475, 'black'),
      box(w / 2 - 0.03, d * 0.4, 0.06, 0.04, 0.475, 0.56, 'black'),
      box((w - tv) / 2, d * 0.4, tv, 0.035, 0.54, 0.54 + tv * 0.565, 'black'),
      cyl(0.12, d / 2, 0.1, 0.46, 0.62, 'pot'),
      ...leaves(0.12, d / 2, 11, 0.09, 0.61, 0.26),
    ]
  },
  dining: (w, d) => {
    const cw = 0.42
    const seats = [w / 2 - 0.12 - cw, w / 2 + 0.12]
    return [
      soft(0.1, 0.29, w - 0.2, d - 0.58, 0.72, 0.76, 'wood', 0.018),
      ...legs(0.1, 0.29, w - 0.2, d - 0.58, 0.72, 'wood', 0.06, 0.05),
      ...seats.flatMap((u) => [...chair(u, 0, cw, 0.45), ...chair(u, d - 0.45, cw, 0.45, true)]),
      ...seats.flatMap((u) => [0.42, d - 0.42].flatMap((v) => [cyl(u + cw / 2, v, 0.22, 0.76, 0.772, 'ceramic'), cyl(u + cw / 2, v, 0.15, 0.772, 0.775, 'tray')])),
      cyl(w / 2, d / 2, 0.12, 0.76, 0.9, 'pot'),
      ...leaves(w / 2, d / 2, 13, 0.13, 0.89, 0.24),
    ]
  },
  rug: (w, d) => [
    box(0, 0, w, d, 0.012, 0.022, 'rug'),
    box(0.1, 0.1, w - 0.2, d - 0.2, 0.022, 0.025, 'rugLight'),
    box(0.16, 0.16, w - 0.32, d - 0.32, 0.025, 0.026, 'rug'),
    box(0.19, 0.19, w - 0.38, d - 0.38, 0.026, 0.027, 'rugLight'),
  ],
  counter: (w, d) => {
    const doors = Math.max(1, Math.round(w / 0.45))
    const dw = w / doors
    const sink = w > 1.5
    const s = w * 0.3
    return [
      box(0, 0, w, d - 0.06, 0.1, 0.82, 'black'),
      box(0, 0, w, d - 0.1, 0, 0.1, 'black'),
      ...times(doors, (i) => box(i * dw + 0.004, d - 0.06, dw - 0.008, 0.022, 0.11, 0.79, i % 3 === 1 ? 'kitchenAccent' : 'cupboard')),
      ...times(doors, (i) => box(i * dw + dw / 2 - 0.09, d - 0.04, 0.18, 0.018, 0.72, 0.735, 'metal')),
      soft(0, 0, w, d, 0.82, 0.86, 'granite', 0.01),
      ...(sink
        ? [
            box(s, 0.12, 0.5, 0.36, 0.86, 0.866, 'steel'),
            box(s + 0.03, 0.15, 0.44, 0.3, 0.866, 0.868, 'black'),
            cyl(s + 0.25, 0.07, 0.03, 0.86, 1.1, 'steel'),
            box(s + 0.24, 0.06, 0.02, 0.19, 1.085, 1.105, 'steel'),
            cyl(s + 0.25, 0.24, 0.024, 1.05, 1.1, 'steel'),
          ]
        : [
            soft(w / 2 - 0.3, 0.1, 0.6, 0.4, 0.86, 0.875, 'black', 0.006),
            ...[-0.14, 0.14].flatMap((x) => [cyl(w / 2 + x, 0.3, 0.17, 0.875, 0.888, 'metal'), cyl(w / 2 + x, 0.3, 0.09, 0.888, 0.898, 'black')]),
            ...[-0.05, 0.05].map((x) => cyl(w / 2 + x, 0.46, 0.035, 0.875, 0.9, 'steel')),
            box(0, 0, w, 0.32, 1.5, 2.1, 'cupboard'),
            box(w / 2 - 0.004, 0.32, 0.008, 0.002, 1.5, 2.1, 'black'),
          ]),
    ]
  },
  fridge: (w, d) => [
    soft(0, 0, w, d - 0.05, 0.03, 1.72, 'metal', 0.02),
    soft(0, d - 0.06, w, 0.05, 0.05, 1.1, 'steel', 0.015),
    soft(0, d - 0.06, w, 0.05, 1.115, 1.71, 'steel', 0.015),
    box(0.05, d - 0.012, 0.022, 0.024, 0.68, 1.04, 'black'),
    box(0.05, d - 0.012, 0.022, 0.024, 1.17, 1.45, 'black'),
  ],
  wc: (w, d) => [
    soft(0.01, 0, w - 0.02, 0.17, 0.38, 0.78, 'ceramic', 0.035),
    soft(0, 0, w, 0.18, 0.77, 0.81, 'ceramic', 0.015),
    cyl(w / 2, 0.085, 0.05, 0.81, 0.818, 'steel'),
    { ...cyl(w / 2, 0, w * 0.66, 0, 0.3, 'ceramic'), v: 0.1, d: d - 0.24 },
    { ...cyl(w / 2, 0, w * 0.92, 0.38, 0.4, 'ceramic'), v: 0.15, d: d - 0.15 },
    { ...cyl(w / 2, 0, w * 0.88, 0.405, 0.425, 'ceramic'), v: 0.155, d: d - 0.16 },
  ],
  basin: (w, d) => [
    cyl(w / 2, d * 0.4, 0.17, 0, 0.72, 'ceramic'),
    soft(0, 0, w, d, 0.7, 0.84, 'ceramic', 0.05),
    { ...cyl(w / 2, d * 0.55, w * 0.7, 0.84, 0.842, 'steel'), d: d * 0.6, v: d * 0.25 },
    cyl(w / 2, 0.055, 0.03, 0.84, 0.97, 'steel'),
    box(w / 2 - 0.01, 0.05, 0.02, 0.13, 0.95, 0.968, 'steel'),
    box(-0.01, 0, w + 0.02, 0.012, 1.14, 1.81, 'metal'),
    box(0, 0.012, w, 0.012, 1.15, 1.8, 'mirror'),
  ],
  shower: (w, d) => [
    box(0, 0, w, d, 0.012, 0.02, 'tray'),
    cyl(w / 2, d * 0.5, 0.12, 0.02, 0.023, 'metal'),
    cyl(w * 0.72 + 0.012, 0.028, 0.025, 0.9, 2.05, 'steel'),
    box(w * 0.72, 0.015, 0.025, 0.3, 2.03, 2.05, 'steel'),
    cyl(w * 0.72 + 0.012, 0.3, 0.2, 2.005, 2.03, 'steel'),
    box(w * 0.72 - 0.07, 0.01, 0.16, 0.05, 1.05, 1.1, 'steel'),
  ],
  plant: (w) => [
    cyl(w / 2, w / 2, w * 0.74, 0, 0.32, 'pot'),
    cyl(w / 2, w / 2, w * 0.82, 0.29, 0.34, 'pot'),
    cyl(w / 2, w / 2, w * 0.66, 0.34, 0.345, 'wood'),
    ...leaves(w / 2, w / 2, 26, w * 0.62, 0.33, 0.85),
  ],
  // An abstract landscape. Hung just above eye level of a seated person, over the cut of the dollhouse.
  picture: (w, d) => {
    const [y0, y1, m] = [1.42, 1.42 + Math.min(0.62, w * 0.8), 0.07]
    const [low, high] = [y0 + m, y1 - m]
    const at = (share: number) => low + (high - low) * share
    const strip = (from: number, to: number, mat: Material) => box(m, d - 0.012, w - m * 2, 0.013, at(from), at(to), mat)
    return [
      box(0, 0, w, d - 0.01, y0, y1, 'frame'),
      box(0.018, d - 0.012, w - 0.036, 0.006, y0 + 0.018, y1 - 0.018, 'ceramic'),
      strip(0, 0.28, 'artField'),
      strip(0.28, 0.52, 'artHill'),
      strip(0.52, 1, 'artSky'),
      box(m + (w - m * 2) * 0.62, d - 0.011, (w - m * 2) * 0.13, 0.014, at(0.66), at(0.84), 'accent'),
    ]
  },
}

/** Things you walk over, or that hang on the wall, never block the way. */
export function isSolidFurniture(item: Pick<Furniture, 'kind'>): boolean {
  return item.kind !== 'rug' && item.kind !== 'shower' && item.kind !== 'picture'
}

export function furnitureParts(item: Furniture): Part[] {
  const alongX = item.faces === '+z' || item.faces === '-z'
  const width = alongX ? item.w : item.d
  const depth = alongX ? item.d : item.w
  return BUILDERS[item.kind](width, depth).map(({ u, v, w, d, y0, y1, mat, shape, radius, yaw, lean }) => {
    const back = item.faces === '-z' || item.faces === '-x' ? depth - v - d : v
    const place = alongX
      ? { x: item.x + (item.faces === '-z' ? width - u - w : u), z: item.z + back, w, d }
      : { x: item.x + back, z: item.z + (item.faces === '+x' ? width - u - w : u), w: d, d: w }
    return { ...place, y0, y1, mat, shape, radius, yaw, lean, layer: 'furniture' as const, room: item.room }
  })
}
