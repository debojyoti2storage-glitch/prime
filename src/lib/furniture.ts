/**
 * Example furniture and fittings, described as simple shapes. Every piece is
 * drawn in its own frame (u across, v from back to front, y up) and scaled to
 * the rectangle it has in data/unit-types.json, so plan, 3D and collision agree.
 */
import type { Furniture, UnitType } from '../data/schema'
import type { Material, ModelName, Part } from './interior'

type Kind = Furniture['kind']
export interface Piece extends Pick<Part, 'shape' | 'radius' | 'yaw' | 'lean' | 'taper' | 'tile' | 'rumple' | 'fine' | 'model' | 'standIn'> {
  u: number
  v: number
  w: number
  d: number
  y0: number
  y1: number
  mat: Material
  overhang?: number
}

export const box = (u: number, v: number, w: number, d: number, y0: number, y1: number, mat: Material): Piece => ({ u, v, w, d, y0, y1, mat })
/** `taper` is the width of the top compared with the foot. */
export const cyl = (cu: number, cv: number, dia: number, y0: number, y1: number, mat: Material, taper = 1): Piece => ({
  u: cu - dia / 2, v: cv - dia / 2, w: dia, d: dia, y0, y1, mat, shape: 'cylinder', taper,
})
export const ball = (cu: number, cv: number, dia: number, y0: number, mat: Material): Piece => ({
  u: cu - dia / 2, v: cv - dia / 2, w: dia, d: dia, y0, y1: y0 + dia, mat, shape: 'ball',
})
/** A mattress or padded panel: a box with rounded edges. `back` tilts the top backwards. */
export const soft = (u: number, v: number, w: number, d: number, y0: number, y1: number, mat: Material, radius: number, back = 0): Piece => ({
  ...box(u, v, w, d, y0, y1, mat), shape: 'soft', radius: Math.min(radius, w * 0.49, d * 0.49, (y1 - y0) * 0.49), lean: back ? { x: 0, z: -back } : undefined,
})
/** A loose cushion, thin at its edges. */
export const pillow = (u: number, v: number, w: number, d: number, y0: number, y1: number, mat: Material, back = 0): Piece => ({
  ...box(u, v, w, d, y0, y1, mat), shape: 'pillow', lean: back ? { x: 0, z: -back } : undefined,
})
export const drape = (u: number, v: number, w: number, d: number, y0: number, y1: number, mat: Material): Piece => ({ ...box(u, v, w, d, y0, y1, mat), shape: 'drape' })
const fine = (p: Piece): Piece => ({ ...p, fine: true })
/** A ready-made model fitted into a box; `yaw` turns it away from the front of the piece. */
const model = (name: ModelName, u: number, v: number, w: number, d: number, y0: number, y1: number, yaw = 0): Piece => ({ ...box(u, v, w, d, y0, y1, 'wood'), model: name, yaw })
/** Shapes that stand in for a model until it has arrived. */
const until = (name: ModelName, pieces: Piece[]): Piece[] => pieces.map((p) => ({ ...p, standIn: name }))
/** Four round legs, set in from the corners and thinner at the foot. */
const legs = (u: number, v: number, w: number, d: number, top: number, mat: Material = 'wood', dia = 0.04, inset = 0.03): Piece[] =>
  [u + inset + dia / 2, u + w - inset - dia / 2].flatMap((x) => [v + inset + dia / 2, v + d - inset - dia / 2].map((z) => cyl(x, z, dia * 0.65, 0, top, mat, 1.5)))
/** Upright leaves growing from one pot, bending outwards. */
const leaves = (cu: number, cv: number, count: number, reach: number, y0: number, height: number, breadth = 0.13): Piece[] =>
  Array.from({ length: count }, (_, i) => {
    const yaw = i * 2.4
    const out = reach * (0.25 + 0.75 * ((i * 0.618) % 1))
    const wide = height * breadth
    const [u, v] = [cu + Math.sin(yaw) * reach * 0.1, cv + Math.cos(yaw) * reach * 0.1]
    return {
      ...box(u - wide / 2, v - 0.004, wide, 0.008, y0, y0 + height * (1.05 - 0.5 * (out / reach)), i % 3 ? 'leaf' : 'leafLight'),
      yaw, lean: { x: 0, z: out }, shape: 'blade' as const,
    }
  })
