import { useEffect, useLayoutEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { getSlot, getType } from '../data'
import type { Unit, UnitType } from '../data/schema'
import { LOOKS } from '../lib/daylight'
import { contactShadows, cutAt, interiorParts, slabParts } from '../lib/interior'
import { useUi } from '../state/store'
import { castsShadow, isClear, materialFor, mirrorOf } from './interiorMaterials'
import { elevation, toWorldX, toWorldZ } from './layout'
import { buildMeshes, buildShadows, type Bucket } from './partGeometry'
import { roomLight, type RoomDials } from './roomLight'

/** Height at which the dollhouse is sliced open, metres. */
export const CUT = 1.4

/** The surfaces of one flat type, made when first needed and kept while the furniture comes and goes. */
function paintbox(type: UnitType, lite: boolean, dials: RoomDials) {
  const made = new Map<Bucket, THREE.Material>()
  const light = roomLight(type, dials)
  return {
    get(bucket: Bucket): THREE.Material {
      let m = made.get(bucket)
      if (!m) {
        made.set(bucket, (m = materialFor(bucket, lite)))
        if (!isClear(bucket)) light.apply(m, mirrorOf(bucket, lite))
      }
      return m
    },
    dispose() {
      light.dispose()
      for (const m of made.values()) {
        ;(m as THREE.MeshStandardMaterial).map?.dispose()
        m.dispose()
      }
    },
  }
}

/** One flat at its true place in the building, furnished or empty. Each type is built once and mirrored or turned. */
export function Interior({ unit, open, lite, groupRef }: { unit: Unit; open: boolean; lite: boolean; groupRef?: React.Ref<THREE.Group> }) {
  const type = getType(unit.type)
  const slot = getSlot(unit.position)
  const invalidate = useThree((s) => s.invalidate)
  const gl = useThree((s) => s.gl)
  const time = useUi((s) => s.time)
  const furnished = useUi((s) => s.furnished)
  const dials = useMemo<RoomDials>(() => ({ outside: { value: 1 }, lamps: { value: 0 }, shaping: { value: 1 } }), [])

  const paint = useMemo(() => paintbox(type, lite, dials), [type, lite, dials])
  const shadeMaterial = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }), [])
  const shapes = useMemo(() => {
    const parts = interiorParts(type, furnished)
    return {
      shade: buildShadows(contactShadows(type, furnished)),
      surfaces: [...buildMeshes(open ? [...cutAt(parts, CUT), ...slabParts(type)] : parts, lite)],
    }
  }, [type, open, lite, furnished])

  useLayoutEffect(() => {
    dials.outside.value = LOOKS[time].indoors
    dials.lamps.value = LOOKS[time].lamps
    // With the ceiling off, light falls in from above as well.
    dials.shaping.value = open ? 0.45 : 1
    ;(paint.get('glow') as THREE.MeshStandardMaterial).emissiveIntensity = time === 'evening' ? 2.4 : 0.9
    invalidate()
  }, [time, open, dials, paint, invalidate])

  // Give the memory back when the furniture changes or the visitor leaves the flat.
  useEffect(() => {
    gl.shadowMap.needsUpdate = true
    invalidate()
    return () => {
      shapes.shade.dispose()
      for (const [, geometry] of shapes.surfaces) geometry.dispose()
    }
  }, [shapes, gl, invalidate])
  useEffect(() => () => paint.dispose(), [paint])
  useEffect(() => () => shadeMaterial.dispose(), [shadeMaterial])

  return (
    <group
      ref={groupRef}
      position={[toWorldX(slot.origin[0]), elevation(unit.floor), toWorldZ(slot.origin[1])]}
      rotation-y={(-slot.rotation * Math.PI) / 180}
    >
      <group scale-x={slot.mirrored ? -1 : 1}>
        <mesh name="shade" geometry={shapes.shade} material={shadeMaterial} />
        {shapes.surfaces.map(([bucket, geometry]) => (
          <mesh key={bucket} name={bucket} geometry={geometry} material={paint.get(bucket)} castShadow={castsShadow(bucket)} receiveShadow={!isClear(bucket)} />
        ))}
      </group>
    </group>
  )
}

/** Soft all-round light, so floors and tiles shine a little. */
export function SoftLight({ intensity }: { intensity: number }) {
  const { gl, scene, invalidate } = useThree()
  useEffect(() => {
    const generator = new THREE.PMREMGenerator(gl)
    const room = new RoomEnvironment()
    const target = generator.fromScene(room, 0.04)
    scene.environment = target.texture
    scene.environmentIntensity = intensity
    invalidate()
    return () => {
      scene.environment = null
      target.dispose()
      room.dispose()
      generator.dispose()
    }
  }, [gl, scene, intensity, invalidate])
  return null
}
