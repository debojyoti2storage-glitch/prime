/** Surface patterns drawn in code, after the finishes in the owner's model-flat videos. No image files to load. */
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
  draw(canvas.getContext('2d')!, w, h, seeded(7))
  const t = new THREE.CanvasTexture(canvas)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(1 / size[0], 1 / size[1])
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function vein(g: CanvasRenderingContext2D, rand: () => number, x: number, y: number, length: number, colour: string, width: number) {
  let angle = 0.35 + rand() * 0.6
  g.strokeStyle = colour
  g.lineWidth = width
  g.beginPath()
  g.moveTo(x, y)
  for (let d = 0; d < length; d += 14) {
    angle += (rand() - 0.5) * 0.7
    x += Math.cos(angle) * 14
    y += Math.sin(angle) * 14
    g.lineTo(x, y)
  }
  g.stroke()
}

const marble: Draw = (g, w, h, rand) => {
  const n = 4
  const s = w / n
  for (let i = 0; i < n; i++)
    for (let j = 0; j < h / s; j++) {
      g.save()
      g.beginPath()
      g.rect(i * s, j * s, s, s)
      g.clip()
      g.fillStyle = '#e9e7e2'
      g.fillRect(i * s, j * s, s, s)
      for (let k = 0; k < 3; k++) vein(g, rand, i * s + rand() * s * 0.5 - 20, j * s + rand() * s * 0.8, s * 1.3, 'rgba(135,135,138,0.24)', 3 + rand() * 4)
      for (let k = 0; k < 2; k++) vein(g, rand, i * s + rand() * s * 0.4 - 20, j * s + rand() * s * 0.7, s * 1.1, 'rgba(150,92,52,0.62)', 1.4 + rand() * 1.8)
      g.restore()
      g.strokeStyle = 'rgba(120,115,105,0.35)'
      g.lineWidth = 1
      g.strokeRect(i * s, j * s, s, s)
    }
}

const plank: Draw = (g, w, h, rand) => {
  const tones = ['#c9c7bd', '#e2e0d7', '#7d8583', '#b4b6af', '#56605f', '#d6d3c8']
  const rows = 8
  const row = h / rows
  for (let j = 0; j < rows; j++) {
    let x = -rand() * 120
    while (x < w) {
      const len = 100 + rand() * 90
      g.fillStyle = tones[Math.floor(rand() * tones.length)]!
      g.fillRect(x, j * row, len, row)
      g.strokeStyle = 'rgba(80,80,75,0.35)'
      g.strokeRect(x, j * row, len, row)
      x += len
    }
  }
}

const wallTile: Draw = (g, w, h, rand) => {
  // Bottom two fifths marbled, then rows that alternate white and marbled.
  const rows = 12
  const row = h / rows
  for (let j = 0; j < rows; j++) {
    const fromFloor = rows - 1 - j
    const dark = fromFloor < 5 || fromFloor % 2 === 0
    for (let i = 0; i < 4; i++) {
      const x = (i * w) / 4
      g.save()
      g.beginPath()
      g.rect(x, j * row, w / 4, row)
      g.clip()
      g.fillStyle = dark ? '#dcdcdb' : '#f7f6f3'
      g.fillRect(x, j * row, w / 4, row)
      if (dark) for (let k = 0; k < 4; k++) vein(g, rand, x + rand() * 60 - 20, j * row + rand() * row - 10, 130, 'rgba(70,74,80,0.35)', 1 + rand() * 4)
      g.restore()
      g.strokeStyle = 'rgba(110,110,110,0.35)'
      g.strokeRect(x, j * row, w / 4, row)
    }
  }
}

const splash: Draw = (g, w, h, rand) => {
  g.fillStyle = '#5f8792'
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 90; i++) {
    const r = 12 + rand() * 26
    g.fillStyle = ['rgba(232,226,208,0.5)', 'rgba(52,92,108,0.5)', 'rgba(150,186,190,0.5)'][i % 3]!
    g.beginPath()
    g.ellipse(rand() * w, rand() * h, r, r * 0.55, rand() * 3, 0, 7)
    g.fill()
  }
  g.strokeStyle = 'rgba(240,240,235,0.5)'
  for (let i = 0; i <= 4; i++) g.strokeRect((i * w) / 4, 0, w / 4, h)
}

const door: Draw = (g, w, h) => {
  g.fillStyle = '#43302a'
  g.fillRect(0, 0, w, h)
  g.fillStyle = 'rgba(0,0,0,0.12)'
  for (let i = 0; i < 40; i++) g.fillRect((i * 37) % w, 0, 1 + (i % 3), h)
  // Cream swirl inlay.
  g.fillStyle = '#e9e0cb'
  const s = (x: number, y: number) => [x * w, y * h] as const
  g.beginPath()
  g.moveTo(...s(0.62, 0.12))
  g.bezierCurveTo(...s(0.2, 0.3), ...s(0.95, 0.42), ...s(0.6, 0.62))
  g.bezierCurveTo(...s(0.78, 0.42), ...s(0.02, 0.32), ...s(0.62, 0.12))
  g.fill()
  g.beginPath()
  g.moveTo(...s(0.5, 0.46))
  g.bezierCurveTo(...s(0.05, 0.6), ...s(0.2, 0.74), ...s(0.5, 0.9))
  g.bezierCurveTo(...s(0.34, 0.74), ...s(0.22, 0.6), ...s(0.5, 0.46))
  g.fill()
  g.beginPath()
  g.ellipse(...s(0.5, 0.68), w * 0.07, h * 0.026, 0, 0, 7)
  g.fill()
  g.fillStyle = '#b98f5c'
  for (const y of [0.2, 0.225, 0.84, 0.865]) g.fillRect(w * 0.12, h * y, w * 0.32, h * 0.009)
  g.fillStyle = '#c9c9c9'
  g.fillRect(w * 0.88, h * 0.52, w * 0.05, h * 0.05)
}

