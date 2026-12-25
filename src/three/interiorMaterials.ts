/** What each surface in a flat is made of: colour picture, shine and grain. */
import * as THREE from 'three'
import { INTERIOR } from './interiorTextures'
import { loadSurface } from './assets'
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
  plank: { roughness: 0.32, mirror: 0.4, bump: 0.3 },
  wallTile: { roughness: 0.34, mirror: 0.35 },
  splash: { roughness: 0.16, mirror: 0.4 },
  door: { roughness: 0.34, mirror: 0.3 },
  art: { roughness: 0.6 },
  print: { roughness: 0.95, bump: 0.8 },
  knit: { roughness: 1 },
  tartan: { roughness: 1 },
  paper: { roughness: 0.72, bump: 0.4 },
}
/** Their colour comes from the picture alone. */
const OWN_COLOUR = new Set<Bucket>(['marble', 'plank', 'wallTile', 'splash', 'door', 'art', 'rug'])

export const mirrorOf = (bucket: Bucket, lite: boolean): number => (lite ? 0 : (FINISH[bucket]?.mirror ?? 0))
/** Light passes through these, or they shine themselves. */
export const isClear = (bucket: Bucket): boolean => bucket === 'glass' || bucket === 'glow' || bucket === 'tv'
/** Flat things on floors and walls throw no shadow worth drawing. */
export const castsShadow = (bucket: Bucket): boolean => ['wall', 'plain', 'gloss', 'fabric', 'print', 'knit', 'tartan', 'grain', 'door'].includes(bucket)

export function materialFor(bucket: Bucket, lite: boolean): THREE.Material {
  if (bucket === 'glass') return new THREE.MeshStandardMaterial({ color: '#dbe9ee', transparent: true, opacity: 0.12, roughness: 0.04, depthWrite: false })
  if (bucket === 'glow') return new THREE.MeshStandardMaterial({ color: '#ffe2ae', emissive: '#ffb765', emissiveIntensity: 1 })
  const map = INTERIOR[bucket]?.() ?? null
  // The screen shines by itself.
  if (bucket === 'tv') return new THREE.MeshBasicMaterial({ map })
  const vertexColors = !OWN_COLOUR.has(bucket) && bucket !== 'mirror'
  if (lite) return new THREE.MeshLambertMaterial({ map, vertexColors, color: bucket === 'mirror' ? '#c5d0d6' : '#ffffff' })
  if (bucket === 'mirror') return new THREE.MeshStandardMaterial({ color: '#e3e9ec', roughness: 0.1, metalness: 1 })
  const { roughness, metalness = 0, bump = 0 } = FINISH[bucket]!
  // Pure white tiles would lose their veins in bright light.
  const color = bucket === 'marble' ? '#e4e2de' : '#ffffff'
  return new THREE.MeshStandardMaterial({ map, color, vertexColors, roughness, metalness, bumpMap: bump ? map : null, bumpScale: bump })
}

/** Scanned fabric, knit and wood: which scan each surface uses, metres per copy, and how deep its relief is. */
const SCANS: Partial<Record<Bucket, { from: string; size: number; relief: number; colour?: boolean }>> = {
  fabric: { from: 'linen', size: 0.32, relief: 0.9 },
  print: { from: 'linen', size: 0.32, relief: 0.8 },
  tartan: { from: 'linen', size: 0.32, relief: 0.8 },
  knit: { from: 'knit', size: 0.55, relief: 1.6, colour: true },
  rug: { from: 'jute', size: 0.5, relief: 1.4 },
  grain: { from: 'oak', size: 0.9, relief: 0.4, colour: true },
}

/** Adds the scan to a material once it has arrived. Weak graphics get its colour only. */
export async function addScan(m: THREE.Material, bucket: Bucket, lite: boolean): Promise<boolean> {
  const scan = SCANS[bucket]
  if (!scan) return false
  const target = m as THREE.MeshStandardMaterial
  const [colour, normal] = await Promise.all([
    scan.colour ? loadSurface(scan.from, 'colour', scan.size) : null,
    // The rug's picture is stretched over it, so a weave in metres would not fit.
    lite || bucket === 'rug' ? null : loadSurface(scan.from, 'normal', scan.size),
  ])
  if (colour) {
    target.map?.dispose()
    target.map = colour
  }
  if (normal) {
    target.bumpMap = null
    target.normalMap = normal
    target.normalScale.setScalar(scan.relief)
  }
  target.needsUpdate = true
  return true
}

/** A model's own material, ready for the light of our rooms. */
export function modelMaterial(m: THREE.MeshStandardMaterial, lite: boolean): THREE.Material {
  const seeThrough = m.transparent || m.alphaTest > 0
  const shared = { map: m.map, color: m.color, alphaTest: seeThrough ? 0.45 : 0, side: seeThrough ? THREE.DoubleSide : m.side }
  if (lite) return new THREE.MeshLambertMaterial(shared)
  return new THREE.MeshStandardMaterial({
    ...shared, normalMap: m.normalMap, normalScale: m.normalScale, roughnessMap: m.roughnessMap, metalnessMap: m.metalnessMap, roughness: m.roughness, metalness: m.metalness,
  })
}
