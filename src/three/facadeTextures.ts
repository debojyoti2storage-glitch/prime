/** Plaster pattern for the outside walls: red = fine grain, green = broad blotches, blue = upright rain streaks. */
import * as THREE from 'three'
import { make, type Draw } from './textures'

/** Smooth noise that repeats at the edges, with `nx` by `ny` cells across the picture. */
function tileNoise(w: number, h: number, nx: number, ny: number, rand: () => number): Float32Array {
  const grid = Float32Array.from({ length: nx * ny }, rand)
  const out = new Float32Array(w * h)
  const ease = (t: number) => t * t * (3 - 2 * t)
  for (let y = 0; y < h; y++) {
    const gy = (y / h) * ny
    const j = Math.floor(gy)
    const fy = ease(gy - j)
    for (let x = 0; x < w; x++) {
      const gx = (x / w) * nx
      const i = Math.floor(gx)
      const fx = ease(gx - i)
      const at = (a: number, b: number) => grid[(a % nx) + (b % ny) * nx]!
      out[x + y * w] = (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy
    }
  }
  return out
}

const plaster: Draw = (g, w, h, rand) => {
  const layer = (nx: number, ny: number) => tileNoise(w, h, nx, ny, rand)
  const grain = [layer(128, 128), layer(64, 64), layer(22, 22)]
  const blotch = [layer(3, 3), layer(7, 7), layer(17, 17)]
  const streak = [layer(40, 2), layer(90, 4), layer(9, 2)]
  const picture = g.createImageData(w, h)
  for (let i = 0; i < w * h; i++) {
    const mix = (l: Float32Array[]) => (l[0]![i]! * 0.5 + l[1]![i]! * 0.3 + l[2]![i]! * 0.2) * 255
    picture.data.set([mix(grain), mix(blotch), mix(streak), 255], i * 4)
  }
  g.putImageData(picture, 0, 0)
}

export function plasterTexture(): THREE.CanvasTexture {
  const t = make(256, 256, [1, 1], plaster)
  // Numbers for the shader, not colours.
  t.colorSpace = THREE.NoColorSpace
  return t
}
