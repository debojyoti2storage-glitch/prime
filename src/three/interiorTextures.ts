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

/** Large stone-grey tiles with soft clouds and thin joints. */
function stone(g: G, w: number, h: number, rand: () => number, cols: number, rows: number, tone: string, dark: string, light: string) {
  g.fillStyle = tone
  g.fillRect(0, 0, w, h)
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const [x, y, tw, th] = [(i * w) / cols, (j * h) / rows, w / cols, h / rows]
      clipped(g, x, y, tw, th, () => {
        g.fillStyle = `rgba(${rand() < 0.5 ? dark : light},${(rand() * 0.14).toFixed(3)})`
        g.fillRect(x, y, tw, th)
        for (let k = 0; k < 16; k++) cloud(g, x + rand() * tw, y + rand() * th, tw * (0.12 + rand() * 0.4), k % 2 ? dark : light, 0.1 + rand() * 0.12)
        for (let k = 0; k < 3; k++) vein(g, rand, x + rand() * tw, y + rand() * th, rand() * 6.3, tw * 0.5, light, 0.14, 0.7)
      })
      g.strokeStyle = 'rgba(62,58,52,0.5)'
      g.lineWidth = 2
      g.strokeRect(x, y, tw, th)
    }
  speckle(g, w, h, rand, 5000, 1.4, 0.07)
}

/** Toilet floor. */
const plank: Draw = (g, w, h, rand) => stone(g, w, h, rand, 2, 2, '#a39c91', '92,86,78', '196,189,178')

/** Toilet walls: the same stone, lighter and taller. */
const wallTile: Draw = (g, w, h, rand) => stone(g, w, h, rand, 2, 2, '#bdb5a8', '128,120,108', '222,215,203')

/** Until the scanned knit arrives: thick stitches in rows. */
const knit: Draw = (g, w, h, rand) => {
  g.fillStyle = '#dedede'
  g.fillRect(0, 0, w, h)
  for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) disk(g, x + (y % 16 ? 4 : 0), y, 3.6, y % 16 ? '#f4f4f4' : '#ffffff')
  speckle(g, w, h, rand, 3000, 2, 0.12)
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

/** Light oak as in the owner's picture: upright grain at the sides, sideways grain in the middle, two thin steel lines. */
const door: Draw = (g, w, h, rand) => {
  const [left, right] = [w * 0.23, w * 0.77]
  g.fillStyle = '#cb9560'
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 420; i++) {
    g.fillStyle = `rgba(${i % 3 ? '122,72,34' : '240,200,150'},${(0.04 + rand() * 0.14).toFixed(3)})`
    g.fillRect(rand() * w, 0, 0.5 + rand() * 1.8, h)
  }
  g.fillStyle = '#d09a64'
  g.fillRect(left, 0, right - left, h)
  for (let i = 0; i < 1500; i++) {
    // Short streaks that fade in and out, as in brushed veneer.
    const [x, y, long] = [left + (rand() * 1.2 - 0.2) * (right - left), rand() * h, w * (0.08 + rand() * 0.4)]
    g.fillStyle = `rgba(${i % 5 < 3 ? '112,62,26' : '246,208,160'},${(0.06 + rand() * 0.2).toFixed(3)})`
    const from = Math.max(left, x)
    g.fillRect(from, y, Math.max(0, Math.min(right, x + long) - from), 0.7 + rand() * 2)
  }
  for (const x of [left, right]) {
    g.fillStyle = 'rgba(70,42,20,0.55)'
    g.fillRect(x - 3, 0, 7, h)
    g.fillStyle = '#d6d5d0'
    g.fillRect(x - 1.5, 0, 4, h)
  }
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
    { sky: ['#f3d9a8', '#e58f55'], hills: ['#c4552f', '#7e2f2c', '#2f5a5e', '#173a40'], sun: '#fbe7b2' },
    { sky: ['#dfe9e4', '#f0c987'], hills: ['#e0a03a', '#bf5a2c', '#2d7373', '#1d4147'], sun: '#c8451f' },
    { sky: ['#efe3cc', '#a9c6bd'], hills: ['#6f9a7d', '#2f6f6d', '#d99a34', '#8c3b26'], sun: '#dd6a33' },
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

const disk = (g: G, x: number, y: number, r: number, tone: string) => {
  g.fillStyle = tone
  g.beginPath()
  g.arc(x, y, r, 0, 7)
  g.fill()
}

