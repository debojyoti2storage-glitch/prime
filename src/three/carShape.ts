/** Plain parked cars and motorbikes, after no particular make. Nose along +x, wheels standing on y = 0, metres. */
import * as THREE from 'three'
import { Kit, type Finish, type Light, type V3 } from './roofKit'

export interface CarPlace {
  x: number
  y?: number
  z: number
  /** Clockwise on the plan, radians: 0 = nose along +x, a quarter turn = nose along +z. */
  turn: number
  colour: string
  /** 0 = hatchback, 1 = sedan, 2 = tall family car. */
  kind: 0 | 1 | 2
}

type Curve = [x: number, y: number][]
interface Body {
  length: number
  width: number
  sill: number
  wheel: number
  axles: [rear: number, front: number]
  /** Top of the body from tail to nose, along the middle. */
  deck: Curve
  /** Glass house seen from the side: foot of the tail glass, roof back, roof front, foot of the windscreen. */
  cabin: [Curve[0], Curve[0], Curve[0], Curve[0]]
  /** Door edges: tail end of the rear window, between the doors, front end. */
  posts: [number, number, number]
}

export const BODIES: [Body, Body, Body] = [
  {
    length: 3.86, width: 1.7, sill: 0.21, wheel: 0.3, axles: [-1.2, 1.24],
    deck: [[-1.93, 0.62], [-1.9, 0.8], [-1.82, 0.94], [-1.2, 0.98], [0.8, 0.96], [1.2, 0.9], [1.55, 0.82], [1.8, 0.7], [1.9, 0.6], [1.93, 0.52]],
    cabin: [[-1.8, 0.95], [-1.42, 1.45], [0.12, 1.49], [0.98, 0.94]],
    posts: [-1.28, -0.32, 0.72],
  },
  {
    length: 4.42, width: 1.75, sill: 0.2, wheel: 0.31, axles: [-1.32, 1.36],
    deck: [[-2.21, 0.6], [-2.18, 0.82], [-2.08, 0.97], [-1.6, 1.0], [0.8, 0.95], [1.35, 0.88], [1.8, 0.79], [2.08, 0.68], [2.18, 0.58], [2.21, 0.5]],
    cabin: [[-1.72, 0.98], [-1, 1.42], [0.05, 1.46], [1, 0.92]],
    posts: [-1.2, -0.38, 0.72],
  },
  {
    length: 4.28, width: 1.82, sill: 0.27, wheel: 0.35, axles: [-1.28, 1.34],
    deck: [[-2.14, 0.7], [-2.11, 0.94], [-2.04, 1.06], [-1.4, 1.1], [0.8, 1.08], [1.3, 1.04], [1.75, 0.98], [2.02, 0.86], [2.11, 0.72], [2.14, 0.6]],
    cabin: [[-2.0, 1.06], [-1.72, 1.6], [0.12, 1.66], [0.92, 1.06]],
    posts: [-1.46, -0.42, 0.68],
  },
]

const GLASS: Finish = { colour: '#0c1013', rough: 0.04 }
const TYRE: Finish = { colour: '#1c1c1e', rough: 0.95 }
const TRIM: Finish = { colour: '#212325', rough: 0.7 }
const RIM: Finish = { colour: '#c6cacd', rough: 0.24, metal: 0.9 }
const CHROME: Finish = { colour: '#d9dcde', rough: 0.1, metal: 1 }
const TREAD: Finish = { colour: '#151517', rough: 0.9 }
const LAMP: Finish = { colour: '#e9eef1', rough: 0.1 }
const TAIL: Finish = { colour: '#8e1717', rough: 0.2 }

/** Width of the bodywork at each share of the way up from sill to shoulder. */
const FLANK: Curve = [[0, 0.955], [0.28, 0.995], [0.6, 1], [0.9, 0.982]]

function along(curve: Curve, x: number): number {
  for (let i = 1; i < curve.length; i++) {
    const [[x0, y0], [x1, y1]] = [curve[i - 1]!, curve[i]!]
    if (x <= x1) return y0 + ((y1 - y0) * Math.max(0, x - x0)) / (x1 - x0)
  }
  return curve.at(-1)![1]
}

