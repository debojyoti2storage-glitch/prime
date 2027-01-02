// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
const FILES = {
  day: new URL('../assets/light/day.bin', import.meta.url).href,
  evening: new URL('../assets/light/evening.bin', import.meta.url).href,
  night: new URL('../assets/light/night.bin', import.meta.url).href,
  room: new URL('../assets/light/room.bin', import.meta.url).href,
}
export type Light = keyof typeof FILES

const here = new Map<Light, Uint16Array<ArrayBuffer>>()
export const light = (name: Light) => here.get(name)

const LOWEST = 15

export function packLight(points: Float32Array): Uint8Array<ArrayBuffer> {
  const n = points.length / 4
  const out = new Uint8Array(points.length)
  const before = [0, 0, 0, 0]
  const put = (part: number, i: number, v: number) => {
    out[part * n + i] = v - before[part]!
    before[part] = v
  }
  for (let i = 0; i < n; i++) {
    const rgb = points.subarray(i * 4, i * 4 + 3)
    const step = Math.max(-LOWEST, Math.floor(Math.log2(Math.max(...rgb, 2 ** -LOWEST))) + 1)
    rgb.forEach((v, c) => put(c, i, Math.min(255, Math.round(v * 2 ** (8 - step)))))
    put(3, i, step + LOWEST)
  }
  return out
}

function half(v: number): number {
  if (v < 2 ** -14) return Math.round(v * 2 ** 24)
  const e = Math.floor(Math.log2(v))
  return ((e + 15) << 10) + Math.round((v / 2 ** e - 1) * 1024)
}

export function unpackLight(file: Uint8Array): Uint16Array<ArrayBuffer> {
  const n = file.length / 4
  const out = new Uint16Array(file.length).fill(half(1))
  const table = Uint16Array.from({ length: 32 * 256 }, (_, k) => half((k & 255) * 2 ** ((k >> 8) - LOWEST - 8)))
  let [r, g, b, step] = [0, 0, 0, 0]
  for (let i = 0; i < n; i++) {
    r = (r + file[i]!) & 255
    g = (g + file[n + i]!) & 255
    b = (b + file[2 * n + i]!) & 255
    step = (step + file[3 * n + i]!) & 255
    out[i * 4] = table[(step << 8) | r]!
    out[i * 4 + 1] = table[(step << 8) | g]!
    out[i * 4 + 2] = table[(step << 8) | b]!
  }
  return out
}

export async function fetchLight(name: Light): Promise<void> {
  if (here.has(name)) return
  try {
    const answer = await fetch(FILES[name], { signal: AbortSignal.timeout(6000) })
    if (!answer.ok || !answer.body) return
    here.set(name, unpackLight(new Uint8Array(await new Response(answer.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())))
  } catch {
  }
}
