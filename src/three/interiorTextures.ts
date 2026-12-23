/** Surfaces inside the flats, drawn in code after the finishes in the owner's model-flat videos. */
import type * as THREE from 'three'
import { WALL_TILE_SIZE, type Bucket } from './partGeometry'
import { make, speckle, type Draw } from './textures'

type G = CanvasRenderingContext2D

/** A wandering line that forks now and then, soft at the sides like a vein in stone. */
function vein(g: G, rand: () => number, x: number, y: number, angle: number, length: number, rgb: string, strength: number, width: number) {
  const points: [number, number][] = [[x, y]]
  for (let gone = 0; gone < length; gone += 9) {
    angle += (rand() - 0.5) * 0.55
    x += Math.cos(angle) * 9
    y += Math.sin(angle) * 9
    points.push([x, y])
    if (rand() < 0.035 && length > 90) vein(g, rand, x, y, angle + (rand() < 0.5 ? 0.7 : -0.7), length * 0.35, rgb, strength * 0.7, width * 0.6)
  }
  g.lineCap = g.lineJoin = 'round'
  for (const [wide, share] of [[4.5, 0.1], [2.2, 0.22], [0.8, 0.75]] as const) {
    g.strokeStyle = `rgba(${rgb},${strength * share})`
    g.lineWidth = width * wide
    g.beginPath()
    points.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)))
    g.stroke()
  }
}

/** Soft cloud of colour. */
function cloud(g: G, x: number, y: number, r: number, rgb: string, strength: number) {
  const c = g.createRadialGradient(x, y, 0, x, y, r)
  c.addColorStop(0, `rgba(${rgb},${strength})`)
  c.addColorStop(1, `rgba(${rgb},0)`)
  g.fillStyle = c
  g.fillRect(x - r, y - r, r * 2, r * 2)
}

function clipped(g: G, x: number, y: number, w: number, h: number, draw: () => void) {
  g.save()
  g.beginPath()
  g.rect(x, y, w, h)
  g.clip()
  draw()
  g.restore()
}

/** Large polished tiles with grey clouds and rust-brown veins. */
const marble: Draw = (g, w, _h, rand) => {
  const n = 4
  const s = w / n
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const [x, y] = [i * s, j * s]
      clipped(g, x, y, s, s, () => {
        const v = 236 + Math.round(rand() * 6)
        g.fillStyle = `rgb(${v},${v - 1},${v - 5})`
        g.fillRect(x, y, s, s)
        for (let k = 0; k < 5; k++) cloud(g, x + rand() * s, y + rand() * s, s * (0.2 + rand() * 0.35), '170,170,176', 0.18)
        for (let k = 0; k < 2; k++) vein(g, rand, x - 10, y + rand() * s, 0.2 + rand() * 0.5, s * 1.3, '128,130,136', 0.3, 2 + rand() * 2)
        vein(g, rand, x + rand() * s * 0.4 - 20, y - 5, 0.55 + rand() * 0.6, s * 1.35, '152,92,54', 0.6, 1.3 + rand())
        if (rand() < 0.6) vein(g, rand, x - 5, y + rand() * s, -0.1 + rand() * 0.5, s, '166,112,74', 0.45, 0.9)
      })
      g.strokeStyle = 'rgba(128,122,112,0.5)'
      g.lineWidth = 1.2
      g.strokeRect(x, y, s, s)
    }
}