function addWheel(kit: Kit, x: number, z: number, side: 1 | -1, r: number, lite: boolean) {
  const width = 0.21
  const sides = lite ? 10 : 20
  // Clockwise on one side of the car is anticlockwise on the other, so the angle runs the other way there.
  const at = (t: number, radius: number, out: number): V3 => [x + Math.cos(-side * t) * radius, r + Math.sin(-side * t) * radius, z + side * out]
  const turn = (i: number) => (i * Math.PI * 2) / sides
  /** Ring between two circles, each with how far out it lies. */
  const band = (r0: number, out0: number, r1: number, out1: number, look: Finish) => {
    for (let i = 0; i < sides; i++) kit.quad(at(turn(i + 1), r0, out0), at(turn(i), r0, out0), at(turn(i), r1, out1), at(turn(i + 1), r1, out1), look)
  }
  const rim = r * 0.68
  kit.pipe([x, r, z - side * width], [x, r, z - side * 0.02], r, TREAD, { sides })
  if (lite) {
    band(r, -0.02, rim, 0.004, TYRE)
    for (let i = 0; i < sides; i++) kit.fan([at(turn(i + 1), rim, 0.004), at(turn(i), rim, 0.004), at(0, 0, -0.02)], i % 2 ? RIM : TRIM)
    return
  }
  // Rounded shoulder, side of the tyre, bright lip, then a deep dark dish with five spokes.
  band(r, -0.02, r * 0.95, 0.004, TYRE)
  band(r * 0.95, 0.004, rim, 0.006, TYRE)
  band(rim, 0.006, rim * 0.9, -0.012, RIM)
  band(rim * 0.9, -0.012, rim * 0.86, -0.07, TRIM)
  kit.fan(Array.from({ length: 10 }, (_, i) => at((-i * Math.PI) / 5, rim * 0.88, -0.07)), TRIM)
  for (let k = 0; k < 5; k++) {
    const t = (k * Math.PI * 2) / 5
    const [tip, foot] = [0.17, 0.42]
    kit.quad(at(t + tip, rim * 0.92, -0.016), at(t - tip, rim * 0.92, -0.016), at(t - foot, rim * 0.24, 0), at(t + foot, rim * 0.24, 0), RIM)
  }
  kit.fan(Array.from({ length: 10 }, (_, i) => at((-i * Math.PI) / 5, rim * 0.27, 0.002)), RIM)
}

