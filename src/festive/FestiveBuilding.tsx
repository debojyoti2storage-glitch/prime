import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useUi } from '../state/store'
import { BUILDING_HEIGHT, PLATE_L } from '../three/layout'
import { PARAPET } from '../three/roofParts'
import { PILLAR, WALL_Z } from '../three/site'
import { GATE_TREE, PILLARS, balconyGarlands, buildingLights, palmLights, streetLine } from './building'
import { Lights } from './Lights'
import { BULBS, Trimmings, solidsOf, starsOf, twigTexture, type Dots } from './shapes'

export const GREETING = 'Merry Christmas & Happy New Year'

/** The greeting on a clear ground: letters of light in the evening, red ones with a white edge by day. */
function sign(evening: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 2048
  c.height = 256
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.font = 'italic 700 118px Georgia, "Times New Roman", serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  if (evening) {
    g.shadowColor = '#ff9d2e'
    g.shadowBlur = 26
    g.fillStyle = '#ffe0a3'
    for (let i = 0; i < 2; i++) g.fillText(GREETING, 1024, 132, 1990)
    g.shadowBlur = 0
  } else {
    g.strokeStyle = '#fffaf0'
    g.lineWidth = 14
    g.lineJoin = 'round'
    g.strokeText(GREETING, 1024, 132, 1990)
  }
  g.fillStyle = evening ? '#fff6e0' : '#b3131f'
  g.fillText(GREETING, 1024, 132, 1990)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Lights, trees and a greeting outside. Shown with the whole building only: a chosen floor lifts the ones above it away. */
export function FestiveBuilding({ lite }: { lite: boolean }) {
  const evening = useUi((s) => s.time === 'evening')
  const lights = useMemo(() => {
    const { balconies, roof, drops } = buildingLights()
    const many = [...balconies, ...roof].map((at, i): Dots => ({ at, colour: BULBS[i % BULBS.length]! }))
    return [...many, ...[...drops, ...palmLights()].map((at): Dots => ({ at, colour: '#ffd79c' }))]
  }, [])
  const made = useMemo(() => {
    const t = new Trimmings(9)
    const road = { x: 0, z: 1 }
    t.tree(GATE_TREE.x, 0, GATE_TREE.z, GATE_TREE.r, GATE_TREE.h, { density: lite ? 1.6 : 2.6, basket: false, bulbs: 260 })
    const { wall, arch } = streetLine()
    for (const { from, to } of wall) {
      t.garland(from, to, 0.42, 0.2, road, true)
      t.bow([from[0], from[1] + 0.02, from[2] + 0.2], 0.62, road)
    }
    // The gateway: a thick arch from pillar to pillar, garlands down the pillars, a wreath and a soldier on each.
    arch.slice(1).forEach((p, i) => t.garland(arch[i]!, p, 0, 0.42, road, true))
    const top = arch[7]!
    t.bow([top[0], top[1] - 0.1, top[2] + 0.4], 1.7, road)
    const face = WALL_Z + PILLAR.d / 2
    for (const x of PILLARS) {
      for (const side of [-1, 1]) t.garland([x + side * PILLAR.w * 0.46, PILLAR.h + 0.1, face + 0.06], [x + side * PILLAR.w * 0.46, 0.3, face + 0.06], 0, 0.16, road, true)
      t.garland([x - PILLAR.w * 0.46, PILLAR.h + 0.1, face + 0.06], [x + PILLAR.w * 0.46, PILLAR.h + 0.1, face + 0.06], 0.3, 0.18, road, true)
      t.wreath([x, PILLAR.h * 0.66, face + 0.14], 0.6, road, 0.13)
      t.soldier([x, 0.15, face + 0.5], 1.15, road)
    }
    const stars = [...t.stars, { at: [top[0], top[1] + 1.1, top[2]] as [number, number, number], r: 0.75 }, { at: [0, BUILDING_HEIGHT + PARAPET + 5.2, PLATE_L / 2 - 0.4] as [number, number, number], r: 1.5 }]
    // The same garland on every balcony, in simpler shapes.
    const far = new Trimmings(3)
    far.plain = true
    for (const { ends, out } of balconyGarlands()) {
      far.garland(ends[0], ends[1], 0.26, 0.17, out, true, false)
      far.garland(ends[1], ends[2], 0.26, 0.17, out, true, false)
      for (const [x, y, z] of ends) far.bow([x + out.x * 0.12, y + 0.02, z + out.z * 0.12], 0.42, out)
    }
    return { twigs: [t.twigs.build(), far.twigs.build()], solids: [solidsOf(t, lite), solidsOf(far, true)], stars: starsOf(stars), lights: t.lights }
  }, [lite])
  const paint = useMemo(() => {
    const map = twigTexture()
    return {
      map,
      twigs: new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.28, side: THREE.DoubleSide }),
      solids: new THREE.MeshLambertMaterial({ vertexColors: true }),
      stars: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc95c').multiplyScalar(1.3) }),
    }
  }, [])
  const letters = useMemo(() => sign(evening), [evening])
  useEffect(() => () => letters.dispose(), [letters])
  useEffect(() => () => {
    for (const g of [...made.twigs, ...made.solids]) g?.dispose()
    made.stars?.dispose()
  }, [made])
  useEffect(() => () => Object.values(paint).forEach((p) => p.dispose()), [paint])
  return (
    <group name="festive">
      {made.twigs.map((g, i) => <mesh key={i} geometry={g} material={paint.twigs} />)}
      {made.solids.map((g, i) => g && <mesh key={i} geometry={g} material={paint.solids} />)}
      {made.stars && <mesh geometry={made.stars} material={paint.stars} />}
      <mesh position={[0, BUILDING_HEIGHT + PARAPET + 1.9, PLATE_L / 2 - 0.4]}>
        <planeGeometry args={[25, 3.125]} />
        <meshBasicMaterial map={letters} transparent depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <Lights lights={lights} size={evening ? 1.9 : 0.9} strength={evening ? 1.7 : 1} />
      <Lights lights={made.lights} size={evening ? 1.2 : 0.6} strength={evening ? 1.6 : 1} />
    </group>
  )
}
