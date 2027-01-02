// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useCallback, useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

export function useIsStill(key: string): () => boolean {
  const camera = useThree((s) => s.camera)
  const invalidate = useThree((s) => s.invalidate)
  const drawn = useRef(0)
  const still = useRef(0)
  const last = useRef(new THREE.Matrix4())
  useFrame(() => {
    drawn.current++
    camera.updateMatrixWorld()
    still.current = last.current.equals(camera.matrixWorld) ? still.current + 1 : 0
    last.current.copy(camera.matrixWorld)
  })
  useEffect(() => {
    drawn.current = 0
    still.current = 0
  }, [key])
  return useCallback(() => {
    if (drawn.current >= 3 && still.current >= 1) return true
    invalidate()
    return false
  }, [invalidate])
}