export function addCar(kit: Kit, kind: 0 | 1 | 2, colour: string, lite: boolean) {
  const b = BODIES[kind]
  const paint: Finish = { colour, rough: 0.26, metal: 0.35 }
  const half = b.length / 2
  const arch = b.wheel + 0.07
  const bend = lite ? 4 : 8

  // Stations along the car: close together round the wheels, the nose and the tail.
  const ends = lite ? [0.93, 1] : [0.86, 0.93, 0.97, 0.99, 1]
  const xs = [
    ...ends.flatMap((e) => [-e * half, e * half]),
    ...(lite ? [0.08] : b.deck.map(([x]) => x).filter((x) => Math.abs(x) < half * 0.85)),
    ...b.axles.flatMap((a) => [a - arch - 0.002, a + arch + 0.002, ...Array.from({ length: bend + 1 }, (_, i) => a - Math.cos((i / bend) * Math.PI) * arch)]),
  ].sort((p, q) => p - q)

  const lower = (x: number) => {
    const end = Math.max(0, Math.abs(x) / half - 0.93) * 0.9
    const wheel = b.axles.find((a) => Math.abs(x - a) <= arch + 1e-6)
    return wheel === undefined ? b.sill + end : b.wheel + Math.sqrt(Math.max(0, arch ** 2 - (x - wheel) ** 2))
  }
  const girth = (x: number) => (b.width / 2) * (1 - 0.24 * (Math.abs(x) / half) ** 8 - 0.03 * (Math.abs(x) / half) ** 2)
  /** Half of a cross-section, from the sill up to the middle of the deck. */
  const section = (x: number): [number, number][] => {
    const [w, low, top] = [girth(x), lower(x), along(b.deck, x)]
    // By true height, so that the flank stays smooth where a wheel arch cuts into it.
    const shoulder = top - 0.1
    const side = [0, 0.3, 0.62, 0.92].map((f): [number, number] => {
      const y = low + (shoulder - low) * f
      return [w * along(FLANK, (y - b.sill) / (shoulder - b.sill)), y]
    })
    return [
      ...side, [w * 0.95, top - 0.055], [w * 0.86, top - 0.018], [w * 0.5, top + 0.008], [0, top + 0.02],
    ]
  }
  const rows = xs.map((x) => {
    const s = section(x)
    const pick = lite ? [0, 2, 4, 7] : s.map((_, i) => i)
    return [...pick.map((i): V3 => [x, s[i]![1], -s[i]![0]]), ...pick.slice(0, -1).reverse().map((i): V3 => [x, s[i]![1], s[i]![0]])]
  })
  // Rows run from tail to nose, columns from one side over the top to the other.
  kit.sheet(rows, paint)
  kit.fan(rows.at(-1)!, paint)
  kit.fan([...rows[0]!].reverse(), paint)

  // Dark underside, which is also what shows inside the wheel arches.
  kit.box(-half + 0.3, half - 0.3, 0.15, b.wheel + arch - 0.04, -b.width / 2 + 0.23, b.width / 2 - 0.23, TRIM, { skip: 'Y' })
  for (const a of b.axles) for (const s of [1, -1] as const) addWheel(kit, a, s * (b.width / 2 - 0.02), s, b.wheel, lite)

  addCabin(kit, b, paint, lite)

  // Lights, grille, bumper and number plate (left blank).
  const nose = girth(half)
  const face = half + 0.012
  /** A piece of the bodywork itself, a finger's breadth proud of it. t counts along the cross-section. */
  const patch = (xs: number[], t0: number, t1: number, look: Finish, side: 1 | -1, proud = 0.012) => {
    const point = (x: number, t: number): V3 => {
      const s = section(x)
      const i = Math.min(s.length - 2, Math.floor(t))
      const f = t - i
      const [z, y] = [0, 1].map((k) => s[i]![k]! + (s[i + 1]![k]! - s[i]![k]!) * f) as [number, number]
      return [x * (1 + proud / 2), y + proud / 3, side * (z + proud)]
    }
    const cut = [0, 0.34, 0.67, 1]
    kit.sheet(xs.map((x) => cut.map((u) => point(x, t0 + (t1 - t0) * (side > 0 ? 1 - u : u)))), look)
  }
  for (const s of [1, -1] as const) {
    // Lamps wrap round the corners: a dark housing with the bright part inside it.
    const at = (...shares: number[]) => shares.map((e) => e * half)
    if (!lite) patch(at(0.8, 0.86, 0.91, 0.95, 0.975, 0.99), 2.75, 4.05, GLASS, s)
    patch(at(0.86, 0.9, 0.94, 0.97, 0.985), 2.95, 3.75, LAMP, s, 0.018)
    patch(at(-0.995, -0.985, -0.965, -0.935, -0.9), 2.75, 3.9, TAIL, s)
    if (lite) continue
    for (const x of b.posts) patch([x, x + 0.012], 0.4, 4, TRIM, s, 0.006)
    patch([b.axles[0] + arch + 0.03, b.axles[1] - arch - 0.03], 0.02, 0.5, TRIM, s)
    for (const x of [b.posts[1] + 0.1, b.posts[0] + 0.1]) patch([x, x + 0.17], 3.05, 3.25, CHROME, s, 0.025)
    patch([b.posts[0] - 0.1, b.posts[1], b.posts[2] + 0.1], 3.88, 3.97, CHROME, s)
    if (kind === 2) for (const a of b.axles) patch(Array.from({ length: bend + 1 }, (_, i) => a - Math.cos((i / bend) * Math.PI) * arch), 0, 0.3, TRIM, s)
    // Door mirror
    const m = b.posts[2] + 0.06
    const y = along(b.deck, m) + 0.05
    const shell = [[-0.045, 0.02], [-0.045, 0.1], [0, 0.125], [0.05, 0.09], [0.055, 0.035], [0, 0]] as const
    const [inner, outer] = [0.45, 0.55].map((k, i) => shell.map(([a, c]): V3 => [m + a * (i ? 0.75 : 1) - i * 0.02, y + c * (i ? 0.85 : 1), s * k * b.width]))
    // The far face first, then the rim round to the door.
    kit.fan(s > 0 ? [...outer!].reverse() : outer!, paint)
    shell.forEach((_, i) => {
      const k = (i + 1) % shell.length
      const [p, q, r, t] = [inner![i]!, inner![k]!, outer![k]!, outer![i]!]
      if (s > 0) kit.quad(q, p, t, r, i === 0 ? CHROME : paint)
      else kit.quad(p, q, r, t, i === 0 ? CHROME : paint)
    })
  }
  const low = b.sill + 0.06
  const high = along(b.deck, half)
  kit.box(half - 0.1, face, high - 0.12, high - 0.03, -nose * 0.7, nose * 0.7, TRIM)
  if (!lite) kit.box(half - 0.1, face + 0.008, high - 0.04, high - 0.022, -nose * 0.7, nose * 0.7, CHROME)
  kit.box(half - 0.1, half + 0.006, low + 0.02, low + 0.08, -nose * 0.75, nose * 0.75, TRIM)
  kit.box(half - 0.1, face + 0.012, low + 0.1, low + 0.2, -0.24, 0.24, '#eceae2')
  kit.box(-half - 0.006, -half + 0.1, low + 0.02, low + 0.09, -nose * 0.8, nose * 0.8, TRIM)
  kit.box(-face - 0.012, -half + 0.1, low + 0.15, low + 0.26, -0.24, 0.24, '#eceae2')
}

