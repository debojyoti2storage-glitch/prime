// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useEffect, useLayoutEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { LOOKS } from '../lib/daylight'
import { useUi } from '../state/store'
import { BODIES, buildCars, buildContact, type CarPlace } from './carShape'
import { kept } from './keptShapes'
import { kitLook, type Light } from './roofKit'

export type { CarPlace } from './carShape'

export function Cars({ name, places, lite, light }: { name: string; places: CarPlace[]; lite: boolean; light?: Light }) {
  const gl = useThree((s) => s.gl)
  const invalidate = useThree((s) => s.invalidate)
  const time = useUi((s) => s.time)
  const lamps = useMemo(() => ({ value: 0 }), [])
  const look = useMemo(() => kitLook(lamps, lite), [lamps, lite])
  const cars = useMemo(() => kept('street', `cars-${name}-${lite}`, () => buildCars(places, lite, light)), [name, places, lite, light])
  const contact = useMemo(
    () =>
      buildContact(
        places.map((p) => ({ x: p.x, y: (p.y ?? 0) + 0.02, z: p.z, turn: p.turn, l: BODIES[p.kind].length, w: BODIES[p.kind].width })),
        lite ? 0.6 : 0.4,
      ),
    [places, lite],
  )
  useEffect(() => {
    gl.shadowMap.needsUpdate = true
    invalidate()
    return () => cars.dispose()
  }, [cars, gl, invalidate])
  useEffect(() => () => contact.dispose(), [contact])
  useLayoutEffect(() => {
    lamps.value = LOOKS[time].lamps
    invalidate()
  }, [time, lamps, invalidate])
  return (
    <group>
      <mesh name={`cars-${name}`} geometry={cars} castShadow receiveShadow>
        {lite ? (
          <meshLambertMaterial vertexColors {...look} />
        ) : (
          <meshPhysicalMaterial vertexColors clearcoat={1} clearcoatRoughness={0.04} {...look} />
        )}
      </mesh>
      <mesh geometry={contact}>
        <meshBasicMaterial vertexColors transparent depthWrite={false} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
      </mesh>
    </group>
  )
}
