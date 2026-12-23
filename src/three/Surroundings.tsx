import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { LOOKS, isLit } from '../lib/daylight'
import { useUi } from '../state/store'
import { DARK_GLASS, glowing, windowColour } from './lamps'
import { FLOOR_H, GROUND_H } from './layout'
import { FIELD, GREEN_PLOT, HOUSES, MEADOWS, PONDS, RAILWAY, RIVER, RUBBLE, SHEDS, type House } from './neighbourhood'
import {
  BLOCKS, DRIVES, GATE, GATE_LEAVES, LAWN, PALMS, PAVING, PILLAR, ROAD, SIDE_ROAD, TREES, WALLS, WALL_HEIGHT, WALL_Z, blockVolumes, type Point,
} from './site'
import { GROUND } from './textures'

// The other blocks: greys only, so that our building is the one with colour.
const GREY = '#c3c5c7'
const GREY_LINE = '#d6d7d8'
const SHOP_TRIM = '#e6e6e4'

const WALL = '#e4e2da'
const STONE = '#b29f80'
const STONE_CAP = '#c2b194'
const GREEN = '#2f7d4a'
const GREEN_LIGHT = '#4a9a64'

interface SiteBox {
  x: number
  y: number
  z: number
  w: number
  h: number
  d: number
  turn: number
  colour: string
}

/** Evenly spaced positions along a wall, about `step` apart, clear of the corners. */
function spread(length: number, step: number): number[] {
  const n = Math.max(1, Math.floor((length - 0.8) / step))
  return Array.from({ length: n }, (_, i) => (i + 0.5 - n / 2) * step)
}

type Pane = Omit<SiteBox, 'colour'> & { day: string; evening: string }