function addCabin(kit: Kit, b: Body, paint: Finish, lite: boolean) {
  const [tail, back, front, screen] = b.cabin
  const [foot, head] = [(b.width / 2) * 0.93, (b.width / 2) * 0.73]
  const floor = Math.min(tail[1], screen[1])
  const top = Math.max(back[1], front[1])
  /** Half the width of the glass house at a height: it leans inwards. */
  const wide = (y: number) => foot + ((head - foot) * (y - floor)) / (top - floor)
  const side = (points: Curve, look: Finish, proud: number) => {
    const at = (s: number) => points.map(([x, y]): V3 => [x, y, s * (wide(y) + proud)])
    kit.fan(at(1), look)
    kit.fan(at(-1).reverse(), look)
  }
  side([tail, screen, front, back], paint, 0)
  // Where the slanting ends are at a height, a little inside the frame.
  const slant = (p: Curve[0], q: Curve[0], y: number) => p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1])
  const [y0, y1] = [Math.max(tail[1], screen[1]) + 0.045, Math.min(back[1], front[1]) - 0.055]
  const [post0, post1] = [b.posts[0], b.posts[1]]
  const windscreen = (y: number) => slant(screen, front, y) - 0.1
  const rear = (y: number) => slant(tail, back, y) + 0.13
  side([[post1 + 0.05, y0], [windscreen(y0), y0], [windscreen(y1), y1], [post1 + 0.05, y1]], GLASS, 0.008)
  side([[Math.max(post0, rear(y0)), y0], [post1 - 0.04, y0], [post1 - 0.04, y1], [Math.max(post0, rear(y1)), y1]], GLASS, 0.008)
  if (post0 - rear(y1) > 0.12) side([[rear(y0), y0], [post0 - 0.05, y0], [post0 - 0.05, y1], [rear(y1), y1]], GLASS, 0.008)

  // Windscreen and tail glass bow outwards in the middle.
  const cols = lite ? [-1, 0, 1] : [-1, -0.6, -0.2, 0.2, 0.6, 1]
  const pane = (low: Curve[0], high: Curve[0], out: 1 | -1, look: Finish, inset: number, proud: number) => {
    const rows = [inset, 1 - inset].map((v) => {
      const [x, y] = [low[0] + (high[0] - low[0]) * v, low[1] + (high[1] - low[1]) * v]
      return cols.map((c): V3 => [x + out * (0.07 * (1 - c * c) + proud), y + proud * 0.5, -out * c * (wide(y) - inset)])
    })
    kit.sheet(rows, look)
  }
  pane(screen, front, 1, paint, 0, 0)
  pane(screen, front, 1, GLASS, 0.05, 0.012)
  pane(tail, back, -1, paint, 0, 0)
  pane(tail, back, -1, GLASS, 0.09, 0.012)

  const length = front[0] - back[0]
  const over = lite ? [0, 1] : [0, 0.12, 0.5, 0.88, 1]
  kit.sheet(
    over.map((v) => {
      const y = back[1] + (front[1] - back[1]) * v + 0.05 * Math.sin(Math.PI * v)
      return [-1, -0.93, -0.55, 0, 0.55, 0.93, 1].map((c): V3 => {
        const bow = v === 0 ? -0.07 : v === 1 ? 0.07 : 0
        return [back[0] + length * v + bow * (1 - c * c), y + 0.035 * (1 - c ** 4) - 0.006, c * (wide(y) + 0.012)]
      })
    }),
    paint,
  )
}