/** Worn oriental rug: borders round a dark red field with a medallion, long side upwards. */
const oriental: Draw = (g, w, h, rand) => {
  const frame = (inset: number, tone: string) => {
    g.fillStyle = tone
    g.fillRect(inset * w, inset * w, w * (1 - 2 * inset), h - 2 * inset * w)
  }
  for (const [inset, tone] of [[0, '#3a2a2a'], [0.02, '#c8b48f'], [0.045, '#6d1f22'], [0.15, '#c8b48f'], [0.165, '#24333f'], [0.2, '#c8b48f'], [0.21, '#7c2526']] as const) frame(inset, tone)
  const flower = (x: number, y: number, r: number, a: string, b: string) => {
    for (let k = 0; k < 8; k++) disk(g, x + Math.cos((k * Math.PI) / 4) * r, y + Math.sin((k * Math.PI) / 4) * r, r * 0.42, a)
    disk(g, x, y, r * 0.62, b)
    disk(g, x, y, r * 0.26, a)
  }
  const step = w * 0.095
  for (let y = w * 0.0975; y < h; y += step) for (const x of [0.0975, 0.9025]) flower(x * w, y, w * 0.021, '#c8b48f', '#24333f')
  for (let x = w * 0.19; x < w * 0.85; x += step) for (const y of [w * 0.0975, h - w * 0.0975]) flower(x, y, w * 0.021, '#c8b48f', '#24333f')
  clipped(g, 0.21 * w, 0.21 * w, 0.58 * w, h - 0.42 * w, () => {
    for (let j = 0; j < 12; j++) for (let i = 0; i < 6; i++) flower(w * (0.24 + i * 0.105 + (j % 2) * 0.05), h * 0.14 + j * h * 0.066, w * 0.013, j % 3 ? '#a8895c' : '#3f5560', '#c8b48f')
    for (const [k, tone] of [[1, '#c8b48f'], [0.93, '#24333f'], [0.74, '#c8b48f'], [0.68, '#8c3a2c'], [0.34, '#c8b48f'], [0.28, '#24333f']] as const) {
      g.fillStyle = tone
      g.beginPath()
      for (let a = 0; a <= 64; a++) {
        const t = (a / 64) * Math.PI * 2
        const r = k * (1 + 0.07 * Math.cos(t * 16))
        g.lineTo(w / 2 + Math.cos(t) * w * 0.22 * r, h / 2 + Math.sin(t) * h * 0.24 * r)
      }
      g.fill()
    }
    for (let k = 0; k < 16; k++) flower(w / 2 + Math.cos(k * 0.3927) * w * 0.115, h / 2 + Math.sin(k * 0.3927) * h * 0.125, w * 0.013, '#c8b48f', '#24333f')
  })
  for (let i = 0; i < 40; i++) cloud(g, rand() * w, rand() * h, 30 + rand() * 90, i % 2 ? '222,206,180' : '40,20,18', 0.12)
  speckle(g, w, h, rand, 14000, 2.2, 0.14)
}

/** A leaf with its rib, `r` long. */
function leaf(g: G, x: number, y: number, r: number, turn: number, tone: string, rib: string) {
  g.save()
  g.translate(x, y)
  g.rotate(turn)
  g.fillStyle = tone
  g.beginPath()
  g.moveTo(0, 0)
  g.quadraticCurveTo(r * 0.42, -r * 0.5, 0, -r)
  g.quadraticCurveTo(-r * 0.42, -r * 0.5, 0, 0)
  g.fill()
  g.strokeStyle = rib
  g.lineWidth = 1.4
  g.beginPath()
  g.moveTo(0, 0)
  g.lineTo(0, -r * 0.92)
  g.stroke()
  g.restore()
}

/** Plain jute with a dark woven edge, for under the table. */
const jute: Draw = (g, w, h, rand) => {
  g.fillStyle = '#5d4a35'
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#c0a377'
  g.fillRect(w * 0.05, w * 0.05, w * 0.9, h - w * 0.1)
  for (let y = 0; y < h; y += 5) {
    g.fillStyle = `rgba(${rand() < 0.5 ? '92,70,42' : '236,214,170'},${(rand() * 0.28).toFixed(3)})`
    g.fillRect(0, y, w, 3)
  }
  for (let x = 0; x < w; x += 9) {
    g.fillStyle = 'rgba(70,52,30,0.12)'
    g.fillRect(x, 0, 3, h)
  }
  speckle(g, w, h, rand, 12000, 2.4, 0.16)
}

