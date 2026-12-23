import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { STEADY, nextSharpness } from '../lib/budget'

/** Draws fewer pixels while the view moves if frames take long, and the sharp picture again once it rests. */
export function SteadyPixels({ sharp }: { sharp: number }) {
  const { setDpr, invalidate } = useThree()
  const speed = useRef(STEADY)
  const last = useRef({ view: new THREE.Matrix4(), timer: 0 })
  useEffect(() => {
    const l = last.current
    setDpr(sharp)
    return () => window.clearTimeout(l.timer)
  }, [sharp, setDpr])
  useFrame(({ camera }, delta) => {
    const l = last.current
    if (l.view.equals(camera.matrixWorld)) return
    l.view.copy(camera.matrixWorld)
    speed.current = nextSharpness(speed.current, delta * 1000)
    const { scale } = speed.current
    if (scale === 1) return
    setDpr(sharp * scale)
    window.clearTimeout(l.timer)
    l.timer = window.setTimeout(() => {
      setDpr(sharp)
      invalidate()
    }, 250)
  })
  return null
}
