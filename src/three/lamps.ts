/** Lamp light added to ordinary materials, much cheaper than real lights: glowing windows, and lamps inside rooms. */
import * as THREE from 'three'
import type { Lamp } from '../lib/interior'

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

export interface RoomDials {
  /** Share of the ordinary light that reaches the room. */
  outside: Dial
  lamps: Dial
}

/**
 * Lights each room from its own lamp. The room is found from where the surface is on the plan,
 * so light cannot leak through walls, and no shadows are needed.
 */
export function lightRooms(material: THREE.Material, lamps: Lamp[], dials: RoomDials) {
  // Reaching a little into the walls, so that corners and joints are not left dark.
  const e = 0.06
  const rooms = lamps.map((l) => new THREE.Vector4(l.rect.minX - e, l.rect.minZ - e, l.rect.maxX + e, l.rect.maxZ + e))
  const spots = lamps.map((l) => new THREE.Vector4(l.x, l.y, l.z, l.power))
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uRooms: { value: rooms }, uSpots: { value: spots }, uOutside: dials.outside, uLamps: dials.lamps })
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vSpot;\nvarying vec3 vFace;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position;\nvFace = normal;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        /* glsl */ `
        varying vec3 vSpot;
        varying vec3 vFace;
        uniform vec4 uRooms[${lamps.length}];
        uniform vec4 uSpots[${lamps.length}];
        uniform float uOutside;
        uniform float uLamps;
        vec3 lampLight() {
          vec3 n = normalize(vFace);
          vec3 p = vSpot + n * 0.05;
          float sum = 0.24;
          for (int i = 0; i < ${lamps.length}; i++) {
            vec4 r = uRooms[i];
            if (p.x < r.x || p.z < r.y || p.x > r.z || p.z > r.w) continue;
            vec3 to = uSpots[i].xyz - p;
            float d2 = dot(to, to);
            sum = uSpots[i].w * (0.26 + 1.5 * max(dot(n, to) / sqrt(d2), 0.0) / (1.0 + 0.32 * d2));
          }
          return vec3(1.0, 0.83, 0.62) * sum;
        }
        void main() {`,
      )
      .replace('#include <opaque_fragment>', 'outgoingLight = outgoingLight * uOutside + diffuseColor.rgb * lampLight() * uLamps;\n#include <opaque_fragment>')
  }
  material.customProgramCacheKey = () => `rooms-${lamps.length}`
}