/** The same thing `count` times, side by side. */
const times = (count: number, make: (i: number) => Piece | Piece[]): Piece[] => Array.from({ length: count }, (_, i) => make(i)).flat()

function chair(u: number, v: number, w: number, d: number, backAtFront = false, seat: Material = 'rust'): Piece[] {
  const s = backAtFront ? -1 : 1
  const back = backAtFront ? v + d - 0.045 : v
  return [
    ...legs(u, v, w, d, 0.42, 'darkWood', 0.036),
    box(u + 0.02, v + 0.02, w - 0.04, d - 0.04, 0.395, 0.43, 'darkWood'),
    soft(u, v, w, d, 0.42, 0.49, seat, 0.032),
    // A slatted back in light wood.
    ...[u + 0.015, u + w - 0.05].map((x) => ({ ...box(x, back + 0.008, 0.035, 0.03, 0.43, 0.94, 'oak' as const), lean: { x: 0, z: s * -0.012 } })),
    ...times(4, (i) => ({ ...box(u + 0.075 + (i * (w - 0.18)) / 3, back + 0.014, 0.03, 0.016, 0.5, 0.88, 'oak' as const), lean: { x: 0, z: s * -0.01 } })),
    soft(u + 0.01, back + (s > 0 ? 0 : 0.004), w - 0.02, 0.04, 0.86, 0.95, 'oak', 0.012),
  ]
}

/** Shirts and dresses on a rail, seen from above when the flat is cut open. */
const CLOTHES: Material[] = ['teal', 'linen', 'rust', 'screen', 'mustard', 'bedspread', 'linen', 'sage', 'book', 'accent', 'cushion', 'teal', 'screen', 'rust']

/** Colours of a bed: padded headboard, blanket and cushions. */
const BEDS: { head: Material; blanket: Material; cushions: [Material, Material] }[] = [
  { head: 'velvet', blanket: 'knitSage', cushions: ['rust', 'printSage'] },
  { head: 'velvet', blanket: 'knitClay', cushions: ['sage', 'printRust'] },
  { head: 'velvet', blanket: 'knitCream', cushions: ['mustard', 'printTeal'] },
]

/** Thickness of slim cupboard handles. */
const HANDLE = 0.012

