import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { project } from '../data'
import { worldToBearing } from '../lib/compass'
import { useCompass } from '../state/compass'

/** Tells the compass on the page which way the camera looks. The canvas draws whenever the view turns, so each frame is enough. */
export function CompassTracker() {
  const v = useRef({ ahead: new THREE.Vector3(), up: new THREE.Vector3() })
  useFrame(({ camera }) => {
    const { ahead, up } = v.current
    camera.getWorldDirection(ahead)
    // Looking straight down, "ahead" is the top of the screen; adding it changes nothing in a level view.
    ahead.add(up.setFromMatrixColumn(camera.matrixWorld, 1))
    const bearing = worldToBearing(ahead.x, ahead.z, project.orientation.roadBearing)
    const old = useCompass.getState().bearing
    if (old === null || Math.abs(bearing - old) > 0.2) useCompass.setState({ bearing })
  })
  useEffect(() => () => useCompass.setState({ bearing: null }), [])
  return null
}
