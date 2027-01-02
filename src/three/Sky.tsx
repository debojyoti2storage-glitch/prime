// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import type { Look, TimeOfDay } from '../lib/daylight'
import { skyLight, skyMaterial } from './skyMaterial'
import { readyLight } from './softLight'

export function Sky({ time, look }: { time: TimeOfDay; look: Look }) {
  const material = useMemo(() => skyMaterial(time, look), [time, look])
  useEffect(() => () => material.dispose(), [material])
  return (
    <mesh renderOrder={5} frustumCulled={false} material={material} raycast={() => null}>
      <sphereGeometry args={[1, 32, 24]} />
    </mesh>
  )
}

export function SkyReflections({ time, look, intensity, exact }: { time: TimeOfDay; look: Look; intensity: number; exact: boolean }) {
  const { gl, scene, invalidate } = useThree()
  useEffect(() => {
    const ready = exact ? null : readyLight(time)
    const target = ready ? null : skyLight(gl, time, look)
    const texture = ready ?? target!.texture
    scene.environment = texture
    invalidate()
    return () => {
      if (scene.environment === texture) scene.environment = null
      ready?.dispose()
      target?.dispose()
    }
  }, [gl, scene, time, look, exact, invalidate])
  useEffect(() => {
    scene.environmentIntensity = intensity
    invalidate()
  }, [scene, intensity, invalidate])
  return null
}