/** `bare` leaves out what belongs to a household; `style` picks the colours or pattern. */
const BUILDERS: Record<Kind, (w: number, d: number, bare: boolean, style: number) => Piece[]> = {
  bed: (w, d, _bare, style) => {
    const look = BEDS[style % BEDS.length]!
    const pair = w > 1.4
    const wide = pair ? (w - 0.2) / 2 : w - 0.24
    const heads = pair ? [0.07, 0.13 + wide] : [0.12]
    return [
      ...legs(0.02, 0.05, w - 0.04, d - 0.08, 0.12, 'darkWood', 0.06, 0.05),
      soft(0.01, 0.05, w - 0.02, d - 0.07, 0.1, 0.27, 'wood', 0.02),
      // Buttoned headboard with a curved top.
      { ...box(0, 0, w, 0.11, 0.2, 1.06, look.head), shape: 'tufted' as const },
      soft(0.03, 0.09, w - 0.06, d - 0.13, 0.26, 0.48, 'linen', 0.05),
      // White duvet with a patterned blanket thrown over it, full of folds.
      { ...drape(0, 0.6, w, d - 0.61, 0.2, 0.545, 'linen'), rumple: 0.006 },
      { ...drape(-0.014, d - 1.12, w + 0.028, 0.98, 0.24, 0.572, look.blanket), rumple: 0.05 },
      ...heads.flatMap((u) => [pillow(u, 0.12, wide, 0.42, 0.45, 0.64, 'linen'), pillow(u + 0.03, 0.13, wide - 0.06, 0.2, 0.55, 0.92, 'linen', 0.06)]),
      ...(pair ? [pillow(w / 2 - 0.42, 0.31, 0.42, 0.17, 0.53, 0.89, look.cushions[0], 0.05), pillow(w / 2 - 0.02, 0.33, 0.4, 0.16, 0.53, 0.86, look.cushions[1], 0.05)] : [pillow(w / 2 - 0.2, 0.31, 0.4, 0.16, 0.53, 0.86, look.cushions[1], 0.05)]),
    ]
  },
  bedside: (w, d) => [
    ...until('nightstand', [
      ...legs(0, 0, w, d, 0.14, 'darkWood', 0.032),
      soft(0, 0, w, d, 0.14, 0.46, 'wood', 0.01),
      ...[0.16, 0.31].map((y) => box(0.015, d, w - 0.03, 0.012, y, y + 0.135, 'cupboard')),
      ...[0.225, 0.375].map((y) => box(w / 2 - 0.05, d + 0.01, 0.1, HANDLE, y, y + 0.01, 'metal')),
    ]),
    model('nightstand', 0, 0, w, d, 0, 0.46),
    cyl(w / 2, d / 2, 0.14, 0.46, 0.474, 'metal'),
    cyl(w / 2, d / 2, 0.09, 0.474, 0.62, 'pot', 0.35),
    cyl(w / 2, d / 2, 0.25, 0.63, 0.83, 'glow', 0.72),
    fine(box(0.03, d - 0.17, 0.12, 0.15, 0.46, 0.48, 'book')),
  ],
  // An open box, so that its inside shows when the flat is cut open. Style 1 is a pantry with shelves.
  wardrobe: (w, d, _bare, style) => {
    const doors = Math.max(2, Math.round(w / 0.5))
    const dw = w / doors
    const t = 0.02
    const inner = d - 0.05
    // Two thirds for hanging clothes, the rest for shelves.
    const split = style === 1 ? 0 : w * 0.66
    const hang = Math.max(0, Math.floor((split - t - 0.05) / 0.062))
    const stacks = Math.max(1, Math.round((w - split - t * 2) / 0.3))
    const step = (w - split - t * 2) / stacks
    return [
      ...[0, w - t, ...(split ? [split] : [])].map((u) => box(u, 0, t, d - 0.034, 0.06, 2.1, 'wood')),
      box(t, 0, w - t * 2, 0.012, 0.06, 2.08, 'darkWood'),
      ...[[0.06, 0.08], [2.08, 2.1]].map(([a, b]) => box(0, 0, w, d - 0.034, a!, b!, 'wood')),
      ...(split ? [box(t, d * 0.42, split - t, 0.02, 1.9, 1.92, 'metal')] : []),
      ...times(hang, (i) => box(t + 0.03 + i * 0.062, 0.05 + ((i * 7) % 3) * 0.02, 0.042, inner - 0.12 - ((i * 5) % 4) * 0.025, 0.55 + ((i * 3) % 4) * 0.1, 1.86, CLOTHES[(i * 5 + 1) % CLOTHES.length]!)),
      ...[0.55, 1.08, 1.62].map((y) => box(split + t, 0.012, w - split - t * 2, inner - 0.03, y, y + 0.018, 'wood')),
      ...times(stacks, (i) =>
        style === 1
          ? [0, 1].map((k) => cyl(split + t + (i + 0.5) * step, 0.15 + k * 0.2, Math.min(0.13, step * 0.6), 1.098, 1.3 - ((i + k) % 2) * 0.07, (['pot', 'accent', 'steel', 'sage', 'mustard', 'kitchenAccent'] as const)[(i * 2 + k) % 6]!))
          : times(3, (k) => soft(split + t + i * step + 0.015, 0.06, step - 0.03, inner - 0.14, 1.098 + k * 0.075, 1.17 + k * 0.075, (['linen', 'mustard', 'teal', 'cushion', 'rust', 'bedspread'] as const)[(i * 2 + k) % 6]!, 0.02)),
      ),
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
  // Style 1 has arms, for the balcony.
  chair: (w, d, _bare, style) => [
    ...(style === 1 ? until('patiochair', chair(0, 0, w, d, false, 'mustard')) : [...until('diner', chair(0, 0, w, d)), model('diner', 0, 0, w, d, 0, 0.95)]),
    ...(style === 1 ? [model('patiochair', 0.02, 0, w - 0.04, d, 0, 0.84)] : []),
    ...(style === 1 ? until('patiochair', [0, w - 0.045].flatMap((u) => [soft(u, 0.03, 0.045, d - 0.06, 0.64, 0.67, 'oak', 0.012), box(u + 0.008, d - 0.08, 0.03, 0.03, 0.42, 0.64, 'oak')])) : []),
  ],
  'side-table': (w, d) => [
    ...until('patiotable', [cyl(w / 2, d / 2, w * 0.6, 0, 0.02, 'black'), cyl(w / 2, d / 2, 0.035, 0.02, 0.6, 'black'), cyl(w / 2, d / 2, w, 0.6, 0.62, 'oak')]),
    model('patiotable', 0, 0, w, d, 0, 0.62),
    cyl(w * 0.36, d * 0.55, 0.075, 0.62, 0.705, 'ceramic', 1.15),
    fine(cyl(w * 0.36, d * 0.55, 0.13, 0.62, 0.627, 'ceramic', 1.1)),
    fine(box(w * 0.54, d * 0.3, 0.13, 0.18, 0.62, 0.638, 'teal')),
  ],
  // A reading lamp, low enough to show its shade in the view from above.
  lamp: (w, d) => [
    cyl(w / 2, d / 2, w * 0.72, 0, 0.025, 'bronze', 0.94),
    cyl(w / 2, d / 2, 0.024, 0.025, 1.12, 'bronze'),
    cyl(w / 2, d / 2, w, 1.08, 1.375, 'glow', 0.74),
  ],
  sofa: (w, d) => {
    const arm = 0.2
    const seats = Math.max(2, Math.round((w - arm * 2) / 0.8))
    const sw = (w - arm * 2) / seats
    return [
      ...until('sofa', [
        ...legs(0, 0, w, d, 0.12, 'darkWood', 0.05, 0.05),
        soft(0.02, 0.01, w - 0.04, d - 0.04, 0.1, 0.3, 'sofa', 0.035),
        soft(0.05, 0, w - 0.1, 0.2, 0.18, 0.76, 'sofa', 0.07),
        ...[0, w - arm].map((u) => soft(u, 0, arm, d - 0.01, 0.1, 0.56, 'sofa', 0.075)),
        ...times(seats, (i) => soft(arm + i * sw + 0.004, 0.18, sw - 0.008, d - 0.17, 0.26, 0.42, 'sofaLight', 0.06)),
        ...times(seats, (i) => soft(arm + i * sw + 0.01, 0.17, sw - 0.02, 0.2, 0.4, 0.8, 'sofaLight', 0.09, 0.07)),
      ]),
      model('sofa', 0, 0, w, d, 0, 0.86),
      pillow(arm + 0.03, 0.3, 0.44, 0.17, 0.42, 0.82, 'printRust', 0.07),
      pillow(arm + 0.3, 0.38, 0.38, 0.14, 0.42, 0.74, 'mustard', 0.06),
      pillow(w - arm - 0.46, 0.31, 0.43, 0.17, 0.42, 0.81, 'printSage', 0.07),
      // A knitted throw over one arm.
      { ...drape(w - arm - 0.02, d * 0.34, arm + 0.03, 0.4, 0.2, 0.59, 'knitSage'), rumple: 0.012 },
    ]
  },
  'coffee-table': (w, d) => [
    ...until('coffee', [...legs(0, 0, w, d, 0.37, 'darkWood', 0.045, 0.03), soft(0, 0, w, d, 0.36, 0.4, 'wood', 0.018)]),
    model('coffee', 0, 0, w, d, 0, 0.4, Math.PI / 2),
    box(w * 0.54, d * 0.2, 0.27, 0.2, 0.4, 0.42, 'teal'),
    box(w * 0.555, d * 0.23, 0.23, 0.165, 0.42, 0.438, 'rust'),
    ...until('smallplant', [cyl(w * 0.28, d / 2, 0.1, 0.4, 0.5, 'pot', 1.3), ...leaves(w * 0.28, d / 2, 13, 0.11, 0.48, 0.2, 0.24)]),
    model('smallplant', w * 0.28 - 0.085, d / 2 - 0.09, 0.17, 0.18, 0.4, 0.67),
  ],
  'tv-unit': (w, d) => {
    const tv = Math.min(w * 0.86, 1.25)
    const slats = Math.round(w / 0.06)
    return [
      // Slatted wood on the wall behind the television.
      box(0, 0, w, 0.012, 0.5, 2.05, 'darkWood'),
      ...times(slats, (i) => box((i * w) / slats + 0.008, 0.012, w / slats - 0.022, 0.018, 0.5, 2.05, 'wood')),
      // Light strips down both sides of the slats.
      ...[0, w - 0.014].map((u) => box(u, 0.012, 0.014, 0.02, 0.5, 2.05, 'glow')),
      ...until('sideboard', [
        soft(0, 0, w, d, 0.16, 0.48, 'wood', 0.012),
        box(0.03, 0.03, w - 0.06, d - 0.08, 0, 0.16, 'black'),
        ...times(3, (i) => box((i * w) / 3 + 0.006, d, w / 3 - 0.012, 0.014, 0.175, 0.465, 'cupboard')),
      ]),
      model('sideboard', 0, 0, w, d, 0, 0.48),
      soft((w - tv) / 2, 0.035, tv, 0.045, 0.78, 0.78 + tv * 0.57, 'black', 0.008),
      box((w - tv) / 2 + 0.012, 0.0805, tv - 0.024, 0.002, 0.795, 0.77 + tv * 0.57, 'tv'),
      soft(w / 2 - 0.4, d * 0.35, 0.8, 0.07, 0.48, 0.54, 'black', 0.02),
      ...until('vase', [cyl(0.13, d / 2, 0.09, 0.48, 0.6, 'pot', 1.35)]),
      model('vase', 0.03, d / 2 - 0.1, 0.2, 0.2, 0.48, 0.76),
      ...leaves(0.13, d / 2, 11, 0.12, 0.72, 0.3, 0.12),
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
      ...until('diner', seats.flatMap((u) => [...chair(u, 0, cw, 0.45), ...chair(u, d - 0.45, cw, 0.45, true)])),
      ...seats.flatMap((u) => [model('diner', u, 0, cw, 0.5, 0, 0.95), model('diner', u, d - 0.5, cw, 0.5, 0, 0.95, Math.PI)]),
      ...seats.flatMap((u) => [0.42, d - 0.42].flatMap((v) => [
        cyl(u + cw / 2, v, 0.24, 0.76, 0.772, 'ceramic', 1.08), cyl(u + cw / 2, v, 0.16, 0.772, 0.776, 'tray'),
        fine(cyl(u + cw / 2 + 0.16, v < d / 2 ? v + 0.08 : v - 0.08, 0.055, 0.76, 0.86, 'steel', 1.2)),
      ])),
      ...until('bowl', [cyl(mid.u, mid.v, 0.2, 0.76, 0.81, 'pot', 1.35)]),
      model('bowl', mid.u - 0.15, mid.v - 0.15, 0.3, 0.3, 0.763, 0.85),
      ...times(5, (i) => fine(ball(mid.u + Math.cos(i * 1.26) * 0.06, mid.v + Math.sin(i * 1.26) * 0.06, 0.075, 0.795, i % 2 ? 'fruit' : 'mustard'))),
      // A woven runner, and a lamp hanging over the table.
      box(0.1, mid.v - 0.15, w - 0.2, 0.3, 0.76, 0.763, 'cushion'),
      cyl(mid.u, mid.v, 0.012, 1.86, 2.79, 'black'),
      cyl(mid.u, mid.v, 0.1, 2.77, 2.79, 'bronze'),
      ...until('pendant', [cyl(mid.u, mid.v, 0.42, 1.6, 1.82, 'bronze', 0.3)]),
      model('pendant', mid.u - 0.2, mid.v - 0.2, 0.4, 0.4, 1.56, 2.44),
    ]
  },
  rug: (w, d, _bare, style) => [{ ...soft(0, 0, w, d, 0.012, 0.027, 'rug', 0.007), tile: style }],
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
  // Hung on the wall, clear of the floor, with the flush plate above it.
  wc: (w, d) => {
    const from = d * 0.1
    const bowl = (y0: number, y1: number, wide: number, long: number, taper = 1): Piece => ({ ...cyl(w / 2, 0, w * wide, y0, y1, 'ceramic', taper), v: d - long, d: long })
    return [
      soft(w * 0.12, 0, w * 0.76, d * 0.5, 0.17, 0.39, 'ceramic', 0.05),
      bowl(0.14, 0.39, 0.66, d - from - 0.06, 1.38),
      bowl(0.392, 0.405, 0.92, d - from),
      soft(w * 0.05, 0.02, w * 0.9, d * 0.45, 0.392, 0.405, 'ceramic', 0.006),
      bowl(0.409, 0.43, 0.9, d - from - 0.01, 0.96),
      soft(w * 0.06, 0.03, w * 0.88, d * 0.45, 0.409, 0.43, 'ceramic', 0.01),
      soft(w / 2 - 0.12, 0.013, 0.24, 0.014, 0.98, 1.13, 'black', 0.006),
      ...[-0.055, 0.05].map((x) => fine(soft(w / 2 + x - 0.045, 0.026, 0.09, 0.005, 1.0, 1.11, 'metal', 0.002))),
      cyl(w - 0.056, 0.07, 0.11, 0.62, 0.72, 'ceramic'),
    ]
  },
  // A drawer in oak that hangs on the wall, a white top, black tap and a mirror with light round it.
  basin: (w, d, bare) => [
    soft(0, 0.012, w, d - 0.02, 0.46, 0.79, 'oak', 0.008),
    box(0.004, d - 0.0075, w - 0.008, 0.006, 0.47, 0.775, 'oak'),
    box(0.004, d - 0.012, w - 0.008, 0.006, 0.776, 0.79, 'black'),
    soft(-0.005, 0.012, w + 0.01, d - 0.012, 0.79, 0.86, 'ceramic', 0.012),
    soft(w * 0.16, d * 0.3, w * 0.68, d * 0.56, 0.859, 0.862, 'tray', 0.001),
    soft(w * 0.19, d * 0.34, w * 0.62, d * 0.48, 0.861, 0.8635, 'ceramic', 0.001),
    cyl(w / 2, d * 0.58, 0.035, 0.8635, 0.866, 'black'),
    cyl(w / 2, 0.075, 0.034, 0.86, 1.02, 'black'),
    soft(w / 2 - 0.012, 0.07, 0.024, 0.16, 0.985, 1.01, 'black', 0.009),
    fine(cyl(w / 2 + 0.03, 0.075, 0.016, 1.0, 1.05, 'black')),
    ...(bare
      ? []
      : [
          soft(-0.012, 0.012, w + 0.024, 0.02, 1.09, 1.9, 'glow', 0.008),
          box(0, 0.033, w, 0.008, 1.105, 1.885, 'mirror' as const),
          cyl(0.06, 0.09, 0.055, 0.86, 0.98, 'kitchenAccent', 0.9),
          cyl(0.06, 0.09, 0.02, 0.98, 1.02, 'black'),
          ...until('smallplant', [cyl(w - 0.07, 0.1, 0.07, 0.86, 0.93, 'pot', 1.2)]),
          model('smallplant', w - 0.135, 0.04, 0.12, 0.12, 0.86, 1.04),
        ]),
  ],
  // Open floor behind a glass screen, rain shower and a lit shelf.
  shower: (w, d, bare) => {
    const c = w * 0.72
    const pane = w * 0.52
    return [
      box(0, 0, w, d, 0.012, 0.016, 'tray'),
      box(0.05, 0.05, w - 0.1, 0.05, 0.016, 0.018, 'black'),
      // Tiles stand 12 mm proud of the wall.
      cyl(c, 0.034, 0.02, 0.98, 2.08, 'black'),
      soft(c - 0.01, 0.026, 0.02, Math.min(0.36, d * 0.5), 2.07, 2.09, 'black', 0.008),
      cyl(c, Math.min(0.36, d * 0.5), 0.24, 2.035, 2.05, 'black', 0.94),
      soft(c - 0.07, 0.014, 0.14, 0.03, 0.98, 1.16, 'black', 0.008),
      cyl(c, 0.055, 0.05, 1.04, 1.09, 'metal'),
      soft(c + 0.11, 0.03, 0.03, 0.03, 1.1, 1.32, 'black', 0.012),
      box(0, d - 0.016, pane, 0.008, 0.03, 2.02, 'glass'),
      ...[[0.016, 0.03], [2.02, 2.034]].map(([a, b]) => box(0, d - 0.02, pane, 0.016, a!, b!, 'black')),
      box(pane, d - 0.02, 0.014, 0.016, 0.016, 2.034, 'black'),
      ...(bare
        ? []
        : [
            // The shelf, with light under its upper board.
            box(w * 0.08, 0.013, w * 0.42, 0.1, 1.06, 1.08, 'oak'),
            box(w * 0.08, 0.013, w * 0.42, 0.1, 1.38, 1.395, 'oak'),
            box(w * 0.09, 0.016, w * 0.4, 0.02, 1.368, 1.379, 'glow'),
            ...times(3, (i) => cyl(w * 0.13 + i * 0.075, 0.065, 0.055, 1.08, 1.22 - i * 0.02, (['kitchenAccent', 'black', 'ceramic'] as const)[i]!, 0.9)),
            ...leaves(w * 0.42, 0.075, 12, 0.07, 1.1, 0.17, 0.2),
            cyl(w * 0.42, 0.065, 0.07, 1.08, 1.13, 'pot', 1.2),
          ]),
    ]
  },
  plant: (w) => [
    ...until('bigplant', [
      cyl(w / 2, w / 2, w * 0.6, 0, 0.32, 'kitchenAccent', 1.35),
      cyl(w / 2, w / 2, w * 0.7, 0.321, 0.325, 'soil'),
      ...leaves(w / 2, w / 2, 22, w * 1.05, 0.3, 0.8, 0.27),
    ]),
    // Its pot fills the square on the plan; the leaves reach over it.
    { ...model('bigplant', 0, 0, w, w, 0, 0.95), overhang: 1.75 },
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
  dining: true, lamp: true, 'side-table': true, rug: true, fridge: true, plant: true, picture: true,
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
  return place(item, (w, d) => BUILDERS[item.kind](w, d, !furnished, item.style ?? 0))
}

export function place(item: Pick<Furniture, 'x' | 'z' | 'w' | 'd' | 'faces' | 'room'>, build: (w: number, d: number) => Piece[]): Part[] {
  const alongX = item.faces === '+z' || item.faces === '-z'
  const width = alongX ? item.w : item.d
  const depth = alongX ? item.d : item.w
  // Which way is "forwards" on the plan, for things that tilt.
  const turn = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 }[item.faces]
  return build(width, depth).map(({ u, v, w, d, lean, overhang, ...rest }) => {
    const back = item.faces === '-z' || item.faces === '-x' ? depth - v - d : v
    const at = alongX
      ? { x: item.x + (item.faces === '-z' ? width - u - w : u), z: item.z + back, w, d }
      : { x: item.x + back, z: item.z + (item.faces === '+x' ? width - u - w : u), w: d, d: w }
    // A leaf bends its own way, whatever the piece faces.
    const tilt = lean && rest.shape !== 'blade' ? { x: lean.z * Math.sin(turn), z: lean.z * Math.cos(turn) } : lean
    if (rest.model) Object.assign(rest, { yaw: turn + (rest.yaw ?? 0), taper: overhang })
    if (rest.shape === 'tufted') Object.assign(rest, { front: { x: Math.sin(turn), z: Math.cos(turn) } })
    return { ...at, ...rest, lean: tilt, layer: 'furniture' as const, room: item.room }
  })
}
