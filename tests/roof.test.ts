import { describe, expect, it } from 'vitest'
import type { BufferGeometry } from 'three'
import { BODIES, addBike, addCar, buildCars } from '../src/three/carShape'
import { BUILDING_HEIGHT, columnBoxes, coreBoxes, slabParts } from '../src/three/layout'
import { corners } from '../src/three/plane'
import { Kit } from '../src/three/roofKit'
import { addRing, covers, distanceTo, inset, outlines, pieces, type XZ } from '../src/three/roofOutline'
import { DECK, PARAPET, ROOMS, TANKS, VENTS, buildDeck, buildRoof, fromEdge } from '../src/three/roofParts'
import { buildFloor, buildStilt } from '../src/three/stiltParts'
import { BAYS, BIKES, FITTINGS, PARKED_CARS, STILTS } from '../src/three/stiltLayout'

/** Volume inside a closed mesh; below zero when it is inside out. */
function volume(g: BufferGeometry): number {
  const p = g.attributes.position!
  const at = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)] as const
  const index = g.index!
  let sum = 0
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [at(index.getX(i)), at(index.getX(i + 1)), at(index.getX(i + 2))]
    sum += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])
  }
  return sum / 6
}
/** Share of the surface that faces away from the middle. */
function facingOut(g: BufferGeometry, middle: [number, number, number]): number {
  const { position: p, normal: n } = g.attributes
  let out = 0
  for (let i = 0; i < p!.count; i++)
    if ((p!.getX(i) - middle[0]) * n!.getX(i) + (p!.getY(i) - middle[1]) * n!.getY(i) + (p!.getZ(i) - middle[2]) * n!.getZ(i) > 0) out++
  return out / p!.count
}

describe('mesh kit', () => {
  it('builds boxes and pipes the right way out', () => {
    expect(volume(new Kit().box(1, 3, 0, 1, 2, 5, '#fff').build())).toBeCloseTo(6)
    expect(volume(new Kit().box(1, 3, 0, 1, 2, 5, '#fff', { step: 0.5 }).build())).toBeCloseTo(6)
    expect(volume(new Kit().at(4, 1, 2, 0.7).pipe([0, 0, 0], [0, 2, 0], 1, '#fff', { sides: 64, lid: true }).build())).toBeCloseTo(2 * Math.PI, 1)
  })
})

describe('cars', () => {
  it('are the right way out, stand on the ground and fit a normal bay', () => {
    for (const kind of [0, 1, 2] as const)
      for (const lite of [false, true]) {
        const kit = new Kit()
        addCar(kit, kind, '#ffffff', lite)
        const g = kit.build()
        g.computeBoundingBox()
        const b = g.boundingBox!
        expect(b.min.y).toBeGreaterThan(-0.01)
        expect(b.min.y).toBeLessThan(0.05)
        expect(b.max.x - b.min.x).toBeLessThan(4.6)
        expect(b.max.z - b.min.z).toBeLessThan(2.2)
        expect(volume(g)).toBeGreaterThan(4)
        expect(facingOut(g, [0, 0.7, 0])).toBeGreaterThan(0.8)
        expect(kit.triangles).toBeLessThan(lite ? 800 : 2900)
      }
  })

  it('turn clockwise on the plan', () => {
    const g = buildCars([{ x: 10, z: 20, turn: Math.PI / 2, colour: '#fff', kind: 1 }], true)
    g.computeBoundingBox()
    const b = g.boundingBox!
    expect(b.max.z - b.min.z).toBeGreaterThan(4)
    expect((b.max.z + b.min.z) / 2).toBeCloseTo(20, 1)
  })

  it('come with light motorbikes', () => {
    const kit = new Kit()
    addBike(kit, '#333', false)
    expect(kit.triangles).toBeLessThan(700)
    expect(volume(kit.build())).toBeGreaterThan(0.1)
  })
})

const area = (loop: XZ[]) => loop.reduce((sum, [x, z], i) => sum + (x * loop[(i + 1) % loop.length]![1] - loop[(i + 1) % loop.length]![0] * z) / 2, 0)

describe('outline of the building', () => {
  const loops = outlines(slabParts)

  it('is one line round the outside and one round each of the two shafts', () => {
    expect(loops.filter((l) => area(l) > 0)).toHaveLength(1)
    const holes = loops.filter((l) => area(l) < 0)
    expect(holes).toHaveLength(2)
    for (const h of holes) expect(-area(h)).toBeCloseTo(3 * 2.925, 1)
  })

  it('encloses exactly the floor slab', () => {
    const covered = pieces(slabParts).reduce((sum, [x0, x1, z0, z1]) => sum + (x1 - x0) * (z1 - z0), 0)
    expect(loops.reduce((sum, l) => sum + area(l), 0)).toBeCloseTo(covered, 3)
  })

  it('moves inwards everywhere, also round the shafts', () => {
    for (const loop of loops)
      for (const [x, z] of inset(loop, 0.1)) {
        expect(covers(slabParts, x, z)).toBe(true)
        // At a corner that sticks into the slab the nearest edge point is the corner itself.
        expect(distanceTo(loops, x, z)).toBeGreaterThan(0.0999)
        expect(distanceTo(loops, x, z)).toBeLessThan(0.1415)
      }
  })

  it('carries a solid wall', () => {
    const kit = new Kit()
    addRing(kit, [[0, 0], [10, 0], [10, 5], [0, 5]], 0, 1, 0, 2, '#fff', { step: 0.7 })
    expect(volume(kit.build())).toBeCloseTo((50 - 24) * 2)
  })
})

