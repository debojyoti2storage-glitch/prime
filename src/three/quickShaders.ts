// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import type { RootState } from '@react-three/fiber'
import * as THREE from 'three'

export function quickShaders({ gl }: RootState) {
  gl.debug.checkShaderErrors = import.meta.env.DEV
}

export async function prepareMaterials(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, lite: boolean) {
  const before = gl.getRenderTarget()
  const target = lite ? null : new THREE.WebGLRenderTarget(1, 1)
  gl.setRenderTarget(target)
  const ready = gl.compileAsync(scene, camera)
  gl.setRenderTarget(before)
  target?.dispose()
  await ready
}