/** A light motorbike on its stand. */
export function addBike(kit: Kit, colour: string, lite: boolean) {
  const sides = lite ? 8 : 16
  const paint: Finish = { colour, rough: 0.3 }
  const R = 0.3
  for (const x of [-0.64, 0.64]) {
    kit.pipe([x, R, -0.05], [x, R, 0.05], R, TYRE, { sides, lid: true })
    kit.pipe([x, R, -0.058], [x, R, 0.058], R * 0.66, RIM, { sides, lid: true })
    if (!lite) kit.box(x - 0.24, x + 0.24, R * 2 + 0.03, R * 2 + 0.055, -0.07, 0.07, x > 0 ? paint : TRIM)
  }
  kit.pipe([0.64, R, 0.09], [0.4, 0.98, 0.09], 0.022, RIM, { sides: 5 }).pipe([0.64, R, -0.09], [0.4, 0.98, -0.09], 0.022, RIM, { sides: 5 })
  kit.pipe([0.36, 1.02, -0.34], [0.36, 1.02, 0.34], 0.018, TRIM, { sides: 5 })
  kit.pipe([0.42, 0.84, 0], [0.56, 0.84, 0], 0.085, LAMP, { sides, lid: true })
  kit.box(-0.18, 0.24, 0.26, 0.6, -0.12, 0.12, TRIM)
  const hump = (x0: number, x1: number, y: number, h: number, w: number, look: Finish) =>
    kit.sheet(
      [0, 0.25, 0.7, 1].map((v) => {
        const s = Math.sin(Math.PI * (0.12 + v * 0.76))
        return [-1, -0.9, -0.5, 0.5, 0.9, 1].map((c, i): V3 => [x0 + (x1 - x0) * v, y + (i % 5 ? h * s * (Math.abs(c) > 0.6 ? 0.6 : 1) : 0), c * w * s])
      }),
      look,
    )
  hump(-0.14, 0.42, 0.62, 0.24, 0.15, paint)
  hump(-0.82, -0.08, 0.66, 0.13, 0.14, TRIM)
  hump(-0.86, -0.2, 0.52, 0.16, 0.12, paint)
  kit.pipe([0.1, 0.24, 0.15], [-0.72, 0.32, 0.17], 0.04, RIM, { sides: 6, lid: true })
  kit.pipe([-0.12, 0.3, -0.1], [-0.2, 0.01, -0.22], 0.014, TRIM, { sides: 4 })
}

export function buildCars(places: CarPlace[], lite: boolean, light?: Light): THREE.BufferGeometry {
  const kit = new Kit(light)
  for (const p of places) {
    kit.at(p.x, p.y ?? 0, p.z, p.turn)
    addCar(kit, p.kind, p.colour, lite)
  }
  return kit.build()
}

/** Soft dark patches where things stand on the ground: length and width of each, with colour and see-through edges. */
export function buildContact(spots: { x: number; y: number; z: number; turn: number; l: number; w: number }[], strength: number): THREE.BufferGeometry {
  const position: number[] = []
  const colour: number[] = []
  const index: number[] = []
  for (const s of spots) {
    const start = position.length / 3
    const [cos, sin] = [Math.cos(s.turn), Math.sin(s.turn)]
    const cuts = (size: number) => [-size / 2 - 0.22, -size / 2 + 0.2, size / 2 - 0.2, size / 2 + 0.22]
    cuts(s.w).forEach((b, j) =>
      cuts(s.l).forEach((a, i) => {
        position.push(s.x + a * cos - b * sin, s.y, s.z + a * sin + b * cos)
        colour.push(0, 0, 0, i % 3 && j % 3 ? strength : 0)
      }),
    )
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 3; i++) {
        const k = start + j * 4 + i
        // Cut each corner cell from its dark corner outwards, so that the patch gets round corners.
        if (i === j) index.push(k, k + 4, k + 5, k, k + 5, k + 1)
        else index.push(k, k + 4, k + 1, k + 1, k + 4, k + 5)
      }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 4))
  g.setIndex(index)
  g.computeBoundingSphere()
  return g
}
