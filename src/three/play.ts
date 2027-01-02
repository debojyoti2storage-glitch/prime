// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import type { Point } from './plane'
import type { Lights } from './streetFurniture'
import type { P3, Paint } from './streetKit'

export const PLAY: Point[] = [{ x: -39.8, z: -12.72 }, { x: -30.5, z: -12.72 }, { x: -30.5, z: -21.9 }, { x: -39.8, z: -17.4 }]
export const COURT = { x: -24, z: -27.6, l: 13.4, w: 6.1, edge: 1 }
const [W, L] = [COURT.l / 2 + COURT.edge, COURT.w / 2 + COURT.edge]
export const COURT_GROUND: Point[] = [{ x: COURT.x - L, z: COURT.z - W }, { x: COURT.x + L, z: COURT.z - W }, { x: COURT.x + L, z: COURT.z + W }, { x: COURT.x - L, z: COURT.z + W }]
export const THINGS = {
  swing: { x: -33.3, z: -18.3, r: 2.1 },
  slide: { x: -37.3, z: -14.6, r: 2.1 },
  seesaw: { x: -32.5, z: -14.4, r: 1.5 },
  round: { x: -37.5, z: -17.2, r: 0.85 },
  horse: { x: -34.6, z: -15.7, r: 0.5 },
}

const [RED, YELLOW, BLUE, GREEN, STEEL, DARK, WHITE] = ['#c93a2e', '#e9b422', '#2b6cb0', '#3f9a54', '#c3c8cb', '#33383b', '#f2f1ea']
const GLOSS = { rough: 0.45 }

