// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import * as THREE from 'three'
import type { ModelName } from '../lib/interior'

const MODEL_FILES = import.meta.glob<string>('../assets/models/*.glb', { query: '?url', import: 'default', eager: true })
const SURFACE_FILES = import.meta.glob<string>('../assets/surfaces/*.webp', { query: '?url', import: 'default', eager: true })

export const MODELS = Object.keys(MODEL_FILES).map((path) => path.split('/').pop()!.replace('.glb', '') as ModelName)

export const arriving = { count: 0 }
async function tracked<T>(work: Promise<T>): Promise<T> {
  arriving.count++
  try {
    return await work
  } finally {
    arriving.count--
  }
}

export interface ModelPart {
  geometry: THREE.BufferGeometry
  material: THREE.MeshStandardMaterial
}
export interface Model {
  parts: ModelPart[]
  size: THREE.Vector3
}

function unpack(mesh: THREE.Mesh): THREE.BufferGeometry {
  const from = mesh.geometry as THREE.BufferGeometry
  const g = new THREE.BufferGeometry()
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]] as const) {
    const a = from.getAttribute(name)
    const out = new Float32Array(from.getAttribute('position').count * size)
    if (a)
      for (let i = 0; i < a.count; i++) {
        out[i * size] = a.getX(i)
        out[i * size + 1] = a.getY(i)
        if (size === 3) out[i * size + 2] = a.getZ(i)
      }
    g.setAttribute(name, new THREE.BufferAttribute(out, size))
  }
  g.setIndex(from.index ? Array.from(from.index.array) : null)
  return g.applyMatrix4(mesh.matrixWorld)
}

const models = new Map<ModelName, Promise<Model>>()
const loaded = new Map<ModelName, Model>()
export function modelsHere(names: readonly ModelName[]): Map<ModelName, Model> | null {
  return names.every((n) => loaded.has(n)) ? new Map(names.map((n) => [n, loaded.get(n)!])) : null
}
export function loadModel(name: ModelName): Promise<Model> {
  let m = models.get(name)
  if (!m) {
    models.set(name, (m = tracked(fetchModel(name))))
    m.then((model) => loaded.set(name, model), () => models.delete(name))
  }
  return m
}

async function fetchModel(name: ModelName): Promise<Model> {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
  ])
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(MODEL_FILES[`../assets/models/${name}.glb`]!)
  scene.updateMatrixWorld(true)
  const parts: ModelPart[] = []
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) parts.push({ geometry: unpack(o), material: o.material as THREE.MeshStandardMaterial })
  })
  const box = new THREE.Box3()
  for (const { geometry } of parts) {
    geometry.computeBoundingBox()
    box.union(geometry.boundingBox!)
  }
  const centre = box.getCenter(new THREE.Vector3())
  for (const { geometry } of parts) geometry.translate(-centre.x, -box.min.y, -centre.z)
  return { parts, size: box.getSize(new THREE.Vector3()) }
}

const surfaces = new Map<string, Promise<THREE.Texture>>()
export async function loadSurface(name: string, kind: 'colour' | 'normal', size: number): Promise<THREE.Texture> {
  const key = `${name}-${kind}`
  let s = surfaces.get(key)
  if (!s) {
    surfaces.set(key, (s = tracked(new THREE.TextureLoader().loadAsync(SURFACE_FILES[`../assets/surfaces/${key}.webp`]!))))
    s.catch(() => surfaces.delete(key))
  }
  const t = (await s).clone()
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(1 / size, 1 / size)
  t.anisotropy = 8
  if (kind === 'colour') t.colorSpace = THREE.SRGBColorSpace
  return t
}
