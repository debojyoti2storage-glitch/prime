/**
 * Example furniture and fittings, described as simple shapes. Every piece is
 * drawn in its own frame (u across, v from back to front, y up) and scaled to
 * the rectangle it has in data/unit-types.json, so plan, 3D and collision agree.
 */
import type { Furniture, UnitType } from '../data/schema'
import type { Material, Part } from './interior'

type Kind = Furniture['kind']
interface Piece extends Pick<Part, 'shape' | 'radius' | 'yaw' | 'lean' | 'taper' | 'tile' | 'fine'> {
  u: number
  v: number
  w: number
  d: number
  y0: number
  y1: number
  mat: Material
}

const box = (u: number, v: number, w: number, d: number, y0: number, y1: number, mat: Material): Piece => ({ u, v, w, d, y0, y1, mat })
/** `taper` is the width of the top compared with the foot. */
const cyl = (cu: number, cv: number, dia: number, y0: number, y1: number, mat: Material, taper = 1): Piece => ({
  u: cu - dia / 2, v: cv - dia / 2, w: dia, d: dia, y0, y1, mat, shape: 'cylinder', taper,
})
const ball = (cu: number, cv: number, dia: number, y0: number, mat: Material): Piece => ({
  u: cu - dia / 2, v: cv - dia / 2, w: dia, d: dia, y0, y1: y0 + dia, mat, shape: 'ball',
})
/** A mattress or padded panel: a box with rounded edges. `back` tilts the top backwards. */
const soft = (u: number, v: number, w: number, d: number, y0: number, y1: number, mat: Material, radius: number, back = 0): Piece => ({
  ...box(u, v, w, d, y0, y1, mat), shape: 'soft', radius: Math.min(radius, w * 0.49, d * 0.49, (y1 - y0) * 0.49), lean: back ? { x: 0, z: -back } : undefined,
})
/** A loose cushion, thin at its edges. */
const pillow = (u: number, v: number, w: number, d: number, y0: number, y1: number, mat: Material, back = 0): Piece => ({
  ...box(u, v, w, d, y0, y1, mat), shape: 'pillow', lean: back ? { x: 0, z: -back } : undefined,
})
const drape = (u: number, v: number, w: number, d: number, y0: number, y1: number, mat: Material): Piece => ({ ...box(u, v, w, d, y0, y1, mat), shape: 'drape' })
const fine = (p: Piece): Piece => ({ ...p, fine: true })
/** Four round legs, set in from the corners and thinner at the foot. */
const legs = (u: number, v: number, w: number, d: number, top: number, mat: Material = 'wood', dia = 0.04, inset = 0.03): Piece[] =>
  [u + inset + dia / 2, u + w - inset - dia / 2].flatMap((x) => [v + inset + dia / 2, v + d - inset - dia / 2].map((z) => cyl(x, z, dia * 0.65, 0, top, mat, 1.5)))
/** Upright leaves growing from one pot, bending outwards. */
const leaves = (cu: number, cv: number, count: number, reach: number, y0: number, height: number): Piece[] =>
  Array.from({ length: count }, (_, i) => {
    const yaw = i * 2.4
    const out = reach * (0.25 + 0.75 * ((i * 0.618) % 1))
    const wide = height * 0.13
    const [u, v] = [cu + Math.sin(yaw) * reach * 0.1, cv + Math.cos(yaw) * reach * 0.1]
    return {
      ...box(u - wide / 2, v - 0.004, wide, 0.008, y0, y0 + height * (1.05 - 0.5 * (out / reach)), i % 3 ? 'leaf' : 'leafLight'),
      yaw, lean: { x: 0, z: out }, shape: 'blade' as const,
    }
  })
/** The same thing `count` times, side by side. */
const times = (count: number, make: (i: number) => Piece | Piece[]): Piece[] => Array.from({ length: count }, (_, i) => make(i)).flat()

function chair(u: number, v: number, w: number, d: number, backAtFront = false): Piece[] {
  const s = backAtFront ? -1 : 1
  const back = backAtFront ? v + d - 0.045 : v
  return [
    ...legs(u, v, w, d, 0.42, 'darkWood', 0.036),
    box(u + 0.02, v + 0.02, w - 0.04, d - 0.04, 0.395, 0.43, 'darkWood'),
    soft(u, v, w, d, 0.42, 0.49, 'cushion', 0.032),
    soft(u + 0.01, back, w - 0.02, 0.045, 0.56, 0.9, 'cushion', 0.022, s * 0.012),
    ...[u + 0.06, u + w - 0.09].map((x) => box(x, back + 0.01, 0.03, 0.024, 0.43, 0.62, 'darkWood')),
  ]
}

