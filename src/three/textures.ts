/** Tools for surface patterns drawn in code, so that there are no image files to load. */
import * as THREE from 'three'

export function seeded(seed: number) {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

export type Draw = (g: CanvasRenderingContext2D, w: number, h: number, rand: () => number) => void

/** `size` is how many metres one copy of the picture covers. */
export function make(w: number, h: number, size: [number, number], draw: Draw): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  // Painted by the processor: tens of thousands of small dots would block a graphics chip for seconds.
  draw(canvas.getContext('2d', { willReadFrequently: true })!, w, h, seeded(7))
  const t = new THREE.CanvasTexture(canvas)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(1 / size[0], 1 / size[1])
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Fine speckle in light and dark, for surfaces seen from far away. */
export function speckle(g: CanvasRenderingContext2D, w: number, h: number, rand: () => number, count: number, size: number, strength: number) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = `rgba(${rand() < 0.5 ? '0,0,0' : '255,255,255'},${(rand() * strength).toFixed(3)})`
    const s = size * (0.4 + rand())
    g.fillRect(rand() * w, rand() * h, s, s)
  }
}