describe('parking level', () => {
  const cars = PARKED_CARS.map((c) => ({ cx: c.x, cz: c.z, w: BODIES[c.kind].length, d: BODIES[c.kind].width, turn: c.turn }))
  const box = (c: (typeof cars)[number]) => {
    const p = corners(c)
    const [xs, zs] = [p.map((q) => q.x), p.map((q) => q.z)]
    return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }
  }
  const apart = (a: ReturnType<typeof box>, b: ReturnType<typeof box>, gap: number) =>
    a.x1 + gap < b.x0 || b.x1 + gap < a.x0 || a.z1 + gap < b.z0 || b.z1 + gap < a.z0
  const walls = [...columnBoxes, ...coreBoxes.filter((c) => c.roof).map((c) => c.box)].map((b) => box({ ...b, turn: 0 }))
  const touching = (list: ReturnType<typeof box>[], a: ReturnType<typeof box>) => list.filter((b) => b !== a && !apart(a, b, 0.1))

  it('keeps the cars and motorbikes clear of columns, walls and each other', () => {
    const all = [...cars, ...BIKES.map((b) => ({ cx: b.x, cz: b.z, w: 1.9, d: 0.75, turn: b.turn }))].map(box)
    for (const a of all) expect({ at: a, touches: touching([...walls, ...all], a) }).toEqual({ at: a, touches: [] })
  })

  it('parks every car under the building, in a bay of its own', () => {
    expect(cars.length).toBeGreaterThanOrEqual(8)
    expect(cars.length).toBeLessThanOrEqual(14)
    for (const c of cars) {
      for (const p of corners(c)) expect(covers(slabParts, p.x, p.z)).toBe(true)
      expect(BAYS.filter((b) => Math.hypot(b.x - c.cx, b.z - c.cz) < 0.2)).toHaveLength(1)
    }
  })

  it('draws shared columns once, and hangs the lights from the ceiling', () => {
    STILTS.forEach((a, i) => {
      for (const b of STILTS.slice(i + 1)) expect(Math.hypot(a.cx - b.cx, a.cz - b.cz)).toBeGreaterThan(0.5)
    })
    for (const c of columnBoxes) expect(STILTS.some((s) => Math.hypot(s.cx - c.cx, s.cz - c.cz) < 0.05)).toBe(true)
    for (const f of FITTINGS) expect(covers(slabParts, f.x, f.z)).toBe(true)
  })
})

describe('roof', () => {
  it('keeps tanks and pipes on the slab, clear of its edges and of the lift and stair rooms', () => {
    const spots = [...TANKS.map((t) => [t.x, t.z, t.r] as const), ...VENTS.map(([x, z]) => [x, z, 0.1] as const)]
    for (const [x, z, r] of spots) {
      expect(covers(slabParts, x, z)).toBe(true)
      expect(fromEdge(x, z)).toBeGreaterThan(r + 0.25)
      expect(covers(ROOMS, x, z, r + 0.1)).toBe(false)
    }
  })

  it('starts at the roof slab, with a parapet of safe height', () => {
    expect(BUILDING_HEIGHT + PARAPET + 0.08 - DECK).toBeGreaterThan(1.05)
    const g = buildRoof(false)
    g.computeBoundingBox()
    expect(g.boundingBox!.min.y).toBeCloseTo(BUILDING_HEIGHT, 1)
    expect(g.boundingBox!.max.y).toBeLessThan(BUILDING_HEIGHT + 9)
  })
})

describe('cost', () => {
  it('stays within the triangle budget, cars included', () => {
    for (const [lite, most] of [[false, 70_000], [true, 25_000]] as const) {
      const all = [buildRoof(lite), buildDeck(lite), buildStilt(lite), buildFloor(lite), buildCars(PARKED_CARS, lite)]
      const each = all.map((g) => g.index!.count / 3)
      expect(each.every((n) => n > 0)).toBe(true)
      expect(each.reduce((a, b) => a + b), each.join(' + ')).toBeLessThan(most)
      // No broken numbers.
      for (const g of all) for (const a of Object.values(g.attributes)) expect(a.array.every(Number.isFinite)).toBe(true)
    }
  }, 30_000)
})