/** Thickness of slim cupboard handles. */
const HANDLE = 0.012

const BUILDERS: Record<Kind, (w: number, d: number, bare: boolean) => Piece[]> = {
  bed: (w, d) => {
    const pair = w > 1.4
    const wide = pair ? (w - 0.2) / 2 : w - 0.24
    const panels = pair ? 4 : 3
    const heads = pair ? [0.07, 0.13 + wide] : [0.12]
    return [
      ...legs(0.02, 0.05, w - 0.04, d - 0.08, 0.12, 'darkWood', 0.06, 0.05),
      soft(0.01, 0.05, w - 0.02, d - 0.07, 0.1, 0.27, 'wood', 0.02),
      soft(0, 0, w, 0.04, 0.05, 1.06, 'wood', 0.012),
      ...times(panels, (i) => soft((i * w) / panels + 0.003, 0.03, w / panels - 0.006, 0.07, 0.3, 1.045, 'sofaLight', 0.03)),
      soft(0.03, 0.09, w - 0.06, d - 0.13, 0.26, 0.48, 'linen', 0.05),
      // Duvet, turned back below the pillows, and a throw across the foot.
      drape(0, 0.68, w, d - 0.69, 0.2, 0.545, 'bedspread'),
      drape(-0.008, 0.56, w + 0.016, 0.32, 0.3, 0.561, 'linen'),
      drape(-0.012, d - 0.6, w + 0.024, 0.38, 0.26, 0.565, 'throw'),
      ...heads.flatMap((u) => [pillow(u, 0.12, wide, 0.42, 0.45, 0.64, 'linen'), pillow(u + 0.03, 0.13, wide - 0.06, 0.2, 0.55, 0.92, 'linen', 0.06)]),
      ...(pair ? [pillow(w / 2 - 0.42, 0.31, 0.42, 0.17, 0.53, 0.89, 'bedspread', 0.05), pillow(w / 2 - 0.02, 0.33, 0.4, 0.16, 0.53, 0.86, 'accent', 0.05)] : [pillow(w / 2 - 0.2, 0.31, 0.4, 0.16, 0.53, 0.86, 'accent', 0.05)]),
    ]
  },
  bedside: (w, d) => [
    ...legs(0, 0, w, d, 0.14, 'darkWood', 0.032),
    soft(0, 0, w, d, 0.14, 0.46, 'wood', 0.01),
    ...[0.16, 0.31].map((y) => box(0.015, d, w - 0.03, 0.012, y, y + 0.135, 'cupboard')),
    ...[0.225, 0.375].map((y) => box(w / 2 - 0.05, d + 0.01, 0.1, HANDLE, y, y + 0.01, 'metal')),
    cyl(w / 2, d / 2, 0.14, 0.46, 0.474, 'metal'),
    cyl(w / 2, d / 2, 0.09, 0.474, 0.62, 'pot', 0.35),
    cyl(w / 2, d / 2, 0.25, 0.63, 0.83, 'glow', 0.72),
    fine(box(0.03, d - 0.17, 0.12, 0.15, 0.46, 0.48, 'book')),
  ],
  wardrobe: (w, d) => {
    const doors = Math.max(2, Math.round(w / 0.5))
    const dw = w / doors
    return [
      box(0, 0, w, d - 0.03, 0.06, 2.1, 'wood'),
      box(0.02, 0, w - 0.04, d - 0.07, 0, 0.06, 'black'),
      box(0.005, d - 0.032, w - 0.01, 0.004, 0.065, 2.095, 'black'),
      ...times(doors, (i) => box(i * dw + 0.004, d - 0.028, dw - 0.008, 0.02, 0.07, 1.62, 'cupboard')),
      ...times(doors, (i) => box(i * dw + 0.004, d - 0.028, dw - 0.008, 0.02, 1.626, 2.09, 'cupboard')),
      ...times(doors, (i) => box(i * dw + (i % 2 ? 0.035 : dw - 0.047), d - 0.008, HANDLE, 0.022, 0.8, 1.2, 'metal')),
      ...times(doors, (i) => fine(box(i * dw + (i % 2 ? 0.035 : dw - 0.047), d - 0.008, HANDLE, 0.022, 1.66, 1.82, 'metal'))),
    ]
  },
  desk: (w, d) => {
    const u = w * 0.3
    return [
      soft(0, 0, w, d, 0.72, 0.752, 'wood', 0.01),
      ...legs(0, 0, w * 0.6, d, 0.72, 'darkWood', 0.04).slice(0, 2),
      box(w - 0.38, 0.02, 0.36, d - 0.05, 0.1, 0.72, 'wood'),
      ...[0.115, 0.315, 0.515].map((y) => box(w - 0.374, d - 0.03, 0.348, 0.016, y, y + 0.194, 'cupboard')),
      ...[0.215, 0.415, 0.615].map((y) => box(w - 0.26, d - 0.016, 0.12, HANDLE, y, y + 0.01, 'metal')),
      soft(u - 0.03, 0.16, 0.36, 0.24, 0.752, 0.768, 'metal', 0.007),
      box(u - 0.01, 0.18, 0.32, 0.12, 0.768, 0.77, 'black'),
      soft(u - 0.03, 0.14, 0.36, 0.014, 0.76, 0.99, 'metal', 0.006, 0.05),
      { ...box(u - 0.02, 0.153, 0.34, 0.003, 0.772, 0.98, 'screen'), lean: { x: 0, z: -0.046 } },
      ...times(5, (i) => box(w - 0.3 + i * 0.034, 0.05, 0.03, 0.17, 0.752, 0.94 + ((i * 2) % 3) * 0.018, (['accent', 'book', 'bedspread', 'cushion', 'kitchenAccent'] as const)[i]!)),
      fine(cyl(w - 0.08, 0.13, 0.075, 0.752, 0.85, 'pot', 1.15)),
    ]
  },
  chair: (w, d) => chair(0, 0, w, d),
  sofa: (w, d) => {
    const arm = 0.17
    const seats = Math.max(2, Math.round((w - arm * 2) / 0.8))
    const sw = (w - arm * 2) / seats
    return [
      ...legs(0, 0, w, d, 0.12, 'darkWood', 0.05, 0.05),
      soft(0.02, 0.01, w - 0.04, d - 0.04, 0.1, 0.3, 'sofa', 0.035),
      soft(0.05, 0, w - 0.1, 0.2, 0.18, 0.76, 'sofa', 0.07),
      ...[0, w - arm].map((u) => soft(u, 0, arm, d - 0.01, 0.1, 0.6, 'sofa', 0.075)),
      ...times(seats, (i) => soft(arm + i * sw + 0.004, 0.18, sw - 0.008, d - 0.17, 0.28, 0.465, 'sofaLight', 0.06)),
      ...times(seats, (i) => soft(arm + i * sw + 0.01, 0.17, sw - 0.02, 0.2, 0.43, 0.86, 'sofaLight', 0.09, 0.07)),
      pillow(arm + 0.03, 0.3, 0.44, 0.17, 0.46, 0.86, 'accent', 0.07),
      pillow(arm + 0.3, 0.38, 0.38, 0.14, 0.46, 0.78, 'cushion', 0.06),
      pillow(w - arm - 0.46, 0.31, 0.43, 0.17, 0.46, 0.85, 'bedspread', 0.07),
      // A throw over one arm.
      drape(w - arm - 0.01, d * 0.42, arm + 0.02, 0.3, 0.26, 0.612, 'throw'),
    ]
  },
  'coffee-table': (w, d) => [
    ...legs(0, 0, w, d, 0.37, 'darkWood', 0.045, 0.03),
    soft(0, 0, w, d, 0.36, 0.4, 'wood', 0.018),
    box(0.06, 0.05, w - 0.12, d - 0.1, 0.13, 0.15, 'wood'),
    fine(box(0.1, 0.1, 0.26, 0.2, 0.15, 0.18, 'book')),
    box(w * 0.54, d * 0.2, 0.27, 0.2, 0.4, 0.42, 'book'),
    box(w * 0.555, d * 0.23, 0.23, 0.165, 0.42, 0.438, 'cushion'),
    cyl(w * 0.28, d / 2, 0.1, 0.4, 0.5, 'pot', 1.3),
    ...leaves(w * 0.28, d / 2, 13, 0.11, 0.48, 0.2),
  ],
  'tv-unit': (w, d) => {
    const tv = Math.min(w * 0.86, 1.25)
    const slats = Math.round(w / 0.06)
    return [
      // Slatted wood on the wall behind the television.
      box(0, 0, w, 0.012, 0.5, 2.05, 'darkWood'),
      ...times(slats, (i) => box((i * w) / slats + 0.008, 0.012, w / slats - 0.022, 0.018, 0.5, 2.05, 'wood')),
      soft(0, 0, w, d, 0.16, 0.48, 'wood', 0.012),
      box(0.03, 0.03, w - 0.06, d - 0.08, 0, 0.16, 'black'),
      ...times(3, (i) => box((i * w) / 3 + 0.006, d, w / 3 - 0.012, 0.014, 0.175, 0.465, 'cupboard')),
      soft((w - tv) / 2, 0.035, tv, 0.045, 0.78, 0.78 + tv * 0.57, 'black', 0.008),
      box((w - tv) / 2 + 0.012, 0.0805, tv - 0.024, 0.002, 0.795, 0.77 + tv * 0.57, 'screen'),
      soft(w / 2 - 0.4, d * 0.35, 0.8, 0.07, 0.48, 0.54, 'black', 0.02),
      cyl(0.13, d / 2, 0.09, 0.48, 0.6, 'pot', 1.35),
      ...leaves(0.13, d / 2, 13, 0.1, 0.58, 0.26),
      ...times(4, (i) => fine(box(w - 0.24 + i * 0.03, d * 0.3, 0.026, 0.15, 0.48, 0.66 + (i % 2) * 0.03, (['book', 'accent', 'cushion', 'bedspread'] as const)[i]!))),
    ]
  },
  dining: (w, d) => {
    const cw = 0.42
    const seats = [w / 2 - 0.12 - cw, w / 2 + 0.12]
    const mid = { u: w / 2, v: d / 2 }
    return [
      soft(0.1, 0.29, w - 0.2, d - 0.58, 0.722, 0.76, 'wood', 0.018),
      box(0.18, 0.36, w - 0.36, d - 0.72, 0.65, 0.722, 'darkWood'),
      ...legs(0.1, 0.29, w - 0.2, d - 0.58, 0.722, 'darkWood', 0.07, 0.05),
      ...seats.flatMap((u) => [...chair(u, 0, cw, 0.45), ...chair(u, d - 0.45, cw, 0.45, true)]),
      ...seats.flatMap((u) => [0.42, d - 0.42].flatMap((v) => [
        cyl(u + cw / 2, v, 0.24, 0.76, 0.772, 'ceramic', 1.08), cyl(u + cw / 2, v, 0.16, 0.772, 0.776, 'tray'),
        fine(cyl(u + cw / 2 + 0.16, v < d / 2 ? v + 0.08 : v - 0.08, 0.055, 0.76, 0.86, 'steel', 1.2)),
      ])),
      cyl(mid.u, mid.v, 0.2, 0.76, 0.81, 'pot', 1.35),
      ...times(5, (i) => fine(ball(mid.u + Math.cos(i * 1.26) * 0.06, mid.v + Math.sin(i * 1.26) * 0.06, 0.075, 0.795, i % 2 ? 'fruit' : 'accent'))),
    ]
  },
  rug: (w, d) => [{ ...soft(0, 0, w, d, 0.012, 0.027, 'rug', 0.007) }],
  counter: (w, d, bare) => {
    const doors = Math.max(1, Math.round(w / 0.45))
    const dw = w / doors
    const sink = w > 1.5
    const s = w * 0.3
    const top: Piece[] = [soft(0, 0, w, d, 0.825, 0.86, 'granite', 0.008)]
    const basin: Piece[] = sink
      ? [
          box(s, 0.12, 0.5, 0.4, 0.86, 0.8635, 'steel'),
          box(s + 0.025, 0.145, 0.45, 0.35, 0.8635, 0.8645, 'metal'),
          box(s + 0.045, 0.165, 0.41, 0.31, 0.8645, 0.8655, 'black'),
          cyl(s + 0.25, 0.32, 0.06, 0.8655, 0.867, 'steel'),
          cyl(s + 0.25, 0.07, 0.045, 0.86, 0.885, 'steel'),
          cyl(s + 0.25, 0.07, 0.024, 0.86, 1.12, 'steel'),
          soft(s + 0.239, 0.06, 0.022, 0.19, 1.105, 1.127, 'steel', 0.01),
          cyl(s + 0.25, 0.24, 0.022, 1.07, 1.115, 'steel'),
          fine(soft(s + 0.26, 0.062, 0.07, 0.016, 0.93, 0.945, 'steel', 0.007)),
        ]
      : []
    // As handed over: a stone top on stone uprights, open below.
    if (bare)
      return [
        ...top, ...basin,
        ...(sink ? [soft(s + 0.03, 0.15, 0.44, 0.34, 0.64, 0.83, 'steel', 0.03)] : []),
        ...times(Math.max(2, Math.round(w / 0.75) + 1), (i) => box((i * (w - 0.03)) / Math.max(1, Math.round(w / 0.75)), 0, 0.03, d - 0.05, 0, 0.825, 'granite')),
      ]
    return [
      box(0.015, 0, w - 0.03, d - 0.07, 0.1, 0.825, 'black'),
      box(0, 0, w, d - 0.1, 0, 0.1, 'black'),
      // End panels, as deep as the doors and clear of the dark body, which would show through as a dashed line.
      ...[-0.003, w - 0.001].map((u) => box(u, 0, 0.004, d - 0.039, 0.1, 0.824, 'cupboard')),
      ...times(doors, (i) => soft(i * dw + 0.002, d - 0.06, dw - 0.004, 0.022, 0.105, i % 3 === 2 ? 0.45 : 0.805, i % 3 === 1 ? 'kitchenAccent' : 'cupboard', 0.003)),
      ...times(doors, (i) => (i % 3 === 2 ? soft(i * dw + 0.002, d - 0.06, dw - 0.004, 0.022, 0.454, 0.805, 'cupboard', 0.003) : [])),
      ...times(doors, (i) => [0.765, ...(i % 3 === 2 ? [0.41] : [])].map((y) => box(i * dw + dw / 2 - 0.1, d - 0.038, 0.2, 0.018, y, y + 0.01, 'metal'))),
      ...top, ...basin,
      ...(sink
        ? [
            fine(soft(w - 0.44, 0.26, 0.36, 0.22, 0.86, 0.878, 'wood', 0.008)),
            fine(cyl(s + 0.62, 0.09, 0.06, 0.86, 1.0, 'accent', 0.8)), fine(cyl(s + 0.62, 0.09, 0.02, 1.0, 1.05, 'steel')),
            ...times(3, (i) => fine(cyl(w - 0.42 + i * 0.12, 0.12, 0.095 - i * 0.008, 0.86, 1.03 - i * 0.03, 'pot'))),
            ...times(3, (i) => fine(cyl(w - 0.42 + i * 0.12, 0.12, 0.1 - i * 0.008, 1.03 - i * 0.03, 1.05 - i * 0.03, 'wood'))),
          ]
        : [
            soft(w / 2 - 0.3, 0.1, 0.6, 0.4, 0.86, 0.872, 'screen', 0.005),
            ...[-0.15, 0.15].flatMap((x) => [cyl(w / 2 + x, 0.28, 0.13, 0.872, 0.882, 'steel', 0.8), cyl(w / 2 + x, 0.28, 0.07, 0.882, 0.892, 'black'),
              ...[0, 1.571].map((yaw) => ({ ...box(w / 2 + x - 0.095, 0.275, 0.19, 0.01, 0.892, 0.904, 'black' as const), yaw }))]),
            ...[-0.05, 0.05].map((x) => cyl(w / 2 + x, 0.455, 0.035, 0.872, 0.895, 'steel')),
            fine(cyl(w / 2 - 0.15, 0.28, 0.17, 0.904, 1.0, 'steel', 1.05)), fine(cyl(w / 2 - 0.15, 0.28, 0.185, 1.0, 1.008, 'steel')),
            // Chimney hood.
            { ...box(w / 2 - 0.3, 0.012, 0.6, 0.46, 1.52, 1.57, 'steel') },
            { ...box(w / 2 - 0.3, 0.012, 0.6, 0.46, 1.57, 1.78, 'steel'), taper: 0.42 },
            box(w / 2 - 0.125, 0.13, 0.25, 0.22, 1.78, 2.78, 'steel'),
            box(w / 2 - 0.09, 0.4715, 0.18, 0.004, 1.535, 1.555, 'screen'),
          ]),
    ]
  },
  fridge: (w, d) => [
    soft(0, 0, w, d - 0.05, 0.03, 1.72, 'metal', 0.02),
    box(0.03, 0.05, w - 0.06, d - 0.12, 0, 0.03, 'black'),
    soft(0, d - 0.055, w, 0.045, 0.05, 1.1, 'steel', 0.015),
    soft(0, d - 0.055, w, 0.045, 1.11, 1.71, 'steel', 0.015),
    soft(0.05, d - 0.012, 0.022, 0.026, 0.68, 1.04, 'metal', 0.008),
    soft(0.05, d - 0.012, 0.022, 0.026, 1.17, 1.45, 'metal', 0.008),
  ],
  wc: (w, d) => [
    soft(0.01, 0, w - 0.02, 0.17, 0.38, 0.78, 'ceramic', 0.04),
    soft(0, 0, w, 0.18, 0.77, 0.81, 'ceramic', 0.018),
    cyl(w / 2, 0.085, 0.05, 0.81, 0.818, 'steel'),
    // Pedestal, bowl, seat and lid.
    { ...cyl(w / 2, 0, w * 0.6, 0, 0.24, 'ceramic', 0.85), v: 0.12, d: d - 0.3 },
    { ...cyl(w / 2, 0, w * 0.55, 0.16, 0.39, 'ceramic', 1.66), v: 0.17, d: (d - 0.17) / 1.66 + 0.1 },
    { ...cyl(w / 2, 0, w * 0.94, 0.39, 0.405, 'ceramic'), v: 0.15, d: d - 0.15 },
    { ...cyl(w / 2, 0, w * 0.92, 0.409, 0.428, 'ceramic', 0.97), v: 0.155, d: d - 0.16 },
    fine(cyl(w - 0.02, 0.03, 0.02, 0.3, 0.55, 'steel')),
  ],
  basin: (w, d, bare) => [
    cyl(w / 2, d * 0.4, 0.2, 0, 0.72, 'ceramic', 0.7),
    soft(0, 0, w, d, 0.71, 0.84, 'ceramic', 0.055),
    { ...cyl(w / 2, d * 0.55, w * 0.76, 0.84, 0.8415, 'tray'), d: d * 0.62, v: d * 0.27 },
    { ...cyl(w / 2, d * 0.55, w * 0.62, 0.8415, 0.8425, 'metal'), d: d * 0.48, v: d * 0.34 },
    cyl(w / 2, d * 0.56, 0.035, 0.8425, 0.8445, 'steel'),
    cyl(w / 2, 0.07, 0.036, 0.84, 0.96, 'steel', 0.85),
    soft(w / 2 - 0.011, 0.06, 0.022, 0.14, 0.945, 0.965, 'steel', 0.009),
    ...(bare
      ? []
      : [
          box(-0.012, 0, w + 0.024, 0.014, 1.138, 1.832, 'darkWood'),
          box(0, 0.014, w, 0.006, 1.15, 1.82, 'mirror' as const),
          box(0, 0.012, w, 0.1, 1.06, 1.072, 'steel'),
          fine(cyl(0.08, 0.065, 0.05, 1.072, 1.19, 'accent', 0.85)),
          fine(cyl(0.16, 0.065, 0.06, 1.072, 1.15, 'ceramic')),
        ]),
  ],
  shower: (w, d, bare) => {
    const c = w * 0.72
    return [
      box(0, 0, w, d, 0.012, 0.018, 'tray'),
      cyl(w / 2, d * 0.5, 0.12, 0.018, 0.022, 'steel'),
      // Tiles stand 12 mm proud of the wall.
      cyl(c, 0.04, 0.022, 0.95, 2.02, 'steel'),
      soft(c - 0.011, 0.03, 0.022, 0.3, 2.0, 2.022, 'steel', 0.009),
      cyl(c, 0.31, 0.2, 1.975, 1.99, 'steel', 0.92),
      soft(c - 0.09, 0.014, 0.18, 0.045, 1.05, 1.1, 'steel', 0.018),
      ...[-0.11, 0.11].map((x) => cyl(c + x, 0.04, 0.045, 1.05, 1.1, 'steel')),
      fine(soft(c - 0.012, 0.03, 0.024, 0.13, 0.62, 0.644, 'steel', 0.01)),
      ...(bare
        ? []
        : [
            box(w * 0.12, 0.05, Math.min(0.5, w * 0.36), 0.016, 1.3, 1.316, 'steel'),
            { ...drape(w * 0.12 + 0.05, 0.034, Math.min(0.36, w * 0.26), 0.05, 0.82, 1.322, 'towel') },
          ]),
    ]
  },
  plant: (w) => [
    cyl(w / 2, w / 2, w * 0.6, 0, 0.32, 'pot', 1.35),
    cyl(w / 2, w / 2, w * 0.7, 0.321, 0.325, 'soil'),
    ...leaves(w / 2, w / 2, 34, w * 0.75, 0.3, 0.95),
  ],
  // Hung just above eye level of a seated person, over the cut of the dollhouse.
  picture: (w, d) => {
    const [y0, y1, m] = [1.42, 1.42 + Math.min(0.66, w * 0.8), 0.055]
    return [
      box(0, 0, w, d - 0.012, y0, y1, 'darkWood'),
      box(0.014, d - 0.012, w - 0.028, 0.004, y0 + 0.014, y1 - 0.014, 'ceramic'),
      { ...box(m, d - 0.008, w - m * 2, 0.004, y0 + m, y1 - m, 'art'), tile: Math.round(w * 10) % 3 },
    ]
  },
}

