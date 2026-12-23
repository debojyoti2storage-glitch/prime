import { useEffect, useLayoutEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { project } from '../data'
import { LOOKS, sunDirection } from '../lib/daylight'
import { needsLiteGraphics } from '../lib/env'
import { useUi } from '../state/store'
import type { CarPlace } from './carShape'
import { Cars } from './cars'
import { GROUND_LOOKS, groundMaterial, groundTexture, noiseTexture, waterMaterial, type GroundKind } from './groundTextures'
import { drawBlocks } from './streetBlocks'
import { drawStreet, haloGeometry, haloMaterial, poolGeometry, softSpot, wireGeometry } from './streetFurniture'
import { groundGeometry, shadeGeometry } from './streetGround'
import { Paint, paintMaterial } from './streetKit'
import { TRAFFIC } from './streetLayout'
import { townGeometry } from './streetTown'
import { far } from './treesLayout'
import { Trees } from './treesView'

const LAID: GroundKind[] = ['grass', 'earth', 'track', 'paver', 'asphalt', 'road']
const CARS: CarPlace[] = TRAFFIC.filter((v) => v.kind === 'car').map((v) => ({ x: v.x, y: 0.03, z: v.z, turn: v.heading > 0 ? 0 : Math.PI, colour: v.colour, kind: v.body ?? 0 }))

/** Everything that has to be released again, made once for each quality. */
function build(lite: boolean) {
  const noise = noiseTexture()
  const spot = softSpot()
  const maps = LAID.map((k) => groundTexture[k](lite))
  const glow = { value: 0 }
  const site = new Paint()
  drawBlocks(site, lite)
  const lights = drawStreet(site, lite)
  const ground = [
    { geometry: groundGeometry('land'), material: groundMaterial(maps[0]!, noise, GROUND_LOOKS.land, lite) },
    ...LAID.map((k, i) => ({ geometry: groundGeometry(k), material: groundMaterial(maps[i]!, noise, GROUND_LOOKS[k], lite) })),
    { geometry: groundGeometry('water'), material: waterMaterial(noise, lite) },
  ]
  const single = {
    site: site.build(),
    town: townGeometry(lite),
    paint: paintMaterial(glow, lite ? null : noise),
    wires: wireGeometry(lite),
    wire: new THREE.LineBasicMaterial({ color: '#23262a', transparent: true, opacity: 0.7 }),
    shade: shadeGeometry(far(lite), sunDirection('day', project.orientation.roadBearing)),
    shadow: new THREE.MeshBasicMaterial({ map: spot, color: '#1a2113', transparent: true, opacity: 0.42, depthWrite: false }),
    pools: poolGeometry(lights.pools),
    pool: new THREE.MeshBasicMaterial({ map: spot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
    halos: haloGeometry(lights.halos),
    halo: haloMaterial(spot),
  }
  const release = [noise, spot, ...maps, ...ground.flatMap((g) => [g.geometry, g.material]), ...Object.values(single)]
  return { ...single, glow, ground, dispose: () => release.forEach((x) => x.dispose()) }
}

/** The rest of the complex, the road and the neighbourhood; site.ts tells where the positions come from. */
export function Surroundings({ lite = needsLiteGraphics() }: { lite?: boolean }) {
  const gl = useThree((s) => s.gl)
  const invalidate = useThree((s) => s.invalidate)
  const time = useUi((s) => s.time)
  const evening = time === 'evening'
  const made = useMemo(() => build(lite), [lite])
  useEffect(() => {
    gl.shadowMap.needsUpdate = true
    invalidate()
    return () => made.dispose()
  }, [made, gl, invalidate])
  useLayoutEffect(() => {
    made.glow.value = LOOKS[time].lamps * 0.75
    invalidate()
  }, [made, time, invalidate])

  return (
    <group>
      <mesh geometry={made.site} material={made.paint} castShadow receiveShadow />
      <Trees lite={lite} />
      <Cars places={CARS} lite={lite} />
      <mesh geometry={made.town} material={made.paint} />
      {made.ground.map((g, i) => (
        <mesh key={i} geometry={g.geometry} material={g.material} receiveShadow />
      ))}
      {evening ? <mesh geometry={made.pools} material={made.pool} /> : <mesh geometry={made.shade} material={made.shadow} />}
      {evening && lite && <points geometry={made.halos} material={made.halo} />}
      <lineSegments geometry={made.wires} material={made.wire} />
    </group>
  )
}