/** Toilet floor: planks in greys. */
const plank: Draw = (g, w, h, rand) => {
  const tones = ['#c9c7bd', '#e2e0d7', '#7d8583', '#b4b6af', '#56605f', '#d6d3c8']
  const rows = 8
  const row = h / rows
  for (let j = 0; j < rows; j++) {
    const cuts = [0, 0.27 + rand() * 0.08, 0.6 + rand() * 0.08, 1].map((c) => c * w)
    const shift = Math.round(rand() * w)
    for (let i = 0; i < 3; i++) {
      const len = cuts[i + 1]! - cuts[i]!
      const tone = tones[Math.floor(rand() * tones.length)]!
      const streaks = Array.from({ length: 16 }, () => [rand() * row, rand() * 0.1, rand()] as const)
      for (const x of [cuts[i]! + shift - w, cuts[i]! + shift]) {
        g.fillStyle = tone
        g.fillRect(x, j * row, len, row)
        for (const [y, a, t] of streaks) {
          g.fillStyle = t < 0.5 ? `rgba(0,0,0,${a.toFixed(3)})` : `rgba(255,255,255,${a.toFixed(3)})`
          g.fillRect(x, j * row + y, len, 1.5)
        }
        g.strokeStyle = 'rgba(70,70,66,0.55)'
        g.strokeRect(x, j * row, len, row)
      }
    }
  }
}

/** Toilet walls: marbled below, bands of white and marbled brick tiles, plain white tiles on top. */
const wallTile: Draw = (g, w, h, rand) => {
  const rows = 18
  const row = h / rows
  const plain = 6
  g.fillStyle = '#f7f6f2'
  g.fillRect(0, 0, w, row * plain)
  g.strokeStyle = 'rgba(140,140,138,0.4)'
  g.lineWidth = 1.4
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) g.strokeRect((i * w) / 2, j * row * 3, w / 2, row * 3)
  for (let j = plain; j < rows; j++) {
    const fromFloor = rows - 1 - j
    const dark = fromFloor < 4 || fromFloor % 2 === 0
    for (let i = 0; i < 4; i++) {
      const x = (i * w) / 4
      clipped(g, x, j * row, w / 4, row, () => {
        g.fillStyle = dark ? '#d9d9d8' : '#f8f7f4'
        g.fillRect(x, j * row, w / 4, row)
        if (!dark) return
        // Brushed marble: many faint slanting streaks, a few of them dark.
        const lean = 0.6 + rand() * 0.5
        for (let k = 0; k < 4; k++) cloud(g, x + (rand() * w) / 4, j * row + rand() * row, row * (0.5 + rand() * 0.8), '120,124,130', 0.28)
        for (let k = 0; k < 16; k++) {
          const strong = rand() < 0.2
          vein(g, rand, x + rand() * (w / 4 + 60) - 60, j * row - 6, lean + rand() * 0.3, 80, strong ? '70,74,82' : '112,116,122', strong ? 0.5 : 0.3, 0.6 + rand() * 1.5)
        }
      })
      g.strokeStyle = 'rgba(120,120,118,0.55)'
      g.lineWidth = 1.4
      g.strokeRect(x, j * row, w / 4, row)
    }
  }
}

/** Kitchen wall: blue-green leaves. */
const splash: Draw = (g, w, h, rand) => {
  g.fillStyle = '#54808d'
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 40; i++) cloud(g, rand() * w, rand() * h, 50 + rand() * 50, i % 2 ? '40,82,98' : '128,168,176', 0.4)
  for (let i = 0; i < 70; i++) {
    const [x, y, r, turn] = [rand() * w, rand() * h, 16 + rand() * 20, rand() * 6.3]
    const tone = ['232,228,212', '176,204,206', '52,96,112', '206,214,206'][i % 4]!
    // Drawn again past each side, so that the picture repeats without a seam.
    for (const dx of [-w, 0, w]) {
      g.save()
      g.translate(x + dx, y)
      g.rotate(turn)
      g.fillStyle = `rgba(${tone},0.55)`
      g.beginPath()
      g.moveTo(0, -r)
      g.quadraticCurveTo(r * 0.8, 0, 0, r)
      g.quadraticCurveTo(-r * 0.8, 0, 0, -r)
      g.fill()
      g.strokeStyle = 'rgba(255,255,255,0.25)'
      g.beginPath()
      g.moveTo(0, -r)
      g.lineTo(0, r)
      g.stroke()
      g.restore()
    }
  }
  g.strokeStyle = 'rgba(236,238,234,0.6)'
  g.lineWidth = 1.5
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) g.strokeRect((i * w) / 2, (j * h) / 2, w / 2, h / 2)
}