/** A cabinet on the wall above a worktop; not in the plan data, because it blocks nothing. */
export function wallCabinet(item: Pick<Furniture, 'x' | 'z' | 'w' | 'd' | 'faces' | 'room'>): Part[] {
  return place(item, (w, d) => {
    const doors = Math.max(1, Math.round(w / 0.42))
    const dw = w / doors
    return [
      box(0, 0, w, d - 0.022, 1.5, 2.12, 'wood'),
      ...times(doors, (i) => soft(i * dw + 0.002, d - 0.02, dw - 0.004, 0.02, 1.502, 2.118, i % 2 ? 'kitchenAccent' : 'cupboard', 0.003)),
      ...times(doors, (i) => box(i * dw + dw / 2 - 0.08, d, 0.16, 0.014, 1.53, 1.54, 'metal')),
    ]
  })
}

/**
 * Loose things go when a flat is shown unfurnished; fittings stay. We do not know what the developer
 * hands over, so the screen says that the fittings are an example.
 */
const LOOSE: Record<Kind, boolean> = {
  bed: true, bedside: true, wardrobe: true, desk: true, chair: true, sofa: true, 'coffee-table': true, 'tv-unit': true,
  dining: true, rug: true, fridge: true, plant: true, picture: true,
  counter: false, wc: false, basin: false, shower: false,
}
export function isLoose(kind: Kind): boolean {
  return LOOSE[kind]
}