/** Everything box-shaped on the site, drawn in one go, and its windows, which can glow. */
function siteBoxes(): { solid: SiteBox[]; panes: Pane[] } {
  const out: SiteBox[] = []
  const panes: Pane[] = []
  const pane = (x: number, bottom: number, z: number, w: number, h: number, d: number, turn: number, lit: boolean, day = '#94999d') =>
    panes.push({ x, y: bottom + h / 2, z, w, h, d, turn, day, evening: windowColour(panes.length, true, lit) })
  const add = (x: number, bottom: number, z: number, w: number, h: number, d: number, colour: string, turn = 0) =>
    out.push({ x, y: bottom + h / 2, z, w, h, d, turn, colour })

  for (const b of BLOCKS) {
    blockVolumes(b).forEach((v, part) => {
      // Parts of one block overlap; a small step in height keeps their roofs from flickering.
      const height = GROUND_H + b.floors * FLOOR_H + 0.9 - part * 0.12
      add(v.cx, 0, v.cz, v.w, height, v.d, GREY, v.turn)
      const [cos, sin] = [Math.cos(v.turn), Math.sin(v.turn)]
      for (let f = 1; f <= b.floors; f++) {
        const y = GROUND_H + (f - 1) * FLOOR_H
        add(v.cx, y - 0.12 - part * 0.004, v.cz, v.w + 0.24, 0.24, v.d + 0.24, GREY_LINE, v.turn)
        // One box right through the block gives the windows of two opposite walls.
        for (const s of spread(v.w, 3.1)) pane(v.cx + s * cos, y + 0.95, v.cz + s * sin, 1.5, 1.25, v.d + 0.1, v.turn, isLit(`${b.number}/${f}/${part}`, panes.length))
        for (const s of spread(v.d, 3.4)) pane(v.cx - s * sin, y + 0.95, v.cz + s * cos, v.w + 0.1, 1.25, 1.4, v.turn, isLit(`${b.number}/${f}/${part}`, panes.length))
      }
    })
    add(b.centre.x, 0, b.centre.z, 5, GROUND_H + b.floors * FLOOR_H + 3.2, 4, GREY, b.turn)

    for (const s of b.shops ?? []) {
      add(s.x, 0, s.z + 0.6, s.w + 0.5, 0.15, 1.2, GREY_LINE) // step
      pane(s.x, 0.15, s.z, s.w, 2.15, 0.2, 0, true, '#5a656c')
      for (const m of [-0.5, -1 / 6, 1 / 6, 0.5]) add(s.x + m * s.w, 0.15, s.z, m === 0.5 || m === -0.5 ? 0.22 : 0.07, 2.15, 0.34, SHOP_TRIM)
      add(s.x, 2.3, s.z, s.w + 0.2, 0.62, 0.5, SHOP_TRIM) // name board, left blank
      add(s.x, 2.98, s.z + 0.75, s.w + 0.5, 0.1, 1.5, GREY_LINE) // canopy
    }
  }

  // Boundary wall with green posts and a coping.
  for (const w of WALLS) {
    const along = w.w > w.d
    const long = Math.max(w.w, w.d)
    add(w.cx, 0, w.cz, w.w, WALL_HEIGHT, w.d, WALL)
    add(w.cx, WALL_HEIGHT, w.cz, w.w + (along ? 0 : 0.14), 0.1, w.d + (along ? 0.14 : 0), STONE_CAP)
    const posts = Math.max(1, Math.round(long / 4))
    for (let i = 0; i <= posts; i++) {
      const s = (i / posts - 0.5) * (long - 0.4)
      add(w.cx + (along ? s : 0), 0, w.cz + (along ? 0 : s), 0.4, WALL_HEIGHT + 0.25, 0.42, GREEN)
    }
  }

  // Main gate: two stone pillars with stepped caps, and green gates standing open inwards.
  for (const side of [-1, 1]) {
    const x = GATE.x + side * (GATE.width / 2 + PILLAR.w / 2)
    add(x, 0, WALL_Z, PILLAR.w + 0.24, 0.5, PILLAR.d + 0.24, STONE_CAP)
    add(x, 0, WALL_Z, PILLAR.w, PILLAR.h, PILLAR.d, STONE)
    add(x, PILLAR.h - 0.95, WALL_Z, PILLAR.w + 0.2, 0.18, PILLAR.d + 0.2, STONE_CAP)
    add(x, PILLAR.h - 0.25, WALL_Z, PILLAR.w + 0.4, 0.25, PILLAR.d + 0.4, STONE)
    add(x, PILLAR.h, WALL_Z, PILLAR.w + 0.8, 0.3, PILLAR.d + 0.8, STONE_CAP)
  }
  for (const g of GATE_LEAVES) {
    const [cos, sin] = [Math.cos(g.turn), Math.sin(g.turn)]
    add(g.cx, 0.2, g.cz, g.w, 2.2, g.d - 0.04, GREEN, g.turn)
    for (const y of [0.15, 1.2, 2.3]) add(g.cx, y, g.cz, g.w, 0.12, g.d + 0.04, GREEN_LIGHT, g.turn)
    for (const s of [-0.5, -0.17, 0.17, 0.5]) add(g.cx + s * (g.w - 0.1) * cos, 0.15, g.cz + s * (g.w - 0.1) * sin, 0.12, 2.27, g.d + 0.05, GREEN_LIGHT, g.turn)
  }
  return { solid: out, panes }
}

/** The houses and sheds round about: walls, a roof, and one lit window here and there. Plain on purpose. */
function townBoxes(): { solid: SiteBox[]; panes: Pane[] } {
  const solid: SiteBox[] = []
  const panes: Pane[] = []
  const walls = ['#ddd6c9', '#d2ccc2', '#e2dccf', '#cfc6b8']
  const put = (h: House, i: number, eaves: number) => {
    solid.push({ x: h.cx, y: h.h / 2, z: h.cz, w: h.w, h: h.h, d: h.d, turn: h.turn, colour: walls[i % walls.length]! })
    solid.push({ x: h.cx, y: h.h + 0.15, z: h.cz, w: h.w + eaves, h: 0.3, d: h.d + eaves, turn: h.turn, colour: h.roof })
  }
  SHEDS.forEach((h, i) => put(h, i, 0.6))
  HOUSES.forEach((h, i) => {
    put(h, i, 0.7)
    panes.push({ x: h.cx, y: 1.7, z: h.cz, w: h.w * 0.3, h: 1.1, d: h.d + 0.1, turn: h.turn, day: '#7b8288', evening: windowColour(i, true, isLit(`house ${i}`, 0)) })
  })
  // Railway: two rails for each track, and the masts of the overhead line across all four.
  const side = (k: number) => (k - (RAILWAY.tracks - 1) / 2) * RAILWAY.spacing
  for (let k = 0; k < RAILWAY.tracks; k++)
    for (const g of [-0.84, 0.84]) solid.push({ x: 0, y: 0.32, z: RAILWAY.z + side(k) + g, w: 1000, h: 0.16, d: 0.12, turn: 0, colour: '#6d6a68' })
  for (let i = -6; i <= 6; i++) {
    const x = RAILWAY.firstMast + i * RAILWAY.mastStep
    const reach = RAILWAY.width / 2 - 0.6
    for (const e of [-1, 1]) solid.push({ x, y: 3.6, z: RAILWAY.z + e * reach, w: 0.3, h: 7.2, d: 0.3, turn: 0, colour: '#8d9296' })
    solid.push({ x, y: 7, z: RAILWAY.z, w: 0.25, h: 0.4, d: reach * 2, turn: 0, colour: '#8d9296' })
  }
  return { solid, panes }
}