export function drawPlay(p: Paint, lights: Lights, lite: boolean) {
  const sides = lite ? 5 : 8
  const bar = (a: P3, b: P3, r: number, colour: string) => p.tube(a, b, r, r, sides, colour, false, GLOSS)
  const sheet = (a: P3, b: P3, c: P3, d: P3, colour: string) => {
    p.quad(a, b, c, d, colour, GLOSS)
    p.quad(d, c, b, a, colour, GLOSS)
  }
  const ground = ([a, b, c, d]: Point[], y: number, colour: string) => p.quad([d!.x, y, d!.z], [c!.x, y, c!.z], [b!.x, y, b!.z], [a!.x, y, a!.z], colour)
  const disc = (x: number, z: number, r: number, y: number, colour: string) => p.tube([x, y - 0.02, z], [x, y, z], r, r, lite ? 12 : 24, colour, true)

  ground([...PLAY].reverse(), 0.13, '#e08a6a')
  for (const [t, colour] of [[THINGS.swing, '#7cc0dc'], [THINGS.seesaw, '#a9d47c'], [THINGS.round, '#f2cf6a']] as const) disc(t.x, t.z, t.r - 0.1, 0.15, colour)

  const { swing, slide, seesaw, round, horse } = THINGS
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) bar([swing.x + s * 1.75, 0.1, swing.z + t * 0.85], [swing.x + s * 1.6, 2.3, swing.z], 0.045, BLUE)
    bar([swing.x + s * 1.69, 0.95, swing.z - 0.5], [swing.x + s * 1.69, 0.95, swing.z + 0.5], 0.03, BLUE)
    const sway = s * 0.1 + 0.1
    for (const t of [-0.22, 0.22]) p.tube([swing.x + s * 0.72 + t, 2.3, swing.z], [swing.x + s * 0.72 + t, 0.58, swing.z + sway], 0.011, 0.011, 3, STEEL)
    p.box(swing.x + s * 0.72, 0.55, swing.z + sway, 0.5, 0.045, 0.2, s > 0 ? RED : YELLOW, 0, { under: true, ...GLOSS })
  }
  bar([swing.x - 1.66, 2.3, swing.z], [swing.x + 1.66, 2.3, swing.z], 0.05, YELLOW)

  const [x0, x1, y0, h] = [slide.x - 1.7, slide.x - 0.8, slide.z, 1.45]
  for (const x of [x0, x1]) for (const t of [-0.42, 0.42]) bar([x, 0.1, y0 + t], [x, 2.65, y0 + t], 0.045, RED)
  p.box((x0 + x1) / 2, h - 0.06, y0, 0.98, 0.06, 0.9, YELLOW, 0, { under: true })
  const top: P3 = [(x0 + x1) / 2, 3.2, y0]
  const eaves: P3[] = [[x0 - 0.15, 2.6, y0 + 0.57], [x1 + 0.15, 2.6, y0 + 0.57], [x1 + 0.15, 2.6, y0 - 0.57], [x0 - 0.15, 2.6, y0 - 0.57]]
  eaves.forEach((a, i) => sheet(a, eaves[(i + 1) % 4]!, top, top, BLUE))
  for (const t of [-0.43, 0.43]) sheet([x0, h + 0.1, y0 + t], [x1, h + 0.1, y0 + t], [x1, h + 0.65, y0 + t], [x0, h + 0.65, y0 + t], GREEN)
  for (const t of [-0.26, 0.26]) bar([x0 - 0.5, 0.1, y0 + t], [x0, h + 0.5, y0 + t], 0.025, STEEL)
  for (let i = 1; i < 6; i++) bar([x0 - 0.5 + (i * 0.5) / 7.4, 0.1 + i * 0.25, y0 - 0.26], [x0 - 0.5 + (i * 0.5) / 7.4, 0.1 + i * 0.25, y0 + 0.26], 0.018, STEEL)
  const chute = [[x1, h], [x1 + 0.35, h - 0.06], [x1 + 2, 0.5], [x1 + 2.5, 0.38]] as const
  for (let i = 0; i < 3; i++) {
    const [[a, ya], [b, yb]] = [chute[i]!, chute[i + 1]!]
    sheet([a, ya, y0 + 0.26], [b, yb, y0 + 0.26], [b, yb, y0 - 0.26], [a, ya, y0 - 0.26], YELLOW)
    for (const t of [-0.26, 0.26]) sheet([a, ya, y0 + t], [b, yb, y0 + t], [b, yb + 0.17, y0 + t], [a, ya + 0.17, y0 + t], YELLOW)
  }
  for (const t of [-0.2, 0.2]) bar([x1 + 2.1, 0.1, y0 + t], [x1 + 2.1, 0.47, y0 + t], 0.03, RED)

  bar([seesaw.x, 0.1, seesaw.z], [seesaw.x, 0.52, seesaw.z], 0.09, DARK)
  bar([seesaw.x - 1.3, 0.32, seesaw.z], [seesaw.x + 1.3, 0.76, seesaw.z], 0.055, RED)
  for (const s of [-1, 1]) {
    const y = 0.54 + s * 0.2
    p.box(seesaw.x + s * 1.18, y + 0.03, seesaw.z, 0.34, 0.05, 0.26, YELLOW, 0, { under: true })
    bar([seesaw.x + s * 0.85, y, seesaw.z], [seesaw.x + s * 0.85, y + 0.3, seesaw.z], 0.018, STEEL)
    bar([seesaw.x + s * 0.85, y + 0.3, seesaw.z - 0.18], [seesaw.x + s * 0.85, y + 0.3, seesaw.z + 0.18], 0.018, STEEL)
  }

  p.tube([round.x, 0.2, round.z], [round.x, 0.28, round.z], 0.78, 0.78, lite ? 10 : 20, GREEN, true, GLOSS)
  bar([round.x, 0.28, round.z], [round.x, 0.95, round.z], 0.05, STEEL)
  for (let i = 0; i < 4; i++) {
    const [c, s] = [Math.cos(i * 1.571 + 0.4) * 0.66, Math.sin(i * 1.571 + 0.4) * 0.66]
    bar([round.x + c, 0.28, round.z + s], [round.x + c, 0.92, round.z + s], 0.022, RED)
    bar([round.x + c, 0.92, round.z + s], [round.x, 0.92, round.z], 0.022, RED)
  }

  p.tube([horse.x, 0.1, horse.z], [horse.x, 0.45, horse.z], 0.11, 0.09, sides, DARK)
  p.box(horse.x, 0.45, horse.z, 0.62, 0.24, 0.2, BLUE, 0, { under: true, ...GLOSS })
  p.box(horse.x + 0.3, 0.6, horse.z, 0.15, 0.36, 0.14, BLUE, 0, GLOSS)
  p.box(horse.x + 0.39, 0.84, horse.z, 0.3, 0.14, 0.13, BLUE, 0, { under: true, ...GLOSS })
  bar([horse.x + 0.28, 0.82, horse.z - 0.2], [horse.x + 0.28, 0.82, horse.z + 0.2], 0.02, YELLOW)

  const on = (u: number, v: number, y: number): P3 => [COURT.x - v, y, COURT.z + u]
  const mark = (a: number, c: number, b: number, d: number, colour = WHITE, y = 0.15) => p.quad(on(a, d, y), on(b, d, y), on(b, c, y), on(a, c, y), colour)
  const [l, w] = [COURT.l / 2, COURT.w / 2]
  mark(-W, -L, W, L, '#2c5a4a', 0.12)
  mark(-l, -w, l, w, '#3a6f58', 0.135)
  const t = 0.035
  for (const z of [-w, -w + 0.46, w - 0.46, w]) mark(-l, z - t, l, z + t)
  for (const s of [-1, 1]) {
    for (const x of [l, l - 0.76, 1.98]) mark(s * x - t, -w, s * x + t, w)
    mark(s > 0 ? 1.98 : -l, -t, s > 0 ? l : -1.98, t)
  }
  for (const s of [-1, 1]) bar(on(0, s * w, 0.1), on(0, s * w, 1.65), 0.035, DARK)
  const thread = (a: P3, b: P3, r: number, colour: string) => p.tube(a, b, r, r, 3, colour)
  const [rows, columns] = lite ? [3, 10] : [6, 30]
  for (let i = 0; i < rows; i++) thread(on(0, -w, 0.89 + (i * 0.74) / rows), on(0, w, 0.89 + (i * 0.74) / rows), 0.006, '#50565a')
  for (let i = 1; i < columns; i++) thread(on(0, -w + (i * 2 * w) / columns, 0.89), on(0, -w + (i * 2 * w) / columns, 1.63), 0.006, '#50565a')
  p.box(COURT.x, 1.6, COURT.z, 2 * w, 0.075, 0.03, WHITE, 0, { under: true })

  for (const [x, z, high, reach] of [[COURT.x - L - 0.35, COURT.z - 3.6, 4.6, 5], [COURT.x - L - 0.35, COURT.z + 5.6, 4.6, 5], [-40.1, -16.4, 3.4, 4]] as const) {
    bar([x, 0, z], [x, high, z], 0.05, DARK)
    p.box(x, high, z, 0.42, 0.12, 0.3, '#f6eeda', 0, { lamp: '#ffe2b0', under: true })
    lights.halos.push({ at: [x, high, z], size: 1.7 })
    const [cx, cz] = high > 4 ? [COURT.x, z] : [x + 3, z]
    lights.pools.push({ at: [cx, 0.19, cz], u: [reach, 0, 0], v: [0, 0, -reach], strength: 0.45 })
  }
}