const door: Draw = (g, w, h, rand) => {
  g.fillStyle = '#45312a'
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(${i % 3 ? '20,10,6' : '130,96,78'},${(rand() * 0.12).toFixed(3)})`
    g.fillRect(rand() * w, 0, 0.6 + rand() * 2.2, h)
  }
  // Cream swirl inlay.
  const s = (x: number, y: number) => [x * w, y * h] as const
  const swirl = () => {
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
  }
  g.save()
  g.translate(2, 3)
  g.fillStyle = 'rgba(15,8,5,0.6)'
  swirl()
  g.restore()
  g.fillStyle = '#e9e0cb'
  swirl()
  g.fillStyle = '#b98f5c'
  for (const y of [0.2, 0.225, 0.84, 0.865]) g.fillRect(w * 0.12, h * y, w * 0.32, h * 0.009)
}

/** Near-white, so that it can be tinted: woven cloth. */
const fabric: Draw = (g, w, h, rand) => {
  g.fillStyle = '#e9e9e9'
  g.fillRect(0, 0, w, h)
  for (let y = 0; y < h; y += 4)
    for (let x = 0; x < w; x += 4) {
      const over = ((x + y) / 4) % 2
      g.fillStyle = `rgba(${over ? '255,255,255' : '196,196,196'},${(0.2 + rand() * 0.35).toFixed(2)})`
      g.fillRect(x, y, over ? 4 : 3, over ? 3 : 4)
    }
}

/** Near-white, so that it can be tinted: wood grain. */
const grain: Draw = (g, w, h, rand) => {
  g.fillStyle = '#f1efec'
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 10; i++) {
    g.fillStyle = `rgba(90,60,38,${(0.03 + rand() * 0.07).toFixed(3)})`
    g.fillRect(rand() * w, 0, w * (0.05 + rand() * 0.16), h)
  }
  for (let i = 0; i < 150; i++) {
    const x = rand() * w
    const sway = 3 + rand() * 9
    g.strokeStyle = `rgba(66,42,26,${(0.05 + rand() * 0.22).toFixed(2)})`
    g.lineWidth = 0.5 + rand() * 1.8
    g.beginPath()
    g.moveTo(x, 0)
    g.bezierCurveTo(x + sway, h * 0.33, x - sway, h * 0.66, x, h)
    g.stroke()
  }
}

/** Painted plaster: almost nothing, just enough that a wall is not one flat colour. */
const plaster: Draw = (g, w, h, rand) => {
  g.fillStyle = '#fbfbfb'
  g.fillRect(0, 0, w, h)
  speckle(g, w, h, rand, 9000, 1.3, 0.03)
}

/** Three quiet abstract landscapes side by side. */
const art: Draw = (g, w, h, rand) => {
  const sets = [
    { sky: ['#e9dfcf', '#c9d3d3'], hills: ['#9fb0ad', '#6f8a88', '#48666a', '#c49a62'], sun: '#cf8445' },
    { sky: ['#dfe4e2', '#efe3cf'], hills: ['#d2b48a', '#b98458', '#7d5a48', '#3f5560'], sun: '#e7c27a' },
    { sky: ['#e6e2d6', '#d7dccb'], hills: ['#b7c0a0', '#8a9c78', '#5d7560', '#dcc9a0'], sun: '#c9713f' },
  ]
  const one = w / 3
  sets.forEach((set, k) => {
    const x0 = k * one
    clipped(g, x0, 0, one, h, () => {
      const sky = g.createLinearGradient(0, 0, 0, h)
      sky.addColorStop(0, set.sky[0]!)
      sky.addColorStop(1, set.sky[1]!)
      g.fillStyle = sky
      g.fillRect(x0, 0, one, h)
      g.fillStyle = set.sun
      g.beginPath()
      g.arc(x0 + one * (0.3 + 0.2 * k), h * 0.3, h * 0.09, 0, 7)
      g.fill()
      set.hills.forEach((tone, i) => {
        g.globalAlpha = 0.88
        g.fillStyle = tone
        g.beginPath()
        g.moveTo(x0, h)
        const base = h * (0.46 + i * 0.13)
        const [a, b] = [rand() * 6, 2 + rand() * 3]
        for (let t = 0; t <= 1.001; t += 0.04) g.lineTo(x0 + t * one, base + Math.sin(a + t * b) * h * 0.09 + Math.sin(a + t * 11) * h * 0.012)
        g.lineTo(x0 + one, h)
        g.fill()
        g.globalAlpha = 1
      })
      // Brush strokes.
      for (let i = 0; i < 260; i++) {
        g.fillStyle = `rgba(${rand() < 0.5 ? '255,250,240' : '60,50,45'},${(rand() * 0.08).toFixed(3)})`
        g.fillRect(x0 + rand() * one, rand() * h, 20 + rand() * 50, 1 + rand() * 3)
      }
    })
  })
}

/** Faded border-and-diamond rug, long side upwards. */
const rug: Draw = (g, w, h, rand) => {
  g.fillStyle = '#d8ccb9'
  g.fillRect(0, 0, w, h)
  const frame = (inset: number, tone: string, line = 0) => {
    const at = [inset * w, inset * w, w * (1 - 2 * inset), h - 2 * inset * w] as const
    g.fillStyle = g.strokeStyle = tone
    g.lineWidth = line
    if (line) g.strokeRect(...at)
    else g.fillRect(...at)
  }
  frame(0.035, '#7f8c93')
  frame(0.12, '#e0d5c3')
  frame(0.055, '#d8ccb9', 3)
  frame(0.105, '#d8ccb9', 3)
  frame(0.14, '#a9785a', 3)
  const diamond = (x: number, y: number, r: number, tone: string) => {
    g.fillStyle = tone
    g.beginPath()
    g.moveTo(x, y - r * 1.25)
    g.lineTo(x + r, y)
    g.lineTo(x, y + r * 1.25)
    g.lineTo(x - r, y)
    g.fill()
  }
  for (let i = 0; i < 9; i++) for (const x of [0.08, 0.92]) diamond(x * w, h * (0.1 + i * 0.1), w * 0.014, '#d8ccb9')
  clipped(g, 0.15 * w, 0.15 * w, 0.7 * w, h - 0.3 * w, () => {
    for (let j = 0; j < 7; j++)
      for (let i = 0; i < 5; i++) {
        const [x, y] = [w * (0.18 + i * 0.16), h * (0.06 + j * 0.147)]
        diamond(x, y, w * 0.062, i % 2 === j % 2 ? '#8a979c' : '#b98a68')
        diamond(x, y, w * 0.042, '#e0d5c3')
        diamond(x, y, w * 0.022, i % 2 === j % 2 ? '#b98a68' : '#6f7f88')
      }
  })
  // Worn pile.
  for (let i = 0; i < 26; i++) cloud(g, rand() * w, rand() * h, 40 + rand() * 90, '228,218,202', 0.3)
  speckle(g, w, h, rand, 16000, 2.4, 0.14)
}

export const INTERIOR: Partial<Record<Bucket, () => THREE.CanvasTexture>> = {
  wall: () => make(256, 256, [1.3, 1.3], plaster),
  fabric: () => make(128, 128, [0.09, 0.09], fabric),
  grain: () => make(256, 512, [0.45, 1.1], grain),
  marble: () => make(1024, 1024, [3.2, 3.2], marble),
  plank: () => make(512, 512, [1.4, 1.2], plank),
  wallTile: () => make(512, 920, WALL_TILE_SIZE, wallTile),
  splash: () => make(512, 512, [0.64, 0.64], splash),
  door: () => make(512, 1024, [1, 1], door),
  art: () => make(1024, 384, [1, 1], art),
  rug: () => make(512, 768, [1, 1], rug),
}