/** Pale bedside rug with small twigs and berries. */
const twigs: Draw = (g, w, h, rand) => {
  g.fillStyle = '#eee4d2'
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 46; i++) {
    const [x, y, a] = [rand() * w, rand() * h, rand() * 6.3]
    for (let k = 0; k < 4; k++) leaf(g, x + Math.sin(a) * k * 9, y - Math.cos(a) * k * 9, 15, a + (k % 2 ? 0.9 : -0.9), k % 2 ? '#8a7f5a' : '#6d8a7a', 'rgba(255,255,255,0.3)')
    disk(g, x - Math.sin(a) * 8, y + Math.cos(a) * 8, 5, i % 3 ? '#b04a26' : '#d59a2c')
  }
  g.strokeStyle = '#c9b48e'
  g.lineWidth = w * 0.05
  g.strokeRect(0, 0, w, h)
  speckle(g, w, h, rand, 9000, 2.2, 0.12)
}

/** Border-and-diamond rug, long side upwards. */
const diamonds: Draw = (g, w, h, rand) => {
  g.fillStyle = '#d8ccb9'
  g.fillRect(0, 0, w, h)
  const frame = (inset: number, tone: string, line = 0) => {
    const at = [inset * w, inset * w, w * (1 - 2 * inset), h - 2 * inset * w] as const
    g.fillStyle = g.strokeStyle = tone
    g.lineWidth = line
    if (line) g.strokeRect(...at)
    else g.fillRect(...at)
  }
  frame(0.035, '#1f6468')
  frame(0.12, '#e0d5c3')
  frame(0.055, '#d8ccb9', 3)
  frame(0.105, '#d8ccb9', 3)
  frame(0.14, '#c2562b', 3)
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
        diamond(x, y, w * 0.062, i % 2 === j % 2 ? '#1f6468' : '#c2562b')
        diamond(x, y, w * 0.042, '#e0d5c3')
        diamond(x, y, w * 0.022, i % 2 === j % 2 ? '#c2562b' : '#d59a2c')
      }
  })
  // Worn pile.
  for (let i = 0; i < 26; i++) cloud(g, rand() * w, rand() * h, 40 + rand() * 90, '228,218,202', 0.16)
  speckle(g, w, h, rand, 9000, 2.2, 0.12)
}

/** The four rugs side by side, in the order of a rug's `style`. */
const rug: Draw = (g, w, h, rand) =>
  [oriental, jute, twigs, diamonds].forEach((draw, k) => {
    g.save()
    g.translate((k * w) / 4, 0)
    clipped(g, 0, 0, w / 4, h, () => draw(g, w / 4, h, rand))
    g.restore()
  })

/** Red, green and cream checks, for the festive look only. */
const tartan: Draw = (g, w, h, rand) => {
  g.fillStyle = '#a11a20'
  g.fillRect(0, 0, w, h)
  const lines = [[0.06, 0.2, '18,58,38', 0.72], [0.54, 0.2, '18,58,38', 0.72], [0.14, 0.03, '240,228,200', 0.85], [0.62, 0.03, '240,228,200', 0.85], [0.36, 0.05, '12,30,26', 0.6], [0.86, 0.05, '12,30,26', 0.6], [0.4, 0.012, '224,178,80', 0.9], [0.9, 0.012, '224,178,80', 0.9]] as const
  for (const upright of [true, false])
    for (const [at, wide, tone, strength] of lines) {
      g.fillStyle = `rgba(${tone},${upright ? strength : strength * 0.62})`
      if (upright) g.fillRect(at * w, 0, wide * w, h)
      else g.fillRect(0, at * h, w, wide * h)
    }
  // Slanting threads of the weave.
  g.strokeStyle = 'rgba(0,0,0,0.13)'
  g.lineWidth = 1
  for (let x = -h; x < w; x += 4) {
    g.beginPath()
    g.moveTo(x, 0)
    g.lineTo(x + h, h)
    g.stroke()
  }
  speckle(g, w, h, rand, 4000, 1.6, 0.12)
}

