import { useEffect, useLayoutEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { getSlot, getType } from '../data'
import type { Unit } from '../data/schema'
import { LOOKS } from '../lib/daylight'
import { contactShadows, cutAt, interiorParts, roomLamps, slabParts } from '../lib/interior'
import { useUi } from '../state/store'
import { lightRooms, type RoomDials } from './lamps'
import { elevation, toWorldX, toWorldZ } from './layout'
import { buildMeshes, buildShadows, type Bucket } from './partGeometry'
import { TEXTURES } from './textures'

/** Height at which the dollhouse is sliced open, metres. */
export const CUT = 1.4

function materialFor(bucket: Bucket, lite: boolean): THREE.Material {
  if (lite && bucket !== 'glass' && bucket !== 'glow') {
    if (bucket === 'mirror') return new THREE.MeshLambertMaterial({ color: '#c5d0d6' })
    if (bucket === 'plain') return new THREE.MeshLambertMaterial({ vertexColors: true })
    return new THREE.MeshLambertMaterial({ map: TEXTURES[bucket](), vertexColors: bucket === 'fabric' || bucket === 'grain' })
  }
  switch (bucket) {
    case 'glass':
      return new THREE.MeshStandardMaterial({ color: '#dbe9ee', transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false })
    case 'glow':
      return new THREE.MeshStandardMaterial({ color: '#fff1cf', emissive: '#ffd98a', emissiveIntensity: 1.1 })
    case 'mirror':
      return new THREE.MeshStandardMaterial({ color: '#dfe6ea', roughness: 0.06, metalness: 0.9 })
    case 'plain':
      return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 })
    case 'fabric':
      return new THREE.MeshStandardMaterial({ map: TEXTURES.fabric(), vertexColors: true, roughness: 0.95 })
    case 'grain':
      return new THREE.MeshStandardMaterial({ map: TEXTURES.grain(), vertexColors: true, roughness: 0.5 })
    default:
      return new THREE.MeshStandardMaterial({ map: TEXTURES[bucket](), roughness: bucket === 'marble' ? 0.22 : bucket === 'door' ? 0.45 : 0.4 })
  }
}

/** One furnished flat at its true place in the building. Each type is built once and mirrored or turned. */
export function Interior({ unit, open, lite, groupRef }: { unit: Unit; open: boolean; lite: boolean; groupRef?: React.Ref<THREE.Group> }) {
  const type = getType(unit.type)
  const slot = getSlot(unit.position)
  const invalidate = useThree((s) => s.invalidate)
  const gl = useThree((s) => s.gl)
  const time = useUi((s) => s.time)
  const dials = useMemo<RoomDials>(() => ({ outside: { value: 1 }, lamps: { value: 0 } }), [])

  const meshes = useMemo(() => {
    const parts = open ? [...cutAt(interiorParts(type), CUT), ...slabParts(type)] : interiorParts(type)
    const lamps = roomLamps(type)
    return [...buildMeshes(parts)].map(([bucket, geometry]) => {
      const material = materialFor(bucket, lite)
      if (bucket !== 'glass' && bucket !== 'glow') lightRooms(material, lamps, dials)
      return { bucket, geometry, material }
    })
  }, [type, open, lite, dials])

  const shade = useMemo(
    () => ({
      geometry: buildShadows(contactShadows(type)),
      material: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    }),
    [type],
  )
  useEffect(
    () => () => {
      shade.geometry.dispose()
      shade.material.dispose()
    },
    [shade],
  )

  useLayoutEffect(() => {
    dials.outside.value = LOOKS[time].indoors
    dials.lamps.value = LOOKS[time].lamps
    for (const { bucket, material } of meshes) if (bucket === 'glow') (material as THREE.MeshStandardMaterial).emissiveIntensity = time === 'evening' ? 2.2 : 1.1
    invalidate()
  }, [time, dials, meshes, invalidate])

  // Give the memory back when the visitor leaves the flat.
  useEffect(() => {
    gl.shadowMap.needsUpdate = true
    invalidate()
    return () => {
      for (const { geometry, material } of meshes) {
        geometry.dispose()
        ;(material as THREE.MeshStandardMaterial).map?.dispose()
        material.dispose()
      }
    }
  }, [meshes, gl, invalidate])

  return (
    <group
      ref={groupRef}
      position={[toWorldX(slot.origin[0]), elevation(unit.floor), toWorldZ(slot.origin[1])]}
      rotation-y={(-slot.rotation * Math.PI) / 180}
    >
      <group scale-x={slot.mirrored ? -1 : 1}>
        <mesh name="shade" geometry={shade.geometry} material={shade.material} />
        {meshes.map(({ bucket, geometry, material }) => (
          <mesh
            key={bucket}
            name={bucket}
            geometry={geometry}
            material={material}
            castShadow={bucket !== 'glass' && bucket !== 'glow'}
            receiveShadow={bucket !== 'glass' && bucket !== 'glow'}
          />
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
