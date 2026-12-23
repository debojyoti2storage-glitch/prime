import { useEffect, useLayoutEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { LOOKS } from '../lib/daylight'
import { useUi } from '../state/store'
import { kitLook, ownShadow } from './roofKit'
import { buildDeck, buildRoof } from './roofParts'
import { KIT_TEXTURES } from './roofTextures'

/** Everything on top of the roof slab. Building.tsx lifts it away with the floors, so positions here are for the closed building. */
export function Rooftop({ lite }: { lite: boolean }) {
  const gl = useThree((s) => s.gl)
  const invalidate = useThree((s) => s.invalidate)
  const time = useUi((s) => s.time)
  const lamps = useMemo(() => ({ value: 0 }), [])
  const look = useMemo(() => kitLook(lamps, lite), [lamps, lite])
  const mine = useMemo(
    () => ({ walls: buildRoof(lite), deck: buildDeck(lite), plaster: KIT_TEXTURES.plaster(), screed: KIT_TEXTURES.roof(), shadow: ownShadow() }),
    [lite],
  )
  useEffect(() => {
    gl.shadowMap.needsUpdate = true
    invalidate()
    return () => Object.values(mine).forEach((v) => v.dispose())
  }, [mine, gl, invalidate])
  useLayoutEffect(() => {
    lamps.value = LOOKS[time].lamps
    invalidate()
  }, [time, lamps, invalidate])
  return (
    <group>
      <mesh geometry={mine.walls} castShadow receiveShadow customDepthMaterial={mine.shadow}>
        {lite ? <meshLambertMaterial vertexColors map={mine.plaster} {...look} /> : <meshStandardMaterial vertexColors map={mine.plaster} {...look} />}
      </mesh>
      <mesh geometry={mine.deck} receiveShadow>
        {lite ? <meshLambertMaterial vertexColors map={mine.screed} {...look} /> : <meshStandardMaterial vertexColors map={mine.screed} {...look} />}
      </mesh>
    </group>
  )
}