/** Flat pieces of ground. y keeps them a few centimetres apart, or they would flicker from far away. */
function ground(shapes: Point[][]): THREE.Shape[] {
  return shapes.map((points) => new THREE.Shape(points.map((p) => new THREE.Vector2(p.x, -p.z))))
}

/** Dashes of the middle line and the two edge lines of New Chord Road: x, z, length, width. */
const ROAD_MARKS: [number, number, number, number][] = [
  ...Array.from({ length: 50 }, (_, i): [number, number, number, number] => [(i - 24.5) * 8, ROAD.z, 4, 0.22]),
  ...[-1, 1].map((side): [number, number, number, number] => [0, ROAD.z + side * (ROAD.width / 2 - 0.6), 700, 0.16]),
]

const FRONDS = 9
const TREE_BLOBS: [number, number, number, number][] = [
  [0, 5.3, 0, 1],
  [1.3, 4.6, 0.5, 0.72],
  [-1, 4.7, -0.9, 0.76],
]

/** A palm leaf: a strip along +x that rises a little, then hangs. */
function frondGeometry(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(2.7, 0.7, 6, 2)
  g.rotateX(-Math.PI / 2)
  const p = g.attributes.position!
  for (let i = 0; i < p.count; i++) {
    const t = (p.getX(i) + 1.35) / 2.7
    const side = p.getZ(i)
    p.setXYZ(i, t * 2.4, 0.9 * t - 1.9 * t * t - Math.abs(side) * 0.6, side * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)))
  }
  g.computeVertexNormals()
  return g
}

type Place = (o: THREE.Object3D, i: number) => string | void

/** Writes position, size and optional colour of every instance. */
function write(mesh: THREE.InstancedMesh | null, place: Place) {
  if (!mesh) return
  const o = new THREE.Object3D()
  const c = new THREE.Color()
  for (let i = 0; i < mesh.count; i++) {
    const colour = place(o, i)
    o.updateMatrix()
    mesh.setMatrixAt(i, o.matrix)
    if (colour) mesh.setColorAt(i, c.set(colour))
  }
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  mesh.computeBoundingSphere()
}

const LEAVES = ['#7c9f68', '#71955f', '#89a873', '#6a8d5b']

interface FlatProps {
  y: number
  x?: number
  z?: number
  turn?: number
  /** Either ready shapes, or the width and depth of a plain rectangle. */
  shapes?: THREE.Shape[]
  plane?: [number, number]
  map?: THREE.Texture
  colour?: string
  /** Above 1 lightens a surface that shares its pattern with a darker one. */
  tint?: number
  shine?: number
}