/** The pieces to draw, and to walk round, in the chosen view. */
export function shownFurniture(type: UnitType, furnished: boolean): Furniture[] {
  return furnished ? type.furniture : type.furniture.filter((f) => !isLoose(f.kind))
}

/** Things you walk over, or that hang on the wall, never block the way. */
export function isSolidFurniture(item: Pick<Furniture, 'kind'>): boolean {
  return item.kind !== 'rug' && item.kind !== 'shower' && item.kind !== 'picture'
}

/** The shapes of one piece. Without `furnished`, a fitting loses what belongs to a household: hob, cabinets, mirror, towel. */
export function furnitureParts(item: Furniture, furnished = true): Part[] {
  return place(item, (w, d) => BUILDERS[item.kind](w, d, !furnished))
}

function place(item: Pick<Furniture, 'x' | 'z' | 'w' | 'd' | 'faces' | 'room'>, build: (w: number, d: number) => Piece[]): Part[] {
  const alongX = item.faces === '+z' || item.faces === '-z'
  const width = alongX ? item.w : item.d
  const depth = alongX ? item.d : item.w
  // Which way is "forwards" on the plan, for things that tilt.
  const turn = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 }[item.faces]
  return build(width, depth).map(({ u, v, w, d, lean, ...rest }) => {
    const back = item.faces === '-z' || item.faces === '-x' ? depth - v - d : v
    const at = alongX
      ? { x: item.x + (item.faces === '-z' ? width - u - w : u), z: item.z + back, w, d }
      : { x: item.x + back, z: item.z + (item.faces === '+x' ? width - u - w : u), w: d, d: w }
    // A leaf bends its own way, whatever the piece faces.
    const tilt = lean && rest.shape !== 'blade' ? { x: lean.z * Math.sin(turn), z: lean.z * Math.cos(turn) } : lean
    return { ...at, ...rest, lean: tilt, layer: 'furniture' as const, room: item.room }
  })
}
