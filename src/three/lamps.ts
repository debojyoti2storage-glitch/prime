// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import * as THREE from 'three'

export interface Dial {
  value: number
}

const LIT = ['#ffd79a', '#ffc884', '#ffe2b4', '#ffcf90']
const GLASS = ['#46535f', '#4d5a66', '#414d58']
export const DARK_GLASS = '#283042'

export function windowColour(i: number, evening: boolean, lit: boolean): string {
  if (evening) return lit ? LIT[i % LIT.length]! : DARK_GLASS
  return GLASS[i % GLASS.length]!
}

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
