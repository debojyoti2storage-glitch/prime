/** Lamp light added to ordinary materials, much cheaper than real lights: glowing windows. Lamps inside rooms are in roomLight.ts. */
import * as THREE from 'three'

/** A number the shaders read, which can change without building them again. */
export interface Dial {
  value: number
}

const LIT = ['#ffd79a', '#ffc884', '#ffe2b4', '#ffcf90']
const GLASS = ['#46535f', '#4d5a66', '#414d58']
export const DARK_GLASS = '#283042'

/** Colour of window `i`: day glass, dark glass, or lamplight. */
export function windowColour(i: number, evening: boolean, lit: boolean): string {
  if (evening) return lit ? LIT[i % LIT.length]! : DARK_GLASS
  return GLASS[i % GLASS.length]!
}

/** Makes instances glow in their own colour. Squaring keeps the dark ones dark. */
export function glowing(dial: Dial) {
  return {
    onBeforeCompile: (shader: THREE.WebGLProgramParametersWithUniforms) => {
      shader.uniforms.uGlowing = dial
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'uniform float uGlowing;\nvoid main() {')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vColor.rgb * uGlowing;')
    },
    customProgramCacheKey: () => 'glowing',
  }
}
