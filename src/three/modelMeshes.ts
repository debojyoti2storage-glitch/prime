/** Puts ready-made models into the boxes the furniture keeps for them: one mesh per material, however many copies. */
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { ModelName, Part } from '../lib/interior'
import type { Model } from './assets'

/** Moves a model of `size` into the part's box. The box lies along the walls; the model turns inside it. */
export function modelMatrix(p: Part, size: THREE.Vector3): THREE.Matrix4 {
  const yaw = p.yaw ?? 0
  const sideways = Math.abs(Math.sin(yaw)) > 0.5
  const [w, d] = sideways ? [p.d, p.w] : [p.w, p.d]
  const reach = p.taper ?? 1
  return new THREE.Matrix4().compose(
    new THREE.Vector3(p.x + p.w / 2, p.y0, p.z + p.d / 2),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw),
    new THREE.Vector3((w * reach) / size.x, (p.y1 - p.y0) / size.y, (d * reach) / size.z),
  )
}

export interface ModelMesh {
  name: string
  geometry: THREE.BufferGeometry
  material: THREE.MeshStandardMaterial
}

export function modelMeshes(parts: Part[], models: Map<ModelName, Model>): ModelMesh[] {
  const out: ModelMesh[] = []
  for (const [name, { parts: pieces, size }] of models) {
    const spots = parts.filter((p) => p.model === name).map((p) => modelMatrix(p, size))
    if (!spots.length) continue
    pieces.forEach(({ geometry, material }, i) => {
      const copies = spots.map((m) => geometry.clone().applyMatrix4(m))
      const merged = mergeGeometries(copies)
      for (const c of copies) c.dispose()
      merged.computeBoundingSphere()
      out.push({ name: `${name}-${i}`, geometry: merged, material })
    })
  }
  return out
}