/** Fine speckle in light and dark, for surfaces seen from far away. */
export function speckle(g: CanvasRenderingContext2D, w: number, h: number, rand: () => number, count: number, size: number, strength: number) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = `rgba(${rand() < 0.5 ? '0,0,0' : '255,255,255'},${(rand() * strength).toFixed(3)})`
    const s = size * (0.4 + rand())
    g.fillRect(rand() * w, rand() * h, s, s)
  }
}

const asphalt: Draw = (g, w, h, rand) => {
  g.fillStyle = '#74777b'
  g.fillRect(0, 0, w, h)
  speckle(g, w, h, rand, 5000, 3, 0.16)
}

const paver: Draw = (g, w, h, rand) => {
  g.fillStyle = '#b4ada0'
  g.fillRect(0, 0, w, h)
  const n = 8
  const s = w / n
  for (let j = 0; j < n * 2; j++)
    for (let i = -1; i < n; i++) {
      const v = 212 + Math.floor(rand() * 16)
      g.fillStyle = `rgb(${v},${v - 5},${v - 17})`
      g.fillRect((i + (j % 2) / 2) * s + 1, (j * s) / 2 + 1, s - 2, s / 2 - 2)
    }
}

const grass: Draw = (g, w, h, rand) => {
  g.fillStyle = '#9dbb7c'
  g.fillRect(0, 0, w, h)
  const tones = ['rgba(122,158,88,0.35)', 'rgba(176,202,138,0.35)', 'rgba(140,168,104,0.3)']
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = tones[i % 3]!
    g.beginPath()
    g.ellipse(rand() * w, rand() * h, 2 + rand() * 7, 2 + rand() * 4, rand() * 3, 0, 7)
    g.fill()
  }
}

const earth: Draw = (g, w, h, rand) => {
  g.fillStyle = '#b9ab90'
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 500; i++) {
    g.fillStyle = i % 3 ? 'rgba(150,134,104,0.2)' : 'rgba(142,158,108,0.28)'
    g.beginPath()
    g.ellipse(rand() * w, rand() * h, 5 + rand() * 24, 4 + rand() * 14, rand() * 3, 0, 7)
    g.fill()
  }
  speckle(g, w, h, rand, 2200, 3, 0.12)
}

/** Near-white, so that it can be tinted: woven cloth. */
const fabric: Draw = (g, w, h, rand) => {
  g.fillStyle = '#ececec'
  g.fillRect(0, 0, w, h)
  for (let y = 0; y < h; y += 4)
    for (let x = 0; x < w; x += 4) {
      const v = ((x + y) / 4) % 2 ? 255 : 214
      g.fillStyle = `rgba(${v},${v},${v},${(0.35 + rand() * 0.4).toFixed(2)})`
      g.fillRect(x, y, 3, 3)
    }
}

/** Near-white, so that it can be tinted: wood grain. */
const grain: Draw = (g, w, h, rand) => {
  g.fillStyle = '#efefef'
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 90; i++) {
    const x = rand() * w
    const sway = 4 + rand() * 10
    g.strokeStyle = `rgba(60,40,25,${(0.05 + rand() * 0.2).toFixed(2)})`
    g.lineWidth = 0.6 + rand() * 2.4
    g.beginPath()
    g.moveTo(x, 0)
    g.bezierCurveTo(x + sway, h * 0.33, x - sway, h * 0.66, x, h)
    g.stroke()
  }
}

/** Ground outside, tiled in metres. */
export const GROUND = {
  asphalt: () => make(256, 256, [6, 6], asphalt),
  paver: () => make(512, 512, [3.2, 3.2], paver),
  grass: () => make(256, 256, [9, 9], grass),
  earth: () => make(512, 512, [22, 22], earth),
}

export const TEXTURES = {
  fabric: () => make(128, 128, [0.16, 0.16], fabric),
  grain: () => make(256, 256, [0.5, 0.9], grain),
  marble: () => make(1024, 1024, [3.2, 3.2], marble),
  plank: () => make(512, 512, [1.6, 1.6], plank),
  wallTile: () => make(512, 614, [1.2, 1.44], wallTile),
  splash: () => make(512, 256, [1.2, 0.6], splash),
  door: () => make(256, 512, [1, 1], door),
}
export type TexturedMaterial = keyof typeof TEXTURES
