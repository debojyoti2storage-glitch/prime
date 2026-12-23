import { useEffect, useLayoutEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { LOOKS } from '../lib/daylight'
import { useUi } from '../state/store'
import { BODIES, buildCars, buildContact, type CarPlace } from './carShape'
import { kitLook, type Light } from './roofKit'

export type { CarPlace } from './carShape'

/**
 * Parked cars, all in one mesh, with soft dark patches under them: two draw calls and one for shadows.
 * Keep `places` (and `light`) the same object between renders, or the cars are built again.
 */
export function Cars({ places, lite, light }: { places: CarPlace[]; lite: boolean; light?: Light }) {
  const gl = useThree((s) => s.gl)
  const invalidate = useThree((s) => s.invalidate)
  const time = useUi((s) => s.time)
  const lamps = useMemo(() => ({ value: 0 }), [])
  const look = useMemo(() => kitLook(lamps, lite), [lamps, lite])
  const cars = useMemo(() => buildCars(places, lite, light), [places, lite, light])
  const contact = useMemo(
    () =>
      buildContact(
        places.map((p) => ({ x: p.x, y: (p.y ?? 0) + 0.02, z: p.z, turn: p.turn, l: BODIES[p.kind].length, w: BODIES[p.kind].width })),
        // In full quality the finer still picture adds true soft shadows of its own.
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
      <mesh geometry={cars} castShadow receiveShadow>
        {lite ? (
          <meshStandardMaterial vertexColors {...look} />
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
