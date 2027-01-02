// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { LOOKS, isDark } from '../lib/daylight'
import { needsLiteGraphics } from '../lib/env'
import { useUi } from '../state/store'
import { SIGN, hidesOurs, signTexture } from './block7'
import { SHED_CARS } from './carShed'
import { Cars } from './cars'
import { GROUND_LOOKS, groundMaterial, groundTexture, noiseTexture, waterMaterial } from './groundTextures'
import { signGeometry, signTexture as gateSigns } from './gatePost'
import { BAY_CARS } from './grounds'
import { kept } from './keptShapes'
import { boardGeometry, boardTexture, glassGeometry } from './shops'
import { BLOCKS, MALL } from './site'
import { haloGeometry, haloMaterial, poolGeometry, softSpot } from './streetFurniture'
import { paintMaterial } from './streetKit'
import { CARS, LAID, buildStreet } from './streetShapes'
import { DANGER, dangerTexture } from './substation'
import { Trees } from './treesView'

function build(lite: boolean) {
  const noise = noiseTexture()
  const spot = softSpot()
  const maps = LAID.map((k) => groundTexture[k](lite))
  const glow = { value: 0 }
  const shapes = kept('street', `ground-${lite ? 'lite' : 'full'}`, () => buildStreet(lite))
  const { lights } = shapes
  const ground = [
    { geometry: shapes.land, material: groundMaterial(maps[0]!, noise, GROUND_LOOKS.land, lite) },
    ...LAID.map((k, i) => ({ geometry: shapes.laid[i]!, material: groundMaterial(maps[i]!, noise, GROUND_LOOKS[k], lite) })),
    { geometry: shapes.water, material: waterMaterial(noise, lite) },
  ]
  const single = {
    site: shapes.site,
    seven: shapes.seven,
    board: new THREE.PlaneGeometry(SIGN.w - 1, ((SIGN.w - 1) * 220) / 1024),
    words: signTexture(),
    boards: boardGeometry(BLOCKS[1]!.shops!),
    trades: boardTexture(),
    signs: signGeometry(),
    signWords: gateSigns(),
    panes: glassGeometry(BLOCKS[1]!.shops!),
    pane: new (lite ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial)({ color: '#c4d6da', transparent: true, opacity: lite ? 0.1 : 0.14, depthWrite: false, ...(lite ? {} : { roughness: 0.06, metalness: 0.8 }) }),
    danger: new THREE.PlaneGeometry(DANGER.w, DANGER.h),
    warning: dangerTexture(),
    town: shapes.town,
    paint: paintMaterial(glow, lite ? null : noise),
    wires: shapes.wires,
    wire: new THREE.LineBasicMaterial({ color: '#23262a', transparent: true, opacity: 0.7 }),
    shade: shapes.shade,
    shadow: new THREE.MeshBasicMaterial({ map: spot, color: '#1a2113', transparent: true, opacity: 0.42, depthWrite: false }),
    pools: poolGeometry(lights.pools),
    pool: new THREE.MeshBasicMaterial({ map: spot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
    halos: haloGeometry(lights.halos),
    halo: haloMaterial(spot),
  }
  const wording = new THREE.MeshBasicMaterial({ map: single.words, transparent: true })
  const lettering = new THREE.MeshBasicMaterial({ map: single.trades })
  const signs = new THREE.MeshLambertMaterial({ map: single.signWords })
  const notice = new THREE.MeshLambertMaterial({ map: single.warning })
  const release = [wording, signs, lettering, notice, noise, spot, ...maps, ...ground.flatMap((g) => [g.geometry, g.material]), ...Object.values(single)]
  return { ...single, signBoard: signs, wording, lettering, notice, glow, ground, dispose: () => release.forEach((x) => x.dispose()) }
}

export function Surroundings({ lite = needsLiteGraphics(), trees = true, seven = 'always' }: { lite?: boolean; trees?: boolean;  seven?: 'always' | 'aside' | 'never' }) {
  const gl = useThree((s) => s.gl)
  const invalidate = useThree((s) => s.invalidate)
  const time = useUi((s) => s.time)
  const evening = isDark(time)
  const beside = useRef<THREE.Group>(null)
  useFrame(({ camera }) => {
    if (beside.current) beside.current.visible = seven === 'always' || (seven === 'aside' && !hidesOurs(camera.position))
  })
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
      <group ref={beside} name="block-7">
        <mesh geometry={made.seven} material={made.paint} castShadow receiveShadow />
        <mesh geometry={made.board} material={made.wording} position={[SIGN.x, SIGN.y, MALL[0]!.z + SIGN.out + 0.06]} />
      </group>
      <mesh geometry={made.boards} material={made.lettering} />
      <mesh geometry={made.signs} material={made.signBoard} />
      <mesh geometry={made.panes} material={made.pane} />
      <mesh geometry={made.danger} material={made.notice} position={[DANGER.x, DANGER.y, DANGER.z]} />
      {trees && <Trees lite={lite} />}
      <Cars name="road" places={CARS} lite={lite} />
      <Cars name="shed" places={SHED_CARS} lite />
      <Cars name="bays" places={BAY_CARS} lite />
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
