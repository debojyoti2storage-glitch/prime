import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { dotsGeometry, haloTexture, type Dots } from './shapes'

/** No light is drawn wider than this many pixels: right beside a wreath they would fill the screen and stall a phone. */
const WIDEST = 34
const capped = (shader: THREE.WebGLProgramParametersWithUniforms) => {
  shader.vertexShader = shader.vertexShader.replace('#include <logdepthbuf_vertex>', `gl_PointSize = min(gl_PointSize, ${WIDEST.toFixed(1)});\n#include <logdepthbuf_vertex>`)
}

/** Many small lights in one go: each is a dot with a soft halo, `size` metres wide. */
export function Lights({ lights, size, strength }: { lights: Dots[]; size: number; strength: number }) {
  const geometry = useMemo(() => dotsGeometry(lights), [lights])
  const halo = useMemo(() => haloTexture(), [])
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => halo.dispose(), [halo])
  if (!lights.length) return null
  return (
    <points name="festive-lights" geometry={geometry} renderOrder={5}>
      <pointsMaterial map={halo} size={size} color={new THREE.Color().setScalar(strength)} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} onBeforeCompile={capped} />
    </points>
  )
}
