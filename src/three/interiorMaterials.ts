/** What each surface in a flat is made of: colour picture, shine and grain. */
import * as THREE from 'three'
import { INTERIOR } from './interiorTextures'
import type { Bucket } from './partGeometry'

/** How polished a surface is, and how clearly it mirrors windows. */
const FINISH: Partial<Record<Bucket, { roughness: number; metalness?: number; mirror?: number; bump?: number }>> = {
  wall: { roughness: 0.9 },
  plain: { roughness: 0.7 },
  gloss: { roughness: 0.26, mirror: 0.5 },
  metal: { roughness: 0.28, metalness: 0.85 },
  fabric: { roughness: 0.96, bump: 0.8 },
  rug: { roughness: 1, bump: 2 },
  grain: { roughness: 0.42, mirror: 0.22, bump: 0.5 },
  marble: { roughness: 0.16, mirror: 0.85 },
  plank: { roughness: 0.42, mirror: 0.25, bump: 0.6 },
  wallTile: { roughness: 0.14, mirror: 0.6 },
  splash: { roughness: 0.16, mirror: 0.4 },
  door: { roughness: 0.34, mirror: 0.3 },
  art: { roughness: 0.6 },
}
/** Their colour comes from the picture alone. */
const OWN_COLOUR = new Set<Bucket>(['marble', 'plank', 'wallTile', 'splash', 'door', 'art', 'rug'])

export const mirrorOf = (bucket: Bucket, lite: boolean): number => (lite ? 0 : (FINISH[bucket]?.mirror ?? 0))
/** Light passes through these, or they shine themselves. */
export const isClear = (bucket: Bucket): boolean => bucket === 'glass' || bucket === 'glow'
/** Flat things on floors and walls throw no shadow worth drawing. */
export const castsShadow = (bucket: Bucket): boolean => ['wall', 'plain', 'gloss', 'fabric', 'grain', 'door'].includes(bucket)

export function materialFor(bucket: Bucket, lite: boolean): THREE.Material {
  if (bucket === 'glass') return new THREE.MeshStandardMaterial({ color: '#dbe9ee', transparent: true, opacity: 0.12, roughness: 0.04, depthWrite: false })
  if (bucket === 'glow') return new THREE.MeshStandardMaterial({ color: '#fff1cf', emissive: '#ffd59a', emissiveIntensity: 1 })
  const map = INTERIOR[bucket]?.() ?? null
  const vertexColors = !OWN_COLOUR.has(bucket) && bucket !== 'mirror'
  if (lite) return new THREE.MeshLambertMaterial({ map, vertexColors, color: bucket === 'mirror' ? '#c5d0d6' : '#ffffff' })
  if (bucket === 'mirror') return new THREE.MeshStandardMaterial({ color: '#e3e9ec', roughness: 0.1, metalness: 1 })
  const { roughness, metalness = 0, bump = 0 } = FINISH[bucket]!
  // Pure white tiles would lose their veins in bright light.
  const color = bucket === 'marble' ? '#e4e2de' : '#ffffff'
  return new THREE.MeshStandardMaterial({ map, color, vertexColors, roughness, metalness, bumpMap: bump ? map : null, bumpScale: bump })
}
