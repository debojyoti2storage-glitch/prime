// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { project } from '../data'
import { worldToBearing } from '../lib/compass'
import { useCompass } from '../state/compass'

export function CompassTracker() {
  const v = useRef({ ahead: new THREE.Vector3(), up: new THREE.Vector3() })
  useFrame(({ camera }) => {
    const { ahead, up } = v.current
    camera.getWorldDirection(ahead)
    ahead.add(up.setFromMatrixColumn(camera.matrixWorld, 1))
    const bearing = worldToBearing(ahead.x, ahead.z, project.orientation.roadBearing)
    const old = useCompass.getState().bearing
    if (old === null || Math.abs(bearing - old) > 0.2) useCompass.setState({ bearing })
  })
  useEffect(() => () => useCompass.setState({ bearing: null }), [])
  return null
}
