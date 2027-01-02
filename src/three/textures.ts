// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import * as THREE from 'three'
import { keep, take, type Group } from '../lib/kept'
import { drawn } from '../lib/photos'

export function seeded(seed: number) {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

let watcher: ((file: string, canvas: HTMLCanvasElement) => void) | undefined
export const watch = (w: typeof watcher) => {
  watcher = w
}

export type Draw = (g: CanvasRenderingContext2D, w: number, h: number, rand: () => number) => void

export function make(w: number, h: number, size: [number, number], draw: Draw, group: Group, name: string): THREE.Texture {
  const file = `${group}-${name}-${w}x${h}`
  const ready = drawn(file)
  if (ready) return surface(ready, size)
  const canvas = drawNow(w, h, draw, group, name)
  watcher?.(file, canvas)
  return surface(canvas, size)
}

export function surface(image: HTMLCanvasElement | ImageBitmap, size: [number, number]): THREE.Texture {
  const t = new THREE.Texture(image)
  t.flipY = image instanceof HTMLCanvasElement
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(1 / size[0], 1 / size[1])
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  t.needsUpdate = true
  return t
}

function drawNow(w: number, h: number, draw: Draw, group: Group, name: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const g = canvas.getContext('2d', { willReadFrequently: true })!
  const key = `${group}|picture-${name}-${w}x${h}`
  const old = take(key) as Uint8ClampedArray<ArrayBuffer> | undefined
  if (old) g.putImageData(new ImageData(old, w, h), 0, 0)
  else {
    draw(g, w, h, seeded(7))
    keep(key, () => g.getImageData(0, 0, w, h).data)
  }
  return canvas
}

const SHADES = ['0,0,0', '255,255,255'].map((c) => Array.from({ length: 1001 }, (_, i) => `rgba(${c},${i / 1000})`))
export function speckle(g: CanvasRenderingContext2D, w: number, h: number, rand: () => number, count: number, size: number, strength: number) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = SHADES[rand() < 0.5 ? 0 : 1]![Math.round(rand() * strength * 1000)]!
    const s = size * (0.4 + rand())
    g.fillRect(rand() * w, rand() * h, s, s)
  }
}
