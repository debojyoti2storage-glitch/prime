import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { UnitType } from '../data/schema'
import { useUi } from '../state/store'
import { Lights } from './Lights'
import { festiveRoom } from './room'
import { Trimmings, solidsOf, starsOf, twigTexture } from './shapes'

/** Trees, garlands, wreaths and strings of light in one flat. `light` gives a material the light of the rooms. */
export function FestiveRoom({ type, open, cut, lite, light }: { type: UnitType; open: boolean; cut: number; lite: boolean; light: (m: THREE.Material) => void }) {
  const evening = useUi((s) => s.time === 'evening')
  const made = useMemo(() => {
    const { trees, garlands, threads, wreaths, hangers, poinsettias, planters } = festiveRoom(type)
    const t = new Trimmings(5)
    for (const { x, z, r, h } of trees) t.tree(x, 0.015, z, r, h, { bulbs: h > 1.4 ? 130 : 45 })
    for (const g of garlands) t.garland(g.from, g.to, g.sag, g.thick, g.out, g.baubles)
    for (const { at, drop, turn } of hangers) {
      t.stars.push({ at: [at[0], at[1] - drop - 0.06, at[2]], r: 0.075, turn })
      t.lights.push({ at: [at[0] + Math.sin(turn) * 0.03, at[1] - drop - 0.06, at[2] + Math.cos(turn) * 0.03], colour: '#ffbf5e' })
      t.cord(at, drop)
    }
    for (const { at, s } of poinsettias) t.poinsettia(at, s)
    // Seen from above, the walls end below these.
    if (!open || cut > 1.8) {
      for (const w of wreaths) t.wreath(w.at, w.r, w.out)
      for (const { at } of planters) t.planter(at)
      for (const { at, drop } of threads) t.thread(at, drop)
    }
    return { twigs: t.twigs.build(), solids: solidsOf(t, lite), stars: starsOf(t.stars), lights: t.lights }
  }, [type, open, cut, lite])
  const paint = useMemo(() => {
    const map = twigTexture()
    const Kind = lite ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial
    const twigs = new Kind({ map, vertexColors: true, alphaTest: 0.28, side: THREE.DoubleSide })
    const solids = new Kind({ vertexColors: true, ...(lite ? {} : { roughness: 0.28, metalness: 0.25 }) })
    light(twigs)
    light(solids)
    return { twigs, solids, stars: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf70').multiplyScalar(1.3) }), map }
  }, [lite, light])
  useEffect(() => () => {
    made.twigs.dispose()
    made.solids?.dispose()
    made.stars?.dispose()
  }, [made])
  useEffect(() => () => Object.values(paint).forEach((p) => p.dispose()), [paint])
  return (
    <group name="festive">
      <mesh geometry={made.twigs} material={paint.twigs} castShadow receiveShadow />
      {made.solids && <mesh geometry={made.solids} material={paint.solids} castShadow receiveShadow />}
      {made.stars && <mesh geometry={made.stars} material={paint.stars} />}
      <Lights lights={made.lights} size={evening ? 0.13 : 0.09} strength={evening ? 1.8 : 1.3} />
    </group>
  )
}