/** One layer of ground. Patterns are laid in metres, whatever the size of the piece. */
function Flat({ y, x = 0, z = 0, turn = 0, shapes, plane, map, colour = '#ffffff', tint = 1, shine = 1 }: FlatProps) {
  const ref = useRef<THREE.BufferGeometry>(null)
  const size = plane?.join('x')
  useLayoutEffect(() => {
    // A plain rectangle comes with a pattern stretched over all of it; shapes already count in metres.
    const g = ref.current
    if (!g || !plane) return
    const { position, uv } = g.attributes
    for (let i = 0; i < uv!.count; i++) uv!.setXY(i, position!.getX(i), position!.getY(i))
    uv!.needsUpdate = true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size])
  return (
    <mesh rotation={[-Math.PI / 2, 0, turn]} position={[x, y, z]} receiveShadow>
      {shapes ? <shapeGeometry args={[shapes]} /> : <planeGeometry ref={ref} args={plane} />}
      <meshStandardMaterial map={map ?? null} color={new THREE.Color(colour).multiplyScalar(tint)} roughness={shine} />
    </mesh>
  )
}

/** The rest of the complex and the road; see site.ts for where the positions come from. */
export function Surroundings() {
  const gl = useThree((s) => s.gl)
  const invalidate = useThree((s) => s.invalidate)
  const time = useUi((s) => s.time)
  const { boxes, town, panes } = useMemo(() => {
    const site = siteBoxes()
    const round = townBoxes()
    return { boxes: site.solid, town: round.solid, panes: [...site.panes, ...round.panes] }
  }, [])
  const glow = useMemo(() => ({ value: 0 }), [])
  const glassLook = useMemo(() => glowing(glow), [glow])
  const far = useMemo(() => ({ field: ground([FIELD, RUBBLE]), green: ground([GREEN_PLOT, ...MEADOWS]), water: ground([...PONDS, RIVER]) }), [])
  const surface = useMemo(() => ({ asphalt: GROUND.asphalt(), paver: GROUND.paver(), grass: GROUND.grass(), earth: GROUND.earth() }), [])
  useEffect(() => () => Object.values(surface).forEach((t) => t.dispose()), [surface])
  const paving = useMemo(() => ground([PAVING]), [])
  const lawn = useMemo(() => ground([LAWN]), [])
  const drives = useMemo(() => ground(DRIVES), [])
  const frond = useMemo(() => frondGeometry(), [])
  // Handed to the mesh ready-made, so it is ours to release.
  useEffect(() => () => frond.dispose(), [frond])

  const boxesRef = useRef<THREE.InstancedMesh>(null)
  const townRef = useRef<THREE.InstancedMesh>(null)
  const panesRef = useRef<THREE.InstancedMesh>(null)
  const marks = useRef<THREE.InstancedMesh>(null)
  const trunks = useRef<THREE.InstancedMesh>(null)
  const crowns = useRef<THREE.InstancedMesh>(null)
  const palmTrunks = useRef<THREE.InstancedMesh>(null)
  const fronds = useRef<THREE.InstancedMesh>(null)

  useLayoutEffect(() => {
    const put = (o: THREE.Object3D, b: Omit<SiteBox, 'colour'>) => {
      o.position.set(b.x, b.y, b.z)
      o.rotation.set(0, -b.turn, 0)
      o.scale.set(b.w, b.h, b.d)
    }
    for (const [ref, list] of [[boxesRef, boxes], [townRef, town]] as const)
      write(ref.current, (o, i) => {
        put(o, list[i]!)
        return list[i]!.colour
      })
    write(panesRef.current, (o, i) => {
      put(o, panes[i]!)
      return DARK_GLASS
    })
    write(marks.current, (o, i) => {
      const [x, z, w, d] = ROAD_MARKS[i]!
      o.position.set(x, 0.09, z)
      o.rotation.set(-Math.PI / 2, 0, 0)
      o.scale.set(w, d, 1)
    })
    write(trunks.current, (o, i) => {
      const t = TREES[i]!
      o.position.set(t.x, 2 * t.s, t.z)
      o.scale.setScalar(t.s)
    })
    write(crowns.current, (o, i) => {
      const tree = Math.floor(i / TREE_BLOBS.length)
      const t = TREES[tree]!
      const [x, y, z, s] = TREE_BLOBS[i % TREE_BLOBS.length]!
      const a = tree * 2.4
      o.position.set(t.x + (x * Math.cos(a) - z * Math.sin(a)) * t.s, y * t.s, t.z + (x * Math.sin(a) + z * Math.cos(a)) * t.s)
      o.rotation.set(0, a, 0)
      o.scale.set(s * t.s, s * t.s * 0.86, s * t.s)
      return LEAVES[tree % LEAVES.length]
    })
    write(palmTrunks.current, (o, i) => {
      const p = PALMS[i]!
      o.position.set(p.x, p.h / 2, p.z)
      o.scale.set(1, p.h, 1)
    })
    write(fronds.current, (o, i) => {
      const p = PALMS[Math.floor(i / FRONDS)]!
      const k = i % FRONDS
      o.position.set(p.x, p.h - 0.05, p.z)
      o.rotation.set(0, (k / FRONDS) * Math.PI * 2 + p.x, k % 2 ? 0.45 : 0.05, 'YXZ')
    })
    gl.shadowMap.needsUpdate = true
    invalidate()
  }, [boxes, town, panes, gl, invalidate])

  useLayoutEffect(() => {
    const mesh = panesRef.current
    if (!mesh) return
    const c = new THREE.Color()
    panes.forEach((p, i) => mesh.setColorAt(i, c.set(time === 'evening' ? p.evening : p.day)))
    mesh.instanceColor!.needsUpdate = true
    glow.value = LOOKS[time].lamps * 0.9
    invalidate()
  }, [panes, time, glow, invalidate])

  return (
    <group>
      {/* Open land, then the ground of the neighbourhood */}
      <Flat y={-0.2} plane={[2400, 2400]} colour="#aebb90" />
      <Flat y={-0.16} shapes={far.green} map={surface.grass} colour="#dfe6cf" />
      <Flat y={-0.16} shapes={far.field} map={surface.earth} />
      <Flat y={-0.14} shapes={far.water} colour="#8ba3a6" shine={0.25} />
      <Flat y={-0.1} z={RAILWAY.z} plane={[1000, RAILWAY.width]} map={surface.asphalt} colour="#c9bdb4" tint={1.15} />
      {/* Paved ground of the complex, its internal roads and its lawn */}
      <Flat y={0} shapes={paving} map={surface.paver} />
      <Flat y={0.05} shapes={drives} map={surface.asphalt} colour="#ffffff" tint={1.45} />
      <Flat y={0.07} shapes={lawn} map={surface.grass} />
      {/* New Chord Road with its earth shoulders and its lines, and Uttarpara Road */}
      <Flat y={-0.07} z={ROAD.z} plane={[1000, ROAD.width + 4]} map={surface.earth} />
      <Flat y={0.02} z={ROAD.z} plane={[1000, ROAD.width]} map={surface.asphalt} />
      <Flat y={-0.03} x={SIDE_ROAD.x} z={SIDE_ROAD.z} turn={SIDE_ROAD.turn} plane={[SIDE_ROAD.width, SIDE_ROAD.length]} map={surface.asphalt} />
      <instancedMesh ref={marks} args={[undefined, undefined, ROAD_MARKS.length]}>
        <planeGeometry args={[1, 1]} />
        <meshStandardMaterial color="#efece2" roughness={0.9} />
      </instancedMesh>

      <instancedMesh ref={townRef} args={[undefined, undefined, town.length]} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={panesRef} args={[undefined, undefined, panes.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.35} {...glassLook} />
      </instancedMesh>
      <instancedMesh ref={boxesRef} args={[undefined, undefined, boxes.length]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={trunks} args={[undefined, undefined, TREES.length]} castShadow>
        <cylinderGeometry args={[0.16, 0.26, 4, 6]} />
        <meshStandardMaterial color="#7a6250" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={crowns} args={[undefined, undefined, TREES.length * TREE_BLOBS.length]} castShadow>
        <icosahedronGeometry args={[2, 1]} />
        <meshStandardMaterial roughness={1} />
      </instancedMesh>
      <instancedMesh ref={palmTrunks} args={[undefined, undefined, PALMS.length]} castShadow>
        <cylinderGeometry args={[0.13, 0.22, 1, 7]} />
        <meshStandardMaterial color="#8b7f70" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={fronds} args={[frond, undefined, PALMS.length * FRONDS]} castShadow>
        <meshStandardMaterial color="#5f8a4c" roughness={0.9} side={THREE.DoubleSide} />
      </instancedMesh>
    </group>
  )
}
