import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { GROUND_H, columnBoxes } from './layout'

const PARTS = columnBoxes

/** The open parking level under the flats. It never moves. */
export function Stilt({ lite }: { lite: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const box = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])
  useEffect(() => () => box.dispose(), [box])
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const o = new THREE.Object3D()
    PARTS.forEach((c, i) => {
      o.position.set(c.cx, GROUND_H / 2, c.cz)
      o.scale.set(c.w, GROUND_H, c.d)
      o.updateMatrix()
      mesh.setMatrixAt(i, o.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [])
  return (
    <instancedMesh ref={ref} args={[box, undefined, PARTS.length]} castShadow receiveShadow={!lite}>
      <meshStandardMaterial color="#cfcac0" roughness={0.9} />
    </instancedMesh>
  )
}
