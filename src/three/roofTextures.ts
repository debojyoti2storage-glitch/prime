/** Surface patterns for the roof and the parking level, drawn in code. Near-white ones are tinted by the mesh. */
import * as THREE from 'three'
import { make, speckle, type Draw } from './textures'

type Rand = () => number

/** Soft-edged blot, wrapped round the edges so that the pattern repeats without a seam. */
function blot(g: CanvasRenderingContext2D, w: number, h: number, x: number, y: number, r: number, rgb: string, strength: number) {
  for (const dx of [-w, 0, w])
    for (const dy of [-h, 0, h]) {
      if (x + dx + r < 0 || x + dx - r > w || y + dy + r < 0 || y + dy - r > h) continue
      const f = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r)
      f.addColorStop(0, `rgba(${rgb},${strength})`)
      f.addColorStop(0.55, `rgba(${rgb},${strength * 0.6})`)
      f.addColorStop(1, `rgba(${rgb},0)`)
      g.fillStyle = f
      g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2)
    }
}
const blots = (g: CanvasRenderingContext2D, w: number, h: number, rand: Rand, count: number, size: number, rgb: string, strength: number) => {
  for (let i = 0; i < count; i++) blot(g, w, h, rand() * w, rand() * h, size * (0.4 + rand()), rgb, strength * (0.4 + rand() * 0.6))
}

/** Painted plaster: fine grain, faint runs of dirt. */
const plaster: Draw = (g, w, h, rand) => {
  g.fillStyle = '#f4f3f0'
  g.fillRect(0, 0, w, h)
  blots(g, w, h, rand, 26, w * 0.2, '120,112,98', 0.07)
  for (let i = 0; i < 46; i++) {
    const [x, y, long] = [rand() * w, rand() * h, h * (0.1 + rand() * 0.4)]
    const run = g.createLinearGradient(0, y, 0, y + long)
    run.addColorStop(0, `rgba(84,78,68,${0.03 + rand() * 0.07})`)
    run.addColorStop(1, 'rgba(84,78,68,0)')
    g.fillStyle = run
    g.fillRect(x, y, 1 + rand() * 5, long)
  }
  speckle(g, w, h, rand, 9000, 1.3, 0.05)
}

/** Roof of screed laid in one-metre squares, with sealed joints, standing-water marks and grime. */
const roofScreed: Draw = (g, w, h, rand) => {
  const n = 6
  const s = w / n
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const v = 172 + Math.floor(rand() * 20)
      g.fillStyle = `rgb(${v},${v - 5},${v - 14})`
      g.fillRect(i * s, j * s, s, s)
    }
  blots(g, w, h, rand, 22, w * 0.15, '92,86,72', 0.2)
  blots(g, w, h, rand, 12, w * 0.09, '58,62,48', 0.24)
  blots(g, w, h, rand, 12, w * 0.12, '232,228,214', 0.22)
  // Tide marks where puddles dried.
  for (let i = 0; i < 4; i++) {
    g.strokeStyle = `rgba(70,64,52,${0.04 + rand() * 0.05})`
    g.lineWidth = 2 + rand() * 5
    g.beginPath()
    g.ellipse(w * (0.15 + rand() * 0.7), h * (0.15 + rand() * 0.7), w * (0.03 + rand() * 0.08), h * (0.03 + rand() * 0.06), rand() * 3, 0, 7)
    g.stroke()
  }
  speckle(g, w, h, rand, 9000, 2.4, 0.16)
  g.fillStyle = 'rgba(56,53,48,0.62)'
  for (let i = 0; i < n; i++) {
    g.fillRect(i * s - 1.5, 0, 3, h)
    g.fillRect(0, i * s - 1.5, w, 3)
  }
}

interface Marks {
  /** Drips: middle and size, several to a stain so that none is a plain circle. */
  oil: [number, number, number][]
  tracks: [x: number, sway: number, strength: number][]
}
const marks = (rand: Rand): Marks => ({
  oil: Array.from({ length: 7 }, () => [rand(), rand()] as const).flatMap(([x, y]) =>
    Array.from({ length: 6 }, (): [number, number, number] => [x + (rand() - 0.5) * 0.05, y + (rand() - 0.5) * 0.05, 0.004 + rand() * 0.016]),
  ),
  tracks: Array.from({ length: 3 }, () => [rand(), (rand() - 0.5) * 0.3, 0.02 + rand() * 0.035]),
})
const tracks = (g: CanvasRenderingContext2D, w: number, h: number, m: Marks, rgb: string, gain: number) => {
  g.lineCap = 'butt'
  for (const [x, sway, strength] of m.tracks)
    for (const side of [0, 0.19]) {
      g.strokeStyle = `rgba(${rgb},${strength * gain})`
      g.lineWidth = w * 0.02
      g.beginPath()
      // Same place at both ends, so that the pattern repeats.
      g.moveTo(-4, (x + side) * h)
      g.bezierCurveTo(w * 0.33, (x + side + sway) * h, w * 0.66, (x + side - sway) * h, w + 4, (x + side) * h)
      g.stroke()
    }
}

/** Power-floated concrete: cloudy, with cuts every three metres, tyre tracks and drips of oil. */
const parking: Draw = (g, w, h, rand) => {
  g.fillStyle = '#8f8f8c'
  g.fillRect(0, 0, w, h)
  const m = marks(rand)
  blots(g, w, h, rand, 40, w * 0.16, '196,194,186', 0.2)
  blots(g, w, h, rand, 34, w * 0.13, '70,70,70', 0.17)
  tracks(g, w, h, m, '28,28,30', 1.5)
  for (const [x, y, r] of m.oil) {
    blot(g, w, h, x * w, y * h, r * w * 1.8, '34,31,28', 0.2)
    blot(g, w, h, x * w, y * h, r * w * 0.8, '18,16,15', 0.4)
  }
  speckle(g, w, h, rand, 7000, 2, 0.12)
  g.fillStyle = 'rgba(38,38,38,0.7)'
  for (const c of [0, 0.5]) {
    g.fillRect(c * w - 1, 0, 2, h)
    g.fillRect(0, c * h - 1, w, 2)
  }
}
/** How rough the same floor is: polished, shinier on oil, dull in the joints. The marks match, because the random numbers do. */
const parkingShine: Draw = (g, w, h, rand) => {
  g.fillStyle = 'rgb(140,140,140)'
  g.fillRect(0, 0, w, h)
  const m = marks(rand)
  blots(g, w, h, rand, 40, w * 0.16, '200,200,200', 0.3)
  blots(g, w, h, rand, 34, w * 0.13, '88,88,88', 0.3)
  tracks(g, w, h, m, '220,220,220', 2)
  for (const [x, y, r] of m.oil) blot(g, w, h, x * w, y * h, r * w * 1.2, '50,50,50', 0.45)
  g.fillStyle = '#f0f0f0'
  for (const c of [0, 0.5]) {
    g.fillRect(c * w - 1, 0, 2, h)
    g.fillRect(0, c * h - 1, w, 2)
  }
}

const plain = (t: THREE.CanvasTexture) => {
  t.colorSpace = THREE.NoColorSpace
  return t
}
export const KIT_TEXTURES = {
  plaster: () => make(512, 512, [3.4, 3.4], plaster),
  roof: () => make(1024, 1024, [6, 6], roofScreed),
  parking: () => make(1024, 1024, [6, 6], parking),
  parkingShine: () => plain(make(512, 512, [6, 6], parkingShine)),
}
