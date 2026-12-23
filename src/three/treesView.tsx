import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { PALM_HEIGHT, SPECIES, farTreeGeometry, leafMaterial, leafSheet, palmGeometry, treeGeometry } from './trees'
import { far, near, palms, plantingGeometry } from './treesLayout'

interface Standing {
  x: number
  z: number
  s: number
  turn: number
  tone: number
}

/** Many copies of one plant, each turned, sized and tinted a little differently. */
function Plants({ geometry, material, places, shadow }: { geometry: THREE.BufferGeometry; material: THREE.Material; places: Standing[]; shadow: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const o = new THREE.Object3D()
    const c = new THREE.Color()
    places.forEach((t, i) => {
      o.position.set(t.x, shadow ? 0 : -0.15, t.z)
      o.rotation.y = t.turn
      const tall = 0.92 + ((t.tone * 7) % 1) * 0.2
      o.scale.set(t.s, t.s * tall, t.s)
      o.updateMatrix()
      mesh.setMatrixAt(i, o.matrix)
      mesh.setColorAt(i, c.setRGB(0.78 + t.tone * 0.5, 0.84 + t.tone * 0.28, 0.72 + ((t.tone * 5) % 1) * 0.3))
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor!.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [places, shadow])
  return <instancedMesh ref={ref} args={[geometry, material, places.length]} castShadow={shadow} receiveShadow={shadow} />
}

/** All trees, palms and shrubs. */
export function Trees({ lite }: { lite: boolean }) {
  const gl = useThree((s) => s.gl)
  const invalidate = useThree((s) => s.invalidate)
  const made = useMemo(() => {
    const sheet = leafSheet(lite)
    return {
      sheet,
      leaves: leafMaterial(sheet, lite),
      kinds: SPECIES.map((_, k) => ({ geometry: treeGeometry(k, lite), places: near.filter((t) => t.kind === k) })),
      far: farTreeGeometry(lite),
      palm: palmGeometry(lite),
      planting: plantingGeometry(lite),
    }
  }, [lite])
  const distant = useMemo(() => far(lite), [lite])
  const palmPlaces = useMemo(() => palms.map((p, i) => ({ ...p, s: p.h / PALM_HEIGHT, tone: ((i * 5) % 7) / 7 })), [])
  useEffect(() => {
    gl.shadowMap.needsUpdate = true
    invalidate()
    return () => {
      made.sheet.dispose()
      made.leaves.dispose()
      for (const g of [made.far, made.palm, made.planting, ...made.kinds.map((k) => k.geometry)]) g.dispose()
    }
  }, [made, gl, invalidate])
  return (
    <group>
      {made.kinds.map((k, i) => (
        <Plants key={i} geometry={k.geometry} material={made.leaves} places={k.places} shadow />
      ))}
      <Plants geometry={made.palm} material={made.leaves} places={palmPlaces} shadow />
      <Plants key={distant.length} geometry={made.far} material={made.leaves} places={distant} shadow={false} />
      <mesh geometry={made.planting} material={made.leaves} castShadow receiveShadow />
    </group>
  )
}
