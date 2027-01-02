// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import * as THREE from 'three'
import { light, type Light } from '../lib/light'

export function readyLight(name: Light): THREE.Texture | null {
  const points = light(name)
  if (!points) return null
  const full = name === 'room' ? 128 : 256
  const sides = Array.from({ length: 6 }, () => ({ width: full, height: full, mipmaps: [] as { data: Uint16Array<ArrayBuffer>; width: number; height: number }[] }))
  for (let at = 0, size = full; at < points.length; size /= 2)
    for (const side of sides) side.mipmaps.push({ data: points.subarray(at, (at += size * size * 4)), width: size, height: size })
  const cube = new THREE.CompressedCubeTexture(sides as unknown as ConstructorParameters<typeof THREE.CompressedCubeTexture>[0], THREE.RGBAFormat as unknown as THREE.CompressedPixelFormat, THREE.HalfFloatType)
  cube.minFilter = THREE.LinearMipmapLinearFilter
  cube.magFilter = THREE.LinearFilter
  ;(cube as unknown as { isPMREMTexture: boolean }).isPMREMTexture = true
  cube.needsUpdate = true
  return cube
}
