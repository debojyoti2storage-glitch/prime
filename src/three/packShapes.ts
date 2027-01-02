// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import * as THREE from 'three'

type List = { array: THREE.TypedArray; size: number; normalized: boolean }
type Packed = { shape: Record<string, List>; index: List | null; groups: THREE.GeometryGroup[] }

const listOf = (a: THREE.BufferAttribute): List => ({ array: a.array, size: a.itemSize, normalized: a.normalized })
const attribute = (l: List) => new THREE.BufferAttribute(l.array, l.size, l.normalized)

export function pack(v: unknown): unknown {
  if (v instanceof THREE.BufferGeometry) {
    const shape = Object.fromEntries(Object.entries(v.attributes).map(([name, a]) => [name, listOf(a as THREE.BufferAttribute)]))
    return { shape, index: v.index && listOf(v.index), groups: v.groups } satisfies Packed
  }
  if (Array.isArray(v)) return v.map(pack)
  if (v instanceof Map) return new Map([...v].map(([k, x]) => [k, pack(x)]))
  if (v && Object.getPrototypeOf(v) === Object.prototype) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, pack(x)]))
  return v
}

export function unpack(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(unpack)
  if (v instanceof Map) return new Map([...v].map(([k, x]) => [k, unpack(x)]))
  if (!v || typeof v !== 'object' || Object.getPrototypeOf(v) !== Object.prototype) return v
  if (!('shape' in v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, unpack(x)]))
  const p = v as Packed
  const g = new THREE.BufferGeometry()
  for (const [name, l] of Object.entries(p.shape)) g.setAttribute(name, attribute(l))
  if (p.index) g.setIndex(attribute(p.index))
  g.groups = p.groups
  g.computeBoundingSphere()
  return g
}
