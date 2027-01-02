// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useEffect, useLayoutEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { LOOKS } from '../lib/daylight'
import { useUi } from '../state/store'
import { Cars } from './cars'
import { kept } from './keptShapes'
import { kitLook, ownShadow } from './roofKit'
import { KIT_TEXTURES } from './roofTextures'
import { PARKED_CARS } from './stiltLayout'
import { underBuilding } from './stiltParts'
import { buildParking } from './streetShapes'

export function Stilt({ lite }: { lite: boolean }) {
  const gl = useThree((s) => s.gl)
  const invalidate = useThree((s) => s.invalidate)
  const time = useUi((s) => s.time)
  const lamps = useMemo(() => ({ value: 0 }), [])
  const look = useMemo(() => kitLook(lamps, lite), [lamps, lite])
  const mine = useMemo(
    () => ({
      ...kept('street', `stilt-${lite}`, () => buildParking(lite)),
      plaster: KIT_TEXTURES.plaster(),
      concrete: KIT_TEXTURES.parking(),
      shadow: ownShadow(),
      shine: lite ? null : KIT_TEXTURES.parkingShine(),
    }),
    [lite],
  )
  useEffect(() => {
    gl.shadowMap.needsUpdate = true
    invalidate()
    return () => Object.values(mine).forEach((v) => v?.dispose())
  }, [mine, gl, invalidate])
  useLayoutEffect(() => {
    lamps.value = LOOKS[time].lamps
    invalidate()
  }, [time, lamps, invalidate])
  return (
    <group>
      <mesh geometry={mine.frame} castShadow receiveShadow customDepthMaterial={mine.shadow}>
        {lite ? <meshLambertMaterial vertexColors map={mine.plaster} {...look} /> : <meshStandardMaterial vertexColors map={mine.plaster} {...look} />}
      </mesh>
      <mesh geometry={mine.floor} receiveShadow>
        {lite ? <meshLambertMaterial vertexColors map={mine.concrete} {...look} /> : <meshStandardMaterial vertexColors map={mine.concrete} roughnessMap={mine.shine} {...look} />}
      </mesh>
      <Cars name="parked" places={PARKED_CARS} lite={lite} light={underBuilding} />
    </group>
  )
}
