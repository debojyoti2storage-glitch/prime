// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { UnitType } from '../data/schema'
import { isDark } from '../lib/daylight'
import { useUi } from '../state/store'
import { trimmings } from '../three/flatMeshes'
import { Lights } from './Lights'
import { twigTexture } from './shapes'

export function FestiveRoom({ type, open, cut, lite, light }: { type: UnitType; open: boolean; cut: number; lite: boolean; light: (m: THREE.Material) => void }) {
  const evening = useUi((s) => isDark(s.time))
  const made = useMemo(() => trimmings(type, open, cut, lite), [type, open, cut, lite])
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
