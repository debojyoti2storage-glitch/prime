import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { getType } from '../src/data'
import { roomRect } from '../src/lib/geometry'
import { fitScale, lineStart, placeTags, tagSides, type Point, type TagPlace } from '../src/lib/roomTags'

const TAG = { w: 116, h: 44 }
const VIEW = { left: 0, top: 0, right: 1440, bottom: 900 }

/** The tags of a flat as a camera sees them that turns and tilts around it. */
function seen(typeId: '3BHK' | '2BHK', turn: number, tilt: number) {
  const rooms = getType(typeId).rooms.filter((r) => r.kind !== 'passage').map((r) => {
    const b = roomRect(r)
    return { id: r.id, x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 }
  })
  const all = getType(typeId).rooms.map(roomRect)
  const flat = {
    minX: Math.min(...all.map((r) => r.minX)),
    maxX: Math.max(...all.map((r) => r.maxX)),
    minZ: Math.min(...all.map((r) => r.minZ)),
    maxZ: Math.max(...all.map((r) => r.maxZ)),
  }
  const centre = new THREE.Vector3((flat.minX + flat.maxX) / 2, 0, (flat.minZ + flat.maxZ) / 2)
  const camera = new THREE.PerspectiveCamera(34, 1440 / 900, 0.5, 200)
  camera.position.setFromSphericalCoords(26, THREE.MathUtils.degToRad(tilt), THREE.MathUtils.degToRad(turn)).add(centre)
  camera.lookAt(centre)
  camera.updateMatrixWorld()
  const screen = (x: number, y: number, z: number): Point => {
    const v = new THREE.Vector3(x, y, z).project(camera)
    return { x: ((v.x + 1) / 2) * 1440, y: ((1 - v.y) / 2) * 900 }
  }
  const outline = [flat.minX, flat.maxX].flatMap((x) => [flat.minZ, flat.maxZ].flatMap((z) => [screen(x, 0, z), screen(x, 1.4, z)]))
  const sides = tagSides(rooms, flat).map((s) => ({
    wall: s.wall.map((p) => screen(p.x, 0, p.z)) as [Point, Point],
    rooms: s.rooms.map((r) => ({ id: r.id, at: screen(r.x, 1, r.z) })),
  }))
  return { outline, sides, tags: placeTags({ outline, sides, tag: TAG, gap: 12, view: VIEW }) }
}

const turns = Array.from({ length: 72 }, (_, i) => i * 5)
const tilts = [5, 20, 27, 45, 60, 71]
const each = (check: (s: ReturnType<typeof seen>, name: string) => void) => {
  for (const type of ['3BHK', '2BHK'] as const) for (const turn of turns) for (const tilt of tilts) check(seen(type, turn, tilt), `${type}, turned ${turn}, tilted ${tilt}`)
}

/** Whether two sloping shapes stay apart along some direction square to an edge. */
const hull = (points: Point[]) => {
  const p = [...points].sort((a, b) => a.x - b.x || a.y - b.y)
  const half = (list: Point[]) => list.reduce<Point[]>((h, c) => {
    while (h.length > 1 && (h.at(-1)!.x - h.at(-2)!.x) * (c.y - h.at(-2)!.y) - (h.at(-1)!.y - h.at(-2)!.y) * (c.x - h.at(-2)!.x) <= 0) h.pop()
    return [...h, c]
  }, []).slice(0, -1)
  return [...half(p), ...half(p.reverse())]
}
const box = (t: TagPlace): Point[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => ({ x: t.x + (x! * TAG.w) / 2, y: t.y + (y! * TAG.h) / 2 }))
const apart = (a: Point[], b: Point[]) =>
  [a, b].some((shape) => shape.some((p, i) => {
    const q = shape[(i + 1) % shape.length]!
    const n = { x: p.y - q.y, y: q.x - p.x }
    const along = (s: Point[]) => s.map((v) => v.x * n.x + v.y * n.y)
    return Math.max(...along(a)) <= Math.min(...along(b)) + 0.01 || Math.max(...along(b)) <= Math.min(...along(a)) + 0.01
  }))
const cross = (a: Point, b: Point, c: Point, d: Point) => {
  const side = (p: Point, q: Point, r: Point) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x))
  return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b)
}

