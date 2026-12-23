import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { BUILDING_HEIGHT, coreBoxes } from './layout'

/** Lift machine room and stair head over each core. */
const PARTS = coreBoxes.filter((c) => c.roof).map((c) => c.box)

/** Everything on top of the roof slab. Building.tsx lifts it away with the floors, so positions here are for the closed building. */
export function Rooftop({ lite }: { lite: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const box = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])
  useEffect(() => () => box.dispose(), [box])
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const o = new THREE.Object3D()
    PARTS.forEach((c, i) => {
      o.position.set(c.cx, BUILDING_HEIGHT + 1.5, c.cz)
      o.scale.set(c.w, 3, c.d)
      o.updateMatrix()
      mesh.setMatrixAt(i, o.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [])
  return (
    <instancedMesh ref={ref} args={[box, undefined, PARTS.length]} castShadow receiveShadow={!lite}>
      <meshStandardMaterial color="#e8e4dc" roughness={0.9} />
    </instancedMesh>
  )
}