/** Near-white, so that it can be tinted: woven zigzags and lozenges for blankets and cushions. */
const print: Draw = (g, w, h, rand) => {
  fabric(g, w, h, rand)
  const n = 4
  const s = w / n
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const [x, y] = [(i + 0.5) * s, (j + 0.5) * s]
      for (const [r, tone] of [[0.48, '#ffffff'], [0.36, '#8f8f8f'], [0.24, '#ffffff'], [0.1, '#6f6f6f']] as const) {
        g.fillStyle = tone
        g.globalAlpha = j % 2 ? 0.85 : 0.6
        g.beginPath()
        g.moveTo(x, y - s * r)
        g.lineTo(x + s * r, y)
        g.lineTo(x, y + s * r)
        g.lineTo(x - s * r, y)
        g.fill()
      }
      g.globalAlpha = 1
    }
}

/** Near-white, so that it can be tinted: overlapping fans in fine lines, for wallpaper. */
const paper: Draw = (g, w, h, rand) => {
  g.fillStyle = '#d2d2d2'
  g.fillRect(0, 0, w, h)
  const r = w / 4
  for (let row = 9; row >= -1; row--)
    for (let i = -1; i <= 4; i++) {
      const [x, y] = [i * 2 * r + (row % 2 ? r : 0), (row * h) / 8]
      disk(g, x, y, r, '#d2d2d2')
      ;[1, 0.78, 0.56, 0.34].forEach((k, ring) => {
        g.strokeStyle = ring ? 'rgba(255,255,255,0.72)' : '#ffffff'
        g.lineWidth = ring ? 1.6 : 3.4
        g.beginPath()
        g.arc(x, y, r * k, 0, 7)
        g.stroke()
      })
    }
  speckle(g, w, h, rand, 2500, 1.4, 0.05)
}

/** What is on the television: evening light over a lake in the hills. */
const tv: Draw = (g, w, h, rand) => {
  const sky = g.createLinearGradient(0, 0, 0, h * 0.62)
  ;[['0', '#12304f'], ['0.45', '#3f7f97'], ['0.75', '#f0a24e'], ['1', '#ffd98a']].forEach(([at, tone]) => sky.addColorStop(Number(at), tone!))
  g.fillStyle = sky
  g.fillRect(0, 0, w, h)
  cloud(g, w * 0.64, h * 0.52, h * 0.5, '255,226,150', 0.9)
  const ridge = (base: number, size: number, tone: string) => {
    const [a, b] = [rand() * 6, 5 + rand() * 4]
    g.fillStyle = tone
    g.beginPath()
    g.moveTo(0, h * 0.64)
    for (let t = 0; t <= 1.001; t += 0.01) g.lineTo(t * w, h * (base + size * (Math.sin(a + t * b) * 0.5 + Math.sin(a * 2 + t * b * 3.1) * 0.22 + Math.sin(t * 60) * 0.03)))
    g.lineTo(w, h * 0.64)
    g.fill()
  }
  ridge(0.42, 0.16, '#5b7f93')
  ridge(0.5, 0.12, '#2c5568')
  ridge(0.58, 0.07, '#12303c')
  // The lake mirrors the sky.
  g.save()
  g.translate(0, h * 1.28)
  g.scale(1, -1)
  g.globalAlpha = 0.75
  g.drawImage(g.canvas, 0, h * 0.28, w, h * 0.36, 0, h * 0.28, w, h * 0.36)
  g.restore()
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(${i % 3 ? '10,40,56' : '255,214,140'},${(0.1 + rand() * 0.25).toFixed(2)})`
    g.fillRect(rand() * w, h * (0.65 + rand() * 0.35), 20 + rand() * 70, 1.5)
  }
}

export const INTERIOR: Partial<Record<Bucket, () => THREE.CanvasTexture>> = {
  wall: () => make(256, 256, [1.3, 1.3], plaster),
  fabric: () => make(128, 128, [0.09, 0.09], fabric),
  grain: () => make(256, 512, [0.45, 1.1], grain),
  marble: () => make(1024, 1024, [3.2, 3.2], marble),
  plank: () => make(768, 768, [1.2, 1.2], plank),
  knit: () => make(256, 256, [0.3, 0.3], knit),
  wallTile: () => make(512, 920, WALL_TILE_SIZE, wallTile),
  splash: () => make(512, 512, [0.64, 0.64], splash),
  door: () => make(512, 1024, [1, 1], door),
  art: () => make(1024, 384, [1, 1], art),
  rug: () => make(1536, 576, [1, 1], rug),
  print: () => make(384, 384, [0.62, 0.62], print),
  paper: () => make(512, 512, [0.62, 0.62], paper),
  tartan: () => make(384, 384, [0.36, 0.36], tartan),
  tv: () => make(512, 288, [1, 1], tv),
}