describe('room names around a flat seen from above', () => {
  it('gives every room one tag, half of them on each long side', () => {
    expect(tagSides([{ id: 'a', x: 1, z: 1 }, { id: 'b', x: 1, z: 5 }, { id: 'c', x: 8, z: 1 }], { minX: 0, maxX: 10, minZ: 0, maxZ: 6 }).map((s) => s.rooms.map((r) => r.id))).toEqual([['a', 'c'], ['b']])
    for (const [type, count] of [['3BHK', [4, 4]], ['2BHK', [3, 4]]] as const) expect(seen(type, 0, 27).sides.map((s) => s.rooms.length)).toEqual(count)
  })

  it('stands clear of the flat however it is turned', () => {
    each(({ outline, tags }, name) => {
      const flat = hull(outline)
      for (const [id, t] of tags) expect(apart(box(t), flat), `${id}: ${name}`).toBe(true)
    })
  })

  it('never covers one name with another, and no lines cross', () => {
    each(({ sides, tags }, name) => {
      const list = sides.flatMap((s) => s.rooms.map((r) => ({ id: r.id, at: r.at, tag: tags.get(r.id)! })))
      list.forEach((a, i) => list.slice(i + 1).forEach((b) => {
        expect(apart(box(a.tag), box(b.tag)), `${a.id} and ${b.id}: ${name}`).toBe(true)
        expect(cross(a.at, lineStart(a.tag, TAG, a.at), b.at, lineStart(b.tag, TAG, b.at)), `lines of ${a.id} and ${b.id}: ${name}`).toBe(false)
      }))
    })
  })

  it('moves smoothly with the flat, without jumping', () => {
    for (let turn = 0; turn < 360; turn += 1) {
      const [now, next] = [seen('3BHK', turn, 27).tags, seen('3BHK', turn + 1, 27).tags]
      for (const [id, t] of now) expect(Math.hypot(next.get(id)!.x - t.x, next.get(id)!.y - t.y), `${id} at ${turn}`).toBeLessThan(24)
    }
  })

  it('stays inside the screen when there is little room', () => {
    const wall: [Point, Point] = [{ x: 0, y: 300 }, { x: 390, y: 300 }]
    const rooms = [10, 60, 380].map((x, i) => ({ id: `${i}`, at: { x, y: 200 } }))
    const tags = placeTags({ outline: [{ x: 0, y: 100 }, ...wall, { x: 390, y: 100 }], sides: [{ wall, rooms }], tag: { w: 90, h: 36 }, gap: 10, view: { left: 6, top: 0, right: 384, bottom: 800 } })
    const x = rooms.map((r) => tags.get(r.id)!.x)
    expect(x[0]! - 45).toBeGreaterThanOrEqual(6)
    expect(x[2]! + 45).toBeLessThanOrEqual(384)
    expect(x[1]! - x[0]!).toBeGreaterThanOrEqual(90)
  })

  it('leaves room for flat and names at every turn, on a phone too', () => {
    const phone = { tag: { w: 62, h: 50 }, gap: 8, room: { w: 378, h: 560 } }
    for (const flat of [{ w: 10.9, h: 7.4 }, { w: 9.2, h: 8.3 }, { w: 7.4, h: 10.9 }])
      for (let deg = 0; deg < 180; deg += 5) {
        const turn = (deg * Math.PI) / 180
        const scale = fitScale({ flat, turn, ...phone })
        const names = 2 * 70 * Math.abs(flat.w >= flat.h ? Math.sin(turn) : Math.cos(turn))
        expect(scale * (flat.w * Math.abs(Math.cos(turn)) + flat.h * Math.abs(Math.sin(turn))) + names).toBeLessThanOrEqual(378.01)
        expect(scale).toBeGreaterThan(20)
      }
  })

  it('starts the line at the edge of the name', () => {
    expect(lineStart({ x: 100, y: 100 }, { w: 80, h: 40 }, { x: 100, y: 300 })).toEqual({ x: 100, y: 120 })
    expect(lineStart({ x: 100, y: 100 }, { w: 80, h: 40 }, { x: 0, y: 100 })).toEqual({ x: 60, y: 100 })
  })
})
