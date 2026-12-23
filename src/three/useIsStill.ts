import { useCallback, useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

/**
 * For the browser tests: true once a few frames have been drawn since `key` changed and the camera
 * no longer moves. The camera library's own `active` flag can stay on for ever after a single jump.
 */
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
    // The canvas is idle between changes; ask for a frame so a finished move is noticed.
    invalidate()
    return false
  }, [invalidate])
}
